/**
 * Decode first/middle/last frames of every scene from the rendered MP4 so the agent can LOOK at the picture before approving it.
 *   npx tsx scripts/scene-frames.ts --video <mp4> --spec out/episode-spec-<theme>.json [--out out/scene-frames]
 * Writes <out>/NN-scene-position.png (540x960), <out>/sheet.png (3 columns, one row per scene) and <out>/scene-frames.md.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { EpisodeSpec } from "../packages/composition-templates/src/kit/episode.js";
import { FRAME_POSITIONS, frameFileName, sceneFrameNumbers, sceneFramesReport } from "./sceneFramesLib.js";

const args = process.argv.slice(2);
const arg = (name: string): string | undefined => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : undefined; };
const video = arg("--video");
const specFile = arg("--spec");
if (!video || !specFile) throw new Error("Usage: tsx scripts/scene-frames.ts --video <mp4> --spec <episode-spec.json> [--out <dir>]");
const spec = JSON.parse(readFileSync(specFile, "utf8")) as EpisodeSpec;
const outDir = path.resolve(arg("--out") ?? "out/scene-frames");
mkdirSync(outDir, { recursive: true });
const ffmpeg = process.env.FFMPEG_PATH ?? "ffmpeg";
const run = (argv: string[], what: string): void => {
  const result = spawnSync(ffmpeg, argv, { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`${what} failed: ${result.stderr?.trim() || result.error?.message}`);
};

const ordered: string[] = [];
spec.scenes.forEach((scene, index) => {
  sceneFrameNumbers(scene, spec.durationFrames - 1).forEach((frame, i) => {
    const name = frameFileName(index, scene.id, FRAME_POSITIONS[i]!.name);
    run(["-v", "error", "-ss", (frame / spec.fps).toFixed(4), "-i", path.resolve(video), "-frames:v", "1", "-vf", "scale=540:960:flags=area", "-y", path.join(outDir, name)], `decode ${scene.id} frame ${frame}`);
    if (!existsSync(path.join(outDir, name))) throw new Error(`${scene.id}: no frame at ${(frame / spec.fps).toFixed(2)} s. The video is shorter than the spec says (${spec.durationSec.toFixed(1)} s): it is stale or from another run; render again.`);
    ordered.push(name);
  });
});

// One sheet: three frames per scene, so a whole episode can be judged at a glance.
const inputs = ordered.flatMap((name) => ["-i", path.join(outDir, name)]);
const filter = `${ordered.map((_, i) => `[${i}:v]scale=270:480[v${i}]`).join(";")};${ordered.map((_, i) => `[v${i}]`).join("")}xstack=inputs=${ordered.length}:layout=${ordered.map((_, i) => `${(i % 3) * 270}_${Math.floor(i / 3) * 480}`).join("|")}[sheet]`;
run(["-v", "error", ...inputs, "-filter_complex", filter, "-map", "[sheet]", "-frames:v", "1", "-y", path.join(outDir, "sheet.png")], "contact sheet");
writeFileSync(path.join(outDir, "scene-frames.md"), sceneFramesReport(spec, path.relative(process.cwd(), path.resolve(video)).replaceAll("\\", "/")));
console.log(`Scene frames: ${spec.scenes.length} scenes, ${ordered.length} images, sheet ${path.join(outDir, "sheet.png")}, report ${path.join(outDir, "scene-frames.md")}`);
