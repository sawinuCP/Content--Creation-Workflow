import { ClaudeError } from "@content-workflow/claude-client";
import type { CreativeBrief, ScriptVersion, SourceDocument } from "@content-workflow/domain-schemas";
import { BRIEF_REQUIRED_FIELDS } from "@content-workflow/domain-schemas";

export function parseJsonObject(text: string): Record<string, unknown> {
  try {
    const value = JSON.parse(text) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error("expected object");
    }
    return value as Record<string, unknown>;
  } catch {
    throw new ClaudeError("invalid_structured_output", "Model output was not a JSON object", false);
  }
}

export function parseBriefDraft(value: Record<string, unknown>): { brief: CreativeBrief; missing: string[] } {
  const brief = value as unknown as CreativeBrief;
  brief.schemaVersion = "1.0";
  brief.questions = Array.isArray(brief.questions) ? brief.questions.map(String) : brief.questions;
  const missing = BRIEF_REQUIRED_FIELDS.filter((field) => {
    const v = brief[field];
    return v === "" || v === undefined || v === null;
  });
  return { brief, missing };
}

export function assertBriefShape(value: Record<string, unknown>): CreativeBrief {
  const { brief, missing } = parseBriefDraft(value);
  if (missing.length) {
    throw new ClaudeError("semantic_validation", `Brief missing required fields: ${missing.join(", ")}`, false);
  }
  return brief;
}

export function assertScriptShape(
  value: Record<string, unknown>,
  sources: SourceDocument[],
  factual: boolean,
): ScriptVersion {
  const script = value as unknown as ScriptVersion;
  if (!script.spokenText?.trim() || !script.treatmentTitle?.trim()) {
    throw new ClaudeError("semantic_validation", "Script requires treatmentTitle and spokenText", false);
  }
  if (!Array.isArray(script.beats) || script.beats.length < 5) {
    throw new ClaudeError("semantic_validation", "Script requires at least 5 beats", false);
  }
  script.claims = script.claims ?? [];
  const sourceIds = new Set(sources.map((s) => s.id));
  for (const claim of script.claims) {
    if (factual && (!claim.evidenceIds || claim.evidenceIds.length === 0)) {
      throw new ClaudeError(
        "semantic_validation",
        `Factual claim ${claim.claimId} has no evidence IDs`,
        false,
      );
    }
    for (const id of claim.evidenceIds ?? []) {
      if (!sourceIds.has(id)) {
        throw new ClaudeError(
          "semantic_validation",
          `Unsupported claim evidence id ${id} (not in supplied sources)`,
          false,
        );
      }
    }
  }
  script.schemaVersion = "1.0";
  return script;
}
