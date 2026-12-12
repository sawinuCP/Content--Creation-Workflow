import { createHash } from "node:crypto";
import type { PronunciationOverride } from "@content-workflow/domain-schemas";

export function normalizeSpokenText(text: string): string {
  return text.replace(/\s+/g, " ").replace(/\u00a0/g, " ").trim();
}

export function applyPronunciation(text: string, overrides: PronunciationOverride[]): string {
  let out = text;
  const sorted = [...overrides].sort((a, b) => b.surface.length - a.surface.length);
  for (const item of sorted) {
    if (!item.surface) continue;
    out = out.split(item.surface).join(item.replacement);
  }
  return out;
}

export function validateSpeakable(text: string): void {
  const normalized = normalizeSpokenText(text);
  if (!normalized) throw new Error("EMPTY_TEXT");
  const speakable = normalized.replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}]/gu, "").trim();
  if (!speakable) throw new Error("NO_SPEAKABLE_CONTENT");
  if (normalized.length > 20000) throw new Error("TEXT_TOO_LONG");
}

export function chunkSentences(text: string, maxWords = 40): string[] {
  const parts = text
    .split(/(?<=[.?!])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  for (const part of parts) {
    const words = part.split(/\s+/);
    if (words.length <= maxWords) {
      chunks.push(part);
      continue;
    }
    for (let i = 0; i < words.length; i += maxWords) {
      chunks.push(words.slice(i, i + maxWords).join(" "));
    }
  }
  return chunks.length ? chunks : [text];
}

export function chunkHash(modelId: string, modelVersion: string, voice: string, speed: number, text: string): string {
  return createHash("sha256").update(`${modelId}|${modelVersion}|${voice}|${speed}|${text}`).digest("hex").slice(0, 16);
}
