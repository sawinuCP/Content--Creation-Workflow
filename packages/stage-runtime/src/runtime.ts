import path from "node:path";
import { ClaudeError, estimateCostUsd, modelForStage, type ClaudeClient, type StageName } from "@content-workflow/claude-client";
import type { CreativeBrief, ScriptVersion, SourceDocument, TreatmentSet } from "@content-workflow/domain-schemas";
import { writeFileAtomic, versionedName } from "@content-workflow/local-storage";
import type { SkillCatalog } from "@content-workflow/skill-loader";
import { appendUsage, sumUsageUsd } from "@content-workflow/usage-ledger";
import { loadProject, recordArtifact, transitionTo } from "@content-workflow/workflow-engine";
import { briefToMarkdown, loadResearch, loadSourceBodies } from "@content-workflow/script-workflow";
import { assembleSystem, assembleUser } from "./prompts.js";
import { assertNoDisallowedToolCalls, toolsForState } from "./tools.js";
import { assertScriptShape, parseBriefDraft, parseJsonObject } from "./validate.js";

export type StageRuntime = {
  generateBrief(projectRoot: string, idea: string): Promise<{ brief: CreativeBrief; model: string; missing: string[] }>;
  generateTreatments(projectRoot: string): Promise<{ treatments: TreatmentSet; model: string }>;
  generateScript(projectRoot: string, sources?: SourceDocument[], sourceTexts?: Record<string, string>): Promise<{ script: ScriptVersion; model: string }>;
  workflowHelp(projectRoot: string, question: string): Promise<{ recommendation: Record<string, unknown>; model: string; skill: string }>;
};

