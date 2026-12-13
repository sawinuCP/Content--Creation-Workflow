import type { CreativeBrief } from "@content-workflow/domain-schemas";

export function briefToMarkdown(brief: CreativeBrief): string {
  return [
    `# ${brief.idea}`,
    "",
    `- Message: ${brief.message}`,
    `- Audience: ${brief.audience}`,
    `- Objective: ${brief.objective}`,
    `- CTA: ${brief.cta}`,
    `- Duration: ${brief.targetDurationMs}ms`,
    `- Language: ${brief.language} / ${brief.locale}`,
    `- Factual: ${brief.factual}`,
    `- Tone: ${brief.tone}`,
    `- Voice: ${brief.narrationVoice}`,
    "",
    brief.questions?.length ? `## Questions\n\n${brief.questions.map((q) => `- ${q}`).join("\n")}` : "",
    "",
  ].join("\n");
}
