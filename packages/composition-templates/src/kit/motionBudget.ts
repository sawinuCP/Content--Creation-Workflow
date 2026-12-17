import type { EpisodeSpec, ResolvedScene } from "./episode.js";
import { TRANSITION_FRAMES } from "./motion.js";

/** An interval during which something on screen is meaningfully changing. Idle drift and breathing do not count. */
export interface ChangeEvent {
  kind: string;
  startFrame: number;
  endFrame: number;
}

export const MAX_STILL_SECONDS = 3;
export const HOOK_SECONDS = 3;
export const MAX_STILL_SECONDS_IN_HOOK = 1.5;

/** Seconds of visible change each component produces after it enters (count-ups, drawing lines, revealing rows). */
function componentChangeSeconds(type: string, props: Record<string, unknown>): number {
  switch (type) {
    case "BigNumber":
    case "PercentFill":
      return 1.1;
    case "ChartLine":
      return 1.1;
    case "ChartBar":
      return 1.0;
    case "Arrow":
      return 0.9;
    case "Meter":
      return 0.95;
    case "Checklist": {
      const items = Array.isArray(props.items) ? Math.min(5, props.items.length) : 0;
      return 0.45 + items * 0.25;
    }
    case "ArtifactPop": {
      const lines = Array.isArray(props.lines) ? Math.min(4, props.lines.length) : 0;
      return 0.6 + lines * 0.18;
    }
    case "Character":
      return props.enter ? 0.9 : 0.6;
    default:
      return 0.6;
  }
}

// Calibrated against rendered video (scripts/motion-check.ts): a pop pulse and the tail of a confetti fall change under 3% of the picture, so they do not count as a visible change.
const EFFECT_SECONDS: Record<string, number> = { confetti: 0.8, shake: 0.5, pop: 0 };

export function changeEvents(spec: EpisodeSpec): ChangeEvent[] {
  const events: ChangeEvent[] = [];
  const fps = spec.fps;
  spec.scenes.forEach((scene: ResolvedScene, sceneIndex) => {
    const transition = sceneIndex === 0 ? 0 : TRANSITION_FRAMES[scene.transition] ?? 0;
    events.push({ kind: "scene", startFrame: scene.startFrame, endFrame: scene.startFrame + Math.max(transition, Math.round(fps * 0.3)) });
    scene.components.forEach((component, index) => {
      const start = scene.startFrame + Math.round(Math.min(0.3, index * 0.1) * fps);
      events.push({ kind: `enter:${component.type}`, startFrame: start, endFrame: start + Math.round(fps * componentChangeSeconds(component.type, component.props)) });
    });
    for (const effect of scene.effects) {
      if (effect.type === "punch") {
        // Only the snap-in and the ease-back change the picture; the hold in between is still.
        events.push({ kind: "effect:punch-in", startFrame: effect.atFrame, endFrame: effect.atFrame + 6 });
        events.push({ kind: "effect:punch-out", startFrame: effect.atFrame + 23, endFrame: effect.atFrame + 33 });
        continue;
      }
      if ((EFFECT_SECONDS[effect.type] ?? 0) === 0) continue;
      events.push({ kind: `effect:${effect.type}`, startFrame: effect.atFrame, endFrame: effect.atFrame + Math.round(fps * (EFFECT_SECONDS[effect.type] ?? 0.4)) });
    }
  });
  return events;
}

export interface StillGap {
  fromSec: number;
  toSec: number;
  seconds: number;
  inHook: boolean;
}

/** Longest stretches with no meaningful visual change. Gaps run from the end of one change to the start of the next (or the end of the video). */
export function stillGaps(spec: EpisodeSpec): StillGap[] {
  const events = changeEvents(spec).sort((a, b) => a.startFrame - b.startFrame);
  const gaps: StillGap[] = [];
  let coveredUntil = 0;
  const push = (from: number, to: number) => {
    const seconds = (to - from) / spec.fps;
    if (seconds <= 0) return;
    gaps.push({ fromSec: from / spec.fps, toSec: to / spec.fps, seconds, inHook: from / spec.fps < HOOK_SECONDS });
  };
  for (const event of events) {
    if (event.startFrame > coveredUntil) push(coveredUntil, event.startFrame);
    coveredUntil = Math.max(coveredUntil, event.endFrame);
  }
  if (coveredUntil < spec.durationFrames) push(coveredUntil, spec.durationFrames);
  return gaps;
}

export function motionBudgetProblems(spec: EpisodeSpec): string[] {
  return stillGaps(spec)
    .filter((gap) => gap.seconds > (gap.inHook ? MAX_STILL_SECONDS_IN_HOOK : MAX_STILL_SECONDS))
    .map((gap) => `nothing changes on screen from ${gap.fromSec.toFixed(1)}s to ${gap.toSec.toFixed(1)}s (${gap.seconds.toFixed(1)}s${gap.inHook ? ", in the hook" : ""}); add a count-up, arrow, effect or a new scene`);
}
