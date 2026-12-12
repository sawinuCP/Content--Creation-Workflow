import type { CaptionWord, StoryboardScene } from "@content-workflow/domain-schemas";
import type { VisualTemplate as Template } from "./templates.js";

const PURPOSES = ["hook", "context", "progression", "progression", "payoff", "close"];

export function assertCoverage(scenes: Array<{ id?: string; startMs: number; endMs: number }>, durationMs: number): void {
  if (!scenes.length) throw new Error("Storyboard has no scenes");
  if (scenes[0].startMs !== 0) throw new Error("Storyboard must start at 0");
  if (scenes[scenes.length - 1].endMs !== durationMs) {
    throw new Error(`Storyboard must end at narration duration ${durationMs}`);
  }
  for (let i = 1; i < scenes.length; i++) {
    if (scenes[i].startMs !== scenes[i - 1].endMs) {
      throw new Error(`Gap or overlap between ${scenes[i - 1].id ?? i - 1} and ${scenes[i].id ?? i}`);
    }
    if (scenes[i].endMs <= scenes[i].startMs) throw new Error("Scene duration must be positive");
  }
}

export function scenesFromWords(
  words: CaptionWord[],
  durationMs: number,
  template: Template,
): StoryboardScene[] {
  if (!words.length) {
    return [makeScene(1, 0, durationMs, "", template)];
  }
  const breaks = new Set<number>([0, durationMs]);
  for (const word of words) {
    if (/[.!?]$/.test(word.text)) breaks.add(word.endMs);
  }
  let bounds = [...breaks].sort((a, b) => a - b).filter((t) => t >= 0 && t <= durationMs);
  if (bounds[0] !== 0) bounds = [0, ...bounds];
  if (bounds[bounds.length - 1] !== durationMs) bounds.push(durationMs);
  bounds = [...new Set(bounds)].sort((a, b) => a - b);

  while (bounds.length - 1 > 8) {
    let minI = 1;
    let minSpan = Infinity;
    for (let i = 1; i < bounds.length - 1; i++) {
      const span = bounds[i + 1] - bounds[i - 1];
      if (span < minSpan) {
        minSpan = span;
        minI = i;
      }
    }
    bounds.splice(minI, 1);
  }

  if (bounds.length - 1 < 2) {
    const step = Math.round(durationMs / 4);
    bounds = [0, step, step * 2, step * 3, durationMs];
  }

  const scenes: StoryboardScene[] = [];
  for (let i = 0; i < bounds.length - 1; i++) {
    const startMs = bounds[i];
    const endMs = bounds[i + 1];
    const narrationText = words
      .filter((w) => w.startMs >= startMs && w.startMs < endMs)
      .map((w) => w.text)
      .join(" ");
    scenes.push(makeScene(i + 1, startMs, endMs, narrationText, template));
  }
  assertCoverage(scenes, durationMs);
  return scenes;
}

function makeScene(index: number, startMs: number, endMs: number, narrationText: string, template: Template): StoryboardScene {
  const id = `scene-${String(index).padStart(2, "0")}`;
  const overlay = narrationText.split(/\s+/).slice(0, 6).join(" ");
  return {
    id,
    startMs,
    endMs,
    narrationText,
    visualPurpose: PURPOSES[Math.min(index - 1, PURPOSES.length - 1)],
    overlayText: overlay,
    motion: template.motion,
    fit: template.fit,
    transitionOut: template.transitionOut,
    templateId: template.id,
    fallbackVisual: `assets/source/${id}-fallback.png`,
  };
}

export function splitScene(scenes: StoryboardScene[], sceneId: string, atMs: number): StoryboardScene[] {
  const i = scenes.findIndex((s) => s.id === sceneId);
  if (i < 0) throw new Error("Unknown scene");
  const scene = scenes[i];
  if (atMs <= scene.startMs || atMs >= scene.endMs) throw new Error("Split point must be inside the scene");
  const a: StoryboardScene = { ...scene, endMs: atMs, id: `${scene.id}a` };
  const b: StoryboardScene = { ...scene, startMs: atMs, id: `${scene.id}b`, locked: false };
  return [...scenes.slice(0, i), a, b, ...scenes.slice(i + 1)];
}

export function mergeScenes(scenes: StoryboardScene[], leftId: string): StoryboardScene[] {
  const i = scenes.findIndex((s) => s.id === leftId);
  if (i < 0 || i === scenes.length - 1) throw new Error("Cannot merge");
  const left = scenes[i];
  const right = scenes[i + 1];
  const merged: StoryboardScene = {
    ...left,
    endMs: right.endMs,
    narrationText: `${left.narrationText} ${right.narrationText}`.trim(),
    overlayText: left.overlayText,
  };
  return [...scenes.slice(0, i), merged, ...scenes.slice(i + 2)];
}
