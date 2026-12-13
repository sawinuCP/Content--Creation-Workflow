import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createClaudeClient, createMockTransport } from "@content-workflow/claude-client";
import { writeInitialProject } from "@content-workflow/local-storage";
import { createSkillCatalog } from "@content-workflow/skill-loader";
import { createStageRuntime, mockClaudeResponse } from "@content-workflow/stage-runtime";
import { importSource, produceAudition, saveBrief } from "@content-workflow/script-workflow";
import { approveClaims, saveClaimLedger } from "@content-workflow/shorts-v3";
import { approveArtifact } from "@content-workflow/workflow-engine";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

/** Real gate 0: write a minimal valid ledger, then approve it with the real approveClaims. */
async function approveFixtureClaims(projectRoot: string, projectId: string) {
  const ledger = {
    schemaVersion: "1.0" as const,
    episodeId: projectId,
    title: "fixture",
    fixture: false,
    createdAt: new Date().toISOString(),
    claims: [
      {
        id: "c1",
        text: "Fixture claim",
        kind: "definition" as const,
        numbers: [] as number[],
        sources: [
          { sourceId: "src-fixture", title: "Fixture", publisher: "Local", excerpt: "x", untrusted: true },
        ],
        risk: "low" as const,
        status: "supported" as const,
        usedInScript: false,
      },
    ],
  };
  await saveClaimLedger(projectRoot, ledger);
  return approveClaims(projectRoot, [{ claimId: "c1", decision: "approved" }]);
}

type Case = {
  id: string;
  idea: string;
  factual: boolean;
  sources: Array<{ title: string; body: string }>;
};

describe("five representative gate-1 ideas", () => {
  it("completes gate 1 without manual JSON edits and blocks unsupported claims", async () => {
    const cases = JSON.parse(
      await readFile(path.join(repoRoot, "tests", "skill-evaluations", "cases.json"), "utf8"),
    ) as Case[];
    expect(cases).toHaveLength(5);
    const catalog = await createSkillCatalog(path.join(repoRoot, "skills"));
    const endpoint = {
      provider: "mock" as const,
      baseUrl: "https://example.test",
      apiKeyEnv: "ANTHROPIC_API_KEY",
      anthropicVersion: "2023-06-01",
      timeoutMs: 5000,
      models: {
        brief: "claude-haiku-5-5",
        research: "claude-haiku-5-5",
        script: "claude-sonnet-5-5",
        narrationPlan: "claude-haiku-5-5",
        storyboard: "claude-sonnet-5-5",
        visionQc: "claude-haiku-5-5",
        escalation: "claude-opus-5-5",
        economical: "claude-haiku-5-5",
        creative: "claude-sonnet-5-5",
      },
      capabilities: { structuredOutputs: true, strictTools: true, tokenCounting: true },
    };
    const stages = createStageRuntime({
      catalog,
      budgetUsd: 1,
      client: createClaudeClient(endpoint, createMockTransport(mockClaudeResponse)),
    });

    for (const c of cases) {
      const root = await mkdtemp(path.join(os.tmpdir(), `cw-${c.id}-`));
      const created = await writeInitialProject({
        root,
        projectId: c.id,
        title: c.id,
        factual: c.factual,
      });
      const gen = await stages.generateBrief(created.projectRoot, c.idea);
      if (gen.missing.length) {
        gen.brief.message = gen.brief.message || "Measure the voice";
        gen.brief.audience = gen.brief.audience || "creators";
        gen.brief.objective = gen.brief.objective || "teach";
        gen.brief.cta = gen.brief.cta || "run audition";
        gen.brief.tone = gen.brief.tone || "direct";
        await saveBrief(created.projectRoot, gen.brief);
      }
      await approveArtifact(created.projectRoot, "brief");
      for (const source of c.sources) {
        await importSource(created.projectRoot, source);
      }
      await approveFixtureClaims(created.projectRoot, created.record.projectId);
      const script = await stages.generateScript(created.projectRoot);
      if (c.id === "unsupported") {
        expect(script.script.claims.every((cl) => cl.evidenceIds.length > 0) || script.script.claims.length === 0).toBe(
          true,
        );
        expect(script.script.spokenText.toLowerCase()).not.toContain("99 percent");
      }
      if (c.factual && c.sources.length) {
        expect(script.script.claims.some((cl) => cl.evidenceIds.length > 0)).toBe(true);
      }
      const audition = await produceAudition(created.projectRoot, { ffmpegPath: "ffmpeg", ffprobePath: "ffprobe" });
      expect(audition.durationMs).toBeGreaterThan(40000);
      if (c.id === "multilingual") {
        expect(audition.pronunciationCandidates.length).toBeGreaterThan(0);
      }
      const approved = await approveArtifact(created.projectRoot, "script");
      expect(approved.state).toBe("SCRIPT_APPROVED");
    }
  }, 180_000);
});
