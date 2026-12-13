import { readFile } from "node:fs/promises";
import path from "node:path";
import type { CreativeBrief, ResearchIndex, ScriptVersion } from "@content-workflow/domain-schemas";
import { BRIEF_REQUIRED_FIELDS } from "@content-workflow/domain-schemas";
import { sha256Buffer } from "@content-workflow/local-storage";
import { WorkflowError } from "./errors.js";
import type { ProjectRecord } from "@content-workflow/domain-schemas";

export type Gate1Config = {
  minMs: number;
  maxMs: number;
  toleranceMs: number;
};

export const DEFAULT_GATE1: Gate1Config = { minMs: 45000, maxMs: 60000, toleranceMs: 2500 };

export function missingBriefFields(brief: CreativeBrief): string[] {
  return BRIEF_REQUIRED_FIELDS.filter((field) => {
    const value = brief[field];
    return value === "" || value === undefined || value === null;
  });
}

export async function readResearchIndex(projectRoot: string): Promise<ResearchIndex> {
  try {
    const raw = await readFile(path.join(projectRoot, "research", "index.json"), "utf8");
    return JSON.parse(raw) as ResearchIndex;
  } catch {
    return { schemaVersion: "1.0", sources: [], excerpts: [] };
  }
}

export function validateClaims(script: ScriptVersion, research: ResearchIndex, factual: boolean): string[] {
  const errors: string[] = [];
  const sourceIds = new Set(research.sources.map((s) => s.id));
  const excerptIds = new Set(research.excerpts.map((e) => e.id));
  for (const claim of script.claims ?? []) {
    if (factual && (!claim.evidenceIds || claim.evidenceIds.length === 0)) {
      errors.push(`Factual claim ${claim.claimId} has no evidence IDs`);
      continue;
    }
    for (const id of claim.evidenceIds ?? []) {
      if (!sourceIds.has(id) && !excerptIds.has(id)) {
        errors.push(`Claim ${claim.claimId} references unknown evidence id ${id}`);
      }
    }
  }
  return errors;
}

export function validateAuditionDuration(
  script: ScriptVersion,
  brief: CreativeBrief,
  cfg: Gate1Config,
): string[] {
  const errors: string[] = [];
  if (script.measuredAuditionMs === undefined) {
    errors.push("Draft narration audition has not been measured");
    return errors;
  }
  const target = brief.targetDurationMs;
  const lo = Math.max(cfg.minMs, target - cfg.toleranceMs);
  const hi = Math.min(cfg.maxMs, target + cfg.toleranceMs);
  if (script.measuredAuditionMs < lo || script.measuredAuditionMs > hi) {
    errors.push(
      `Measured audition ${script.measuredAuditionMs}ms is outside ${lo}-${hi}ms (target ${target}ms ± ${cfg.toleranceMs}ms)`,
    );
  }
  return errors;
}

export async function assertGate1Script(projectRoot: string, record: ProjectRecord, cfg: Gate1Config): Promise<void> {
  const briefRef = record.currentArtifacts.brief;
  const scriptRef = record.currentArtifacts.script;
  if (!briefRef || !scriptRef) throw new WorkflowError("Gate 1 requires brief and script artifacts");
  const brief = JSON.parse(await readFile(path.join(projectRoot, briefRef.path), "utf8")) as CreativeBrief;
  const script = JSON.parse(await readFile(path.join(projectRoot, scriptRef.path), "utf8")) as ScriptVersion;
  const scriptDisk = sha256Buffer(`${JSON.stringify(script, null, 2)}\n`);
  if (scriptDisk !== scriptRef.sha256) {
    throw new WorkflowError("Script hash does not match project.json");
  }
  const briefApproval = record.approvals.find((a) => a.kind === "brief" && a.sha256 === briefRef.sha256);
  if (!briefApproval) throw new WorkflowError("Brief is not approved at the current hash");
  const missing = missingBriefFields(brief);
  if (missing.length) throw new WorkflowError(`Brief is incomplete: ${missing.join(", ")}`);
  const research = await readResearchIndex(projectRoot);
  const claimErrors = validateClaims(script, research, record.factual || brief.factual);
  if (claimErrors.length) throw new WorkflowError(claimErrors.join("; "));
  const durationErrors = validateAuditionDuration(script, brief, cfg);
  if (durationErrors.length) throw new WorkflowError(durationErrors.join("; "));
}
