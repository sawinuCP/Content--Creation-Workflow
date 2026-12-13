/** Timeline lookup for an episode spec. Scene lengths come from timing.json. */

import type { EpisodeSpec, ResolvedScene } from "./episode.js";

export interface SceneAtFrame {
  scene: ResolvedScene;
  index: number;
  localFrame: number;
}

export function sceneAtFrame(spec: EpisodeSpec, frame: number): SceneAtFrame {
  if (spec.scenes.length === 0) throw new Error("Episode has no scenes");
  const clamped = Math.max(0, Math.min(spec.durationFrames - 1, Math.floor(frame)));
  const index = spec.scenes.findIndex((scene) => clamped >= scene.startFrame && clamped < scene.endFrame);
  const resolved = index >= 0 ? index : spec.scenes.length - 1;
  const scene = spec.scenes[resolved];
  return { scene, index: resolved, localFrame: clamped - scene.startFrame };
}