export function createStageRuntime(opts: {
  client: ClaudeClient;
  catalog: SkillCatalog;
  budgetUsd: number;
}): StageRuntime {
  const { client, catalog, budgetUsd } = opts;

  async function runStage(args: {
    projectRoot: string;
    stage: StageName;
    skillName: string;
    references: string[];
    examples: string[];
    instruction: string;
    sources?: SourceDocument[];
    sourceTexts?: Record<string, string>;
    escalate?: boolean;
  }) {
    const record = await loadProject(args.projectRoot);
    const skill = await catalog.load(args.skillName, {
      references: args.references,
      examples: args.examples,
    });
    const system = assembleSystem(skill);
    const user = assembleUser({
      record,
      instruction: args.instruction,
      sources: args.sources,
      sourceTexts: args.sourceTexts,
    });
    const tools = toolsForState(record.state);
    const spentUsd = await sumUsageUsd(args.projectRoot);
    const model = modelForStage(args.stage, client.config.models, { escalate: args.escalate });
    const response = await client.complete(
      {
        model,
        system,
        user,
        tools,
        maxTokens: 2048,
        outputSchema: { type: "object" },
      },
      { spentUsd, budgetUsd },
    );
    assertNoDisallowedToolCalls(record.state, response.toolCalls);
    if (response.toolCalls.length > 0) {
      throw new ClaudeError("tool_not_allowed", "Tool calls are not executed by the stage runtime in Phase 2", false);
    }
    await appendUsage(args.projectRoot, {
      at: new Date().toISOString(),
      stage: args.stage,
      model: response.model,
      inputTokens: response.usage.inputTokens,
      outputTokens: response.usage.outputTokens,
      cacheReadTokens: response.usage.cacheReadTokens,
      estimatedCostUsd: estimateCostUsd(response.model, response.usage),
      requestId: response.id,
    });
    return { record, response, parsed: parseJsonObject(response.text) };
  }

  return {
    async generateBrief(projectRoot, idea) {
      const { record, response, parsed } = await runStage({
        projectRoot,
        stage: "brief",
        skillName: "creative-brief",
        references: ["brief-schema.json"],
        examples: ["good-brief.json", "insufficient-brief.json"],
        instruction: `Turn this idea into CreativeBrief JSON. If required fields cannot be honestly filled, leave them empty and put focused questions in "questions".\nIDEA:\n${idea}`,
      });
      const { brief, missing } = parseBriefDraft(parsed);
      brief.version = (record.currentArtifacts.brief?.version ?? 0) + 1;
      if (!brief.idea) brief.idea = idea;
      const rel = `brief/${versionedName("brief", brief.version)}`;
      const json = `${JSON.stringify(brief, null, 2)}\n`;
      await writeFileAtomic(path.join(projectRoot, rel), json);
      await writeFileAtomic(path.join(projectRoot, rel.replace(/\.json$/, ".md")), briefToMarkdown(brief));
      await recordArtifact(projectRoot, "brief", rel, brief.version, json);
      return { brief, model: response.model, missing };
    },

    async generateTreatments(projectRoot) {
      const { record, response, parsed } = await runStage({
        projectRoot,
        stage: "script",
        skillName: "grounded-scriptwriter",
        references: ["script-schema.json"],
        examples: ["educational-short.json"],
        instruction:
          "Return JSON { schemaVersion:'1.0', treatments:[{id,title,hook,promise,angle}] } with exactly 3 distinct treatments. Do not write the full script yet.",
      });
      const treatments: TreatmentSet = {
        schemaVersion: "1.0",
        version: 1,
        treatments: Array.isArray(parsed.treatments) ? (parsed.treatments as TreatmentSet["treatments"]) : [],
        selectedId: typeof parsed.selectedId === "string" ? parsed.selectedId : undefined,
      };
      if (treatments.treatments.length < 2) {
        throw new ClaudeError("semantic_validation", "Need at least 2 treatments", false);
      }
      const rel = `script/treatments-v${String((record.currentArtifacts.script?.version ?? 0) + 1).padStart(3, "0")}.json`;
      await writeFileAtomic(path.join(projectRoot, rel), `${JSON.stringify(treatments, null, 2)}\n`);
      return { treatments, model: response.model };
    },

    async generateScript(projectRoot, sources = [], sourceTexts = {}) {
      let record = await loadProject(projectRoot);
      // Gate 0 owns the claim phase: a script may only be generated after the
      // human approves the claim ledger and the project reaches CLAIMS_VERIFIED.
      if (
        record.state === "BRIEF_APPROVED" ||
        record.state === "RESEARCH_READY" ||
        record.state === "CLAIMS_DRAFT"
      ) {
        throw new ClaudeError(
          "semantic_validation",
          `Gate 0 must run before script generation (state ${record.state}). Approve the claim ledger first.`,
          false,
        );
      }
      if (record.state === "CLAIMS_VERIFIED") {
        record = await transitionTo(projectRoot, "SCRIPT_DRAFT");
      }
      if (record.state !== "SCRIPT_DRAFT") {
        throw new ClaudeError("semantic_validation", `Cannot generate a script from state ${record.state}`, false);
      }
      const research = await loadResearch(projectRoot);
      const resolvedSources = sources.length ? sources : research.sources;
      const resolvedTexts = Object.keys(sourceTexts).length ? sourceTexts : await loadSourceBodies(projectRoot, research);
      const { record: latest, response, parsed } = await runStage({
        projectRoot,
        stage: "script",
        skillName: "grounded-scriptwriter",
        references: ["script-schema.json"],
        examples: ["educational-short.json", "unsupported-claim-rejection.json"],
        instruction:
          "Write one ScriptVersion JSON (5-8 beats). Attach evidence IDs from supplied sources only. Remove unsupported factual claims instead of inventing citations. Do not call tools.",
        sources: resolvedSources,
        sourceTexts: resolvedTexts,
      });
      const script = assertScriptShape(parsed, resolvedSources, latest.factual);
      script.version = (latest.currentArtifacts.script?.version ?? 0) + 1;
      const rel = `script/${versionedName("script", script.version)}`;
      const json = `${JSON.stringify(script, null, 2)}\n`;
      await writeFileAtomic(path.join(projectRoot, rel), json);
      await recordArtifact(projectRoot, "script", rel, script.version, json);
      return { script, model: response.model };
    },

    async workflowHelp(projectRoot, question) {
      const { response, parsed } = await runStage({
        projectRoot,
        stage: "workflowHelp",
        skillName: "shorts-workflow-director",
        references: ["handoff-contracts.md"],
        examples: [],
        instruction: `Question from the user (advisory only):\n${question}`,
      });
      return { recommendation: parsed, model: response.model, skill: "shorts-workflow-director" };
    },
  };
}
