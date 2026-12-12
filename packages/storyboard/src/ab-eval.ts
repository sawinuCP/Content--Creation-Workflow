import type { StoryboardScene } from "@content-workflow/domain-schemas";

export type OverlayCandidate = { model: "haiku" | "sonnet"; overlays: string[] };

function scoreOverlay(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  let score = 1;
  if (words.length === 0) score -= 1;
  if (words.length > 8) score -= 0.4;
  if (text.length > 42) score -= 0.4;
  if (/https?:|\/\//i.test(text)) score -= 1;
  return score;
}

/** Prefer Haiku when its overlays score within epsilon of Sonnet (cost win). */
export function pickStoryboardOverlays(haiku: OverlayCandidate, sonnet: OverlayCandidate, epsilon = 0.15): OverlayCandidate {
  const h = haiku.overlays.reduce((s, t) => s + scoreOverlay(t), 0) / Math.max(1, haiku.overlays.length);
  const n = sonnet.overlays.reduce((s, t) => s + scoreOverlay(t), 0) / Math.max(1, sonnet.overlays.length);
  if (h + epsilon >= n) return haiku;
  return sonnet;
}

export function applyOverlays(scenes: StoryboardScene[], overlays: string[]): StoryboardScene[] {
  return scenes.map((scene, i) => ({ ...scene, overlayText: overlays[i] ?? scene.overlayText }));
}
