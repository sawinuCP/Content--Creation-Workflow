import type { LoadedSkill } from "@content-workflow/skill-loader";
import { SYSTEM_POLICY, wrapUntrusted } from "@content-workflow/skill-loader";
import type { ProjectRecord, SourceDocument } from "@content-workflow/domain-schemas";

export function assembleSystem(skill: LoadedSkill): string {
  const refs = Object.entries(skill.references)
    .map(([name, body]) => `# Reference: ${name}\n${body}`)
    .join("\n\n");
  const examples = Object.entries(skill.examples)
    .map(([name, body]) => `# Example: ${name}\n${body}`)
    .join("\n\n");
  return [SYSTEM_POLICY, `# Skill: ${skill.name} (${skill.version})`, skill.body, refs, examples]
    .filter(Boolean)
    .join("\n\n");
}

export function assembleUser(opts: {
  record: ProjectRecord;
  instruction: string;
  sources?: SourceDocument[];
  sourceTexts?: Record<string, string>;
}): string {
  const hashes = Object.entries(opts.record.currentArtifacts)
    .map(([kind, ref]) => `${kind}: ${ref?.path} sha256=${ref?.sha256}${ref?.stale ? " STALE" : ""}`)
    .join("\n");
  const sourceBlocks = (opts.sources ?? [])
    .map((src) => wrapUntrusted(src.id, src.title, opts.sourceTexts?.[src.id] ?? `[path ${src.path} not inlined]`))
    .join("\n\n");
  return [
    `Project ${opts.record.projectId} state=${opts.record.state} factual=${opts.record.factual}`,
    "Current artifact hashes:",
    hashes || "(none)",
    opts.instruction,
    sourceBlocks,
  ]
    .filter(Boolean)
    .join("\n\n");
}
