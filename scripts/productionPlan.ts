/** Editorial shot intentions with explicit links to executable Episode D fields. */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { EpisodeScript, EpisodeStoryboard } from "../packages/composition-templates/src/kit/episode.js";
import { loadEpisodeFixtures } from "../packages/composition-templates/src/kit/episodeLoad.js";
import { episodeDirFromArgv } from "./episodeArgs.js";

export type RenderBinding =
  | { kind: "component"; target: string }
  | { kind: "action"; target: string }
  | { kind: "transition"; target: string }
  | { kind: "setting"; target: string }
  | { kind: "effect"; target: string }
  | { kind: "cue"; target: string }
  | { kind: "media" }
  | { kind: "mediaCrop" }
  | { kind: "mediaLayer" }
  | { kind: "character" }
  | { kind: "cinematicLook" };

export interface PlannedShot {
  sceneId: string;
  beatId: string;
  purpose: string;
  emotion: string;
  viewerSees: string;
  shotSize?: "wide" | "medium" | "close" | "detail" | "graphic";
  bindings: RenderBinding[];
}

export interface ProductionPlan {
  schemaVersion: "1.0";
  episodeId: string;
  audience: string;
  storyArc: string;
  scenes: PlannedShot[];
}

const nonEmpty = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;

/** Rejects claimed techniques that do not correspond to actual storyboard fields. */
export function validateProductionPlan(plan: ProductionPlan, script: EpisodeScript, storyboard: EpisodeStoryboard): void {
  const errors: string[] = [];
  if (plan.schemaVersion !== "1.0") errors.push("plan.schemaVersion must be 1.0");
  if (plan.episodeId !== script.episodeId) errors.push("plan.episodeId must match script.episodeId");
  if (!nonEmpty(plan.audience) || !nonEmpty(plan.storyArc)) errors.push("plan needs audience and storyArc");
  if (!Array.isArray(plan.scenes) || plan.scenes.length !== storyboard.scenes.length) {
    errors.push("plan must contain exactly one shot for every storyboard scene");
  }
  const seen = new Set<string>();
  for (const shot of plan.scenes ?? []) {
    if (!shot || !nonEmpty(shot.sceneId)) { errors.push("plan shot needs sceneId"); continue; }
    if (seen.has(shot.sceneId)) errors.push(`${shot.sceneId}: duplicate plan shot`);
    seen.add(shot.sceneId);
    const scene = storyboard.scenes.find((item) => item.id === shot.sceneId);
    if (!scene) { errors.push(`${shot.sceneId}: no storyboard scene`); continue; }
    if (shot.beatId !== scene.beatId || !script.beats.some((beat) => beat.id === shot.beatId)) errors.push(`${shot.sceneId}: beatId mismatch`);
    if (![shot.purpose, shot.emotion, shot.viewerSees].every(nonEmpty)) errors.push(`${shot.sceneId}: purpose, emotion and viewerSees are required`);
    if (shot.shotSize && !["wide", "medium", "close", "detail", "graphic"].includes(shot.shotSize)) errors.push(`${shot.sceneId}: unsupported shotSize`);
    if (!Array.isArray(shot.bindings) || shot.bindings.length === 0) { errors.push(`${shot.sceneId}: at least one render binding is required`); continue; }
    if (!shot.bindings.some((binding) => binding?.kind === "component" || binding?.kind === "media" || binding?.kind === "character")) errors.push(`${shot.sceneId}: bind the primary pictured subject to a component or media`);
    for (const binding of shot.bindings) {
      if (!binding || typeof binding !== "object" || !nonEmpty(binding.kind)) { errors.push(`${shot.sceneId}: invalid binding`); continue; }
      let valid = false;
      switch (binding.kind) {
        case "component": valid = scene.components.some((c) => c.slot === binding.target || c.type === binding.target); break;
        case "action": valid = (scene.actions ?? []).some((a) => a.target === binding.target); break;
        case "transition": valid = (scene.transition ?? "cut") === binding.target; break;
        case "setting": valid = (scene.setting ?? "office") === binding.target; break;
        case "effect": valid = (scene.effects ?? []).some((e) => e.type === binding.target); break;
        case "cue": valid = scene.soundCues.some((c) => c.cue === binding.target); break;
        case "media": valid = Boolean(scene.media); break;
        case "mediaCrop": valid = Boolean(scene.media?.startCrop || scene.media?.endCrop); break;
        case "mediaLayer": valid = Boolean(scene.mediaLayers?.length); break;
        case "character": valid = scene.components.some((c) => c.type === "Character"); break;
        case "cinematicLook": valid = (storyboard.look ?? "cinematic") === "cinematic"; break;
        default: errors.push(`${shot.sceneId}: unknown binding ${String(binding.kind)}`); continue;
      }
      if (!valid) errors.push(`${shot.sceneId}: ${binding.kind}${"target" in binding ? ` ${String(binding.target)}` : ""} is not implemented by storyboard`);
    }
  }
  for (const scene of storyboard.scenes) if (!seen.has(scene.id)) errors.push(`${scene.id}: missing plan shot`);
  if (errors.length) throw new Error(`Production plan invalid:\n${errors.map((e) => `- ${e}`).join("\n")}`);
}

/** Production episodes must have a plan; legacy watermarked fixtures remain optional. */
export function checkEpisodeProductionPlan(episodeDir: string, script: EpisodeScript, storyboard: EpisodeStoryboard): boolean {
  const file = path.join(episodeDir, "production-plan.json");
  if (!existsSync(file)) {
    if (!script.fixture) throw new Error(`Real episode needs ${file} before rendering or packaging`);
    return false;
  }
  validateProductionPlan(JSON.parse(readFileSync(file, "utf8")) as ProductionPlan, script, storyboard);
  return true;
}

if (process.argv[1] && /productionPlan\.[cm]?[jt]s$/.test(process.argv[1])) {
  const root = process.cwd();
  const episodeDir = episodeDirFromArgv(process.argv, root);
  const fixtures = loadEpisodeFixtures(root, episodeDir);
  if (!checkEpisodeProductionPlan(episodeDir, fixtures.script, fixtures.storyboard)) throw new Error("Fixture has no production-plan.json to check");
  console.log(`PASS production plan: ${fixtures.storyboard.scenes.length} storyboard scenes mapped to renderer fields`);
}
