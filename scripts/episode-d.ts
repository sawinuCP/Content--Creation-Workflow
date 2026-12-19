/**
 * Episode D pipeline: fixtures -> timing -> lip sync -> Docker render -> mux ->
 * contact sheet -> motion strip -> decoded-frame checks.
 *
 * Usage:
 *   npm run episode-d                     # paper-office -> videos/episode-d-fixture/final-episode-d.mp4
 *   npm run episode-d -- --theme evidence-navy   # any file in config/themes; omitted = the storyboard themePreference
 *   npm run episode-d -- --skip-build     # reuse the pinned image
 */
import { episodeDirFromArgv, finalVideoPath } from "./episodeArgs.js";
import { episodeInputsHash, imageMatchesKit, imageTagFor, renderInputsHash, runRecordPath } from "./renderImage.js";
import { stageEpisodeMedia } from "./episodeMedia.js";
import { snapshotEpisodeAudio } from "./audioSnapshot.js";
import { acquireWorkflowLock } from "./workflowLock.js";
import { audioIsAudible, parseVolumeDetect } from "./audioProbe.js";
import { parseEbur128 } from "./makeLib.js";
import { auditVisualClaims } from "./visualClaims.js";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { decodePcm16Wav } from "@content-workflow/media-production-tool";
import { buildEpisodeSpec, validateScript, type EpisodeSpec } from "../packages/composition-templates/src/kit/episode.js";
import { loadEpisodeFixtures, spokenSha256 } from "../packages/composition-templates/src/kit/episodeLoad.js";
import { makeEnvelope, mouthFramesFromEnvelope } from "../packages/composition-templates/src/kit/rig.js";
import type { KitTheme } from "../packages/composition-templates/src/kit/theme.js";
import { checkEpisodeProductionPlan } from "./productionPlan.js";
import { writeThumbnail } from "./thumbnail.js";
import { resolveTheme } from "./themes.js";

const FFMPEG = process.env.FFMPEG_PATH ?? "ffmpeg";
const CONTRACT = "4.0.548";
const root = process.cwd();
const out = path.join(root, "out");


interface Options {
  episodeDir: string;
  theme: string;
  skipBuild: boolean;
  skipPrep: boolean;
}

function parseArgs(): Options {
  const args = process.argv.slice(2);
  const themeIndex = args.indexOf("--theme");
  const episodeDir = episodeDirFromArgv(args, root);
  const theme = resolveTheme(root, themeIndex >= 0 ? args[themeIndex + 1] : undefined, episodeDir);
  return { episodeDir, theme, skipBuild: args.includes("--skip-build"), skipPrep: args.includes("--skip-prep") };
}

function log(stage: string, message: string): void {
  console.log(`[${new Date().toISOString()}] ${stage}: ${message}`);
}

function run(cmd: string, args: string[], label: string): string {
  log(label, `${cmd} ${args.join(" ")}`);
  const result = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) {
    throw new Error(`${label} failed with exit ${result.status}: ${(result.stderr ?? "").slice(-2000)}`);
  }
  return result.stdout ?? "";
}

function dockerPath(p: string): string {
  return p.replace(/\\/g, "/");
}

function buildSpec(options: Options, narration: string): { spec: EpisodeSpec; timingSource: string } {
  const { script, storyboard, timing, timingSource } = loadEpisodeFixtures(root, options.episodeDir);
  checkEpisodeProductionPlan(options.episodeDir, script, storyboard);
  if (!timing.accuracyBasis) throw new Error("timing.json is missing accuracyBasis");
  const themeJson = JSON.parse(
    readFileSync(path.join(root, "config", "themes", `${options.theme}.json`), "utf8"),
  ) as KitTheme;
  if (!existsSync(narration)) throw new Error(`Missing ${narration}; regenerate segmented narration first.`);
  const wav = decodePcm16Wav(readFileSync(narration));
  const envelope = makeEnvelope(wav.samples, wav.sampleRate, script.fps);
  const mouthFrames = mouthFramesFromEnvelope(envelope, script.fps);
  const spec = buildEpisodeSpec(script, storyboard, timing, themeJson, { mouthFrames });
  return { spec, timingSource };
}

function writeJob(spec: EpisodeSpec, theme: ThemeId): { jobPath: string; renderDir: string } {
  const renderDir = path.join(out, `docker-render-${theme}`);
  mkdirSync(renderDir, { recursive: true });
  const jobPath = path.join(renderDir, "remotion-job.json");
  const job = {
    schemaVersion: "1.0",
    contractVersion: CONTRACT,
    projectRoot: "/work",
    outputPath: "/render/visual.mp4",
    mode: "final",
    width: spec.width,
    height: spec.height,
    fps: spec.fps,
    durationMs: Math.round(spec.durationSec * 1000),
    captionStyle: "kit-caption",
    scenes: [],
    episodeSpec: spec,
  };
  writeFileSync(jobPath, JSON.stringify(job, null, 2));
  return { jobPath, renderDir };
}

function mux(theme: ThemeId, visual: string, episodeId: string, buildNote: string, mix: string): string {
  const finalPath = finalVideoPath(root, episodeId, theme);
  mkdirSync(path.dirname(finalPath), { recursive: true });
  if (!existsSync(mix)) throw new Error(`Missing ${mix}; run the Step 1 mixer first.`);
  const ceiling = (JSON.parse(readFileSync(path.join(root, "config", "audio.json"), "utf8")) as { truePeakDb: number }).truePeakDb;
  // Limit transients before AAC: the encoder can overshoot a compliant WAV by
  // several dB. Lowering the whole track instead would fail integrated LUFS.
  let limiterCeiling = 0.7;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    run(FFMPEG, [
      "-y", "-hide_banner", "-loglevel", "error",
      "-i", visual, "-i", mix,
      "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac",
      "-profile:a", "aac_low", "-ar", "48000", "-ac", "2", "-b:a", "192k",
      "-af", `alimiter=limit=${limiterCeiling.toFixed(4)}:attack=5:release=50:level=false`,
      "-shortest", "-metadata", `comment=${buildNote}`, "-movflags", "+faststart", finalPath,
    ], "mux");
    const measured = spawnSync(FFMPEG, ["-hide_banner", "-nostats", "-i", finalPath, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
    const truePeakDb = parseEbur128(measured.stderr ?? "")?.truePeakDb;
    if (measured.status !== 0 || truePeakDb === undefined) throw new Error("Could not measure the final AAC true peak");
    log("mux", `decoded AAC true peak ${truePeakDb.toFixed(1)} dBTP (limit ${ceiling})`);
    if (truePeakDb <= ceiling - 0.1) return finalPath;
    limiterCeiling *= 10 ** (-Math.max(0.5, truePeakDb - ceiling + 0.5) / 20);
  }
  throw new Error(`AAC true peak still exceeds ${ceiling} dBTP after limiting`);
}

function contactSheet(theme: ThemeId, spec: EpisodeSpec, finalPath: string): void {
  const frameNumbers = spec.scenes.map((scene) => Math.round(((scene.startSec + scene.endSec) / 2) * spec.fps));
  const select = frameNumbers.map((frame) => `eq(n\\,${frame})`).join("+");
  const output = path.join(out, theme === "paper-office" ? "contact-sheet.png" : `contact-sheet-${theme}.png`);
  run(
    FFMPEG,
    [
      "-y",
      "-i", finalPath,
      "-vf", `select='${select}',scale=240:426:flags=area,tile=7x1:padding=8:margin=8`,
      "-frames:v", "1",
      "-vsync", "0",
      output,
    ],
    "contact-sheet",
  );
  if (!existsSync(output)) throw new Error("Contact sheet was not written");
}

function motionStrip(theme: ThemeId, spec: EpisodeSpec, finalPath: string): void {
  const scene = spec.scenes[Math.min(3, spec.scenes.length - 1)];
  const start = Math.round((scene.startSec + (scene.endSec - scene.startSec) * 0.2) * spec.fps);
  const frames = Array.from({ length: 12 }, (_, index) => start + index * 2);
  const select = frames.map((frame) => `eq(n\\,${frame})`).join("+");
  const output = path.join(out, theme === "paper-office" ? "motion-strip.png" : `motion-strip-${theme}.png`);
  run(
    FFMPEG,
    [
      "-y",
      "-i", finalPath,
      "-vf", `select='${select}',scale=180:320:flags=area,tile=6x2:padding=4:margin=4`,
      "-frames:v", "1",
      "-vsync", "0",
      output,
    ],
    "motion-strip",
  );
}

/** True when the Kokoro output on disk was made from exactly the narration input that was just written. */
function narrationIsCurrent(): boolean {
  try {
    const input = JSON.parse(readFileSync(path.join(out, "narration-input.json"), "utf8")) as { episodeId: string; scriptSha256: string; speed: number; inputSha256?: string };
    const manifest = JSON.parse(readFileSync(path.join(out, "segments", "manifest.json"), "utf8")) as { episodeId?: string; scriptSha256?: string; speed?: number; inputSha256?: string; gapPolicyVersion?: number };
    return Boolean(input.inputSha256) && manifest.episodeId === input.episodeId && manifest.scriptSha256 === input.scriptSha256 && manifest.speed === input.speed && manifest.inputSha256 === input.inputSha256 && manifest.gapPolicyVersion === 2 && existsSync(path.join(out, "narration-seg.wav"));
  } catch {
    return false;
  }
}

function main(): void {
  acquireWorkflowLock(root);
  const options = parseArgs();
  mkdirSync(out, { recursive: true });
  log("stage", `episode-d theme=${options.theme}`);
  const tsx = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
  if (!options.skipPrep) {
    const ep = ["--episode", options.episodeDir];
    run(process.execPath, [tsx, "scripts/prepare-narration.ts", ...ep], "narration-input");
    if (!narrationIsCurrent()) {
      // Kokoro lives in a Python venv (README: .venv-earshot). Fall back to `python` on PATH.
      const venvPython = process.platform === "win32" ? path.join(root, ".venv-earshot", "Scripts", "python.exe") : path.join(root, ".venv-earshot", "bin", "python");
      run(existsSync(venvPython) ? venvPython : "python", ["scripts/kokoro-segment.py"], "narration (Kokoro)");
    } else {
      log("narration", "out/segments already matches this script and speed; reusing");
    }
    run(process.execPath, [tsx, "scripts/step3-timing.ts", ...ep], "timing");
    run(process.execPath, [tsx, "scripts/step1-mix.ts", ...ep], "mix");
  }

  const runId = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  const prepared = loadEpisodeFixtures(root, options.episodeDir);
  validateScript(prepared.script);
  const visualFindings = auditVisualClaims(prepared.script, prepared.storyboard, prepared.claims as Parameters<typeof auditVisualClaims>[2]);
  if (visualFindings.length) throw new Error(`Visible-number claim audit failed: ${visualFindings.map((item) => `${item.sceneId}: ${item.message}`).join("; ")}`);
  const audio = snapshotEpisodeAudio(root, prepared.script.episodeId, spokenSha256(prepared.script));
  const { spec, timingSource } = buildSpec(options, audio.narration);
  stageEpisodeMedia(spec, options.episodeDir, path.join(out, `docker-render-${options.theme}`), process.env.FFPROBE_PATH ?? "ffprobe");
  log("fixtures", `timing=${timingSource} scenes=${spec.scenes.length} frames=${spec.durationFrames} mouthFrames=${spec.mouthFrames?.length ?? 0}`);
  log("captions", "rendered inside the composition (62-78% band)");

  const specPath = path.join(out, `episode-spec-${options.theme}.json`);
  writeFileSync(specPath, JSON.stringify(spec, null, 2));
  log("spec", path.relative(root, specPath));

  // The stable local image is reused while its embedded code hash matches the current kit.
  const kitHash = renderInputsHash(root);
  // The spec depends on these inputs, so record them: a later storyboard/script/timing/theme
  // change must invalidate this video instead of being silently reused by --skip-render.
  const inputsSha256 = episodeInputsHash(root, options.episodeDir, options.theme);
  const IMAGE = imageTagFor(kitHash);
  const inspected = spawnSync("docker", ["image", "inspect", IMAGE, "--format", "{{ index .Config.Labels \"org.content-workflow.kit-sha256\" }}"], { encoding: "utf8" });
  const imageCurrent = inspected.status === 0 && imageMatchesKit(inspected.stdout.trim(), kitHash);
  if (imageCurrent) {
    log("docker-build", `image ${IMAGE} already matches the current code; reusing it`);
  } else if (options.skipBuild) {
    throw new Error(`--skip-build refused: ${IMAGE} is missing or its embedded kit hash differs. Run again without --skip-build.`);
  } else {
    run("docker", ["build", "-f", "containers/remotion-renderer/Dockerfile", "--build-arg", `KIT_SHA256=${kitHash}`, "-t", IMAGE, "."], "docker-build");
  }

  const { jobPath, renderDir } = writeJob(spec, options.theme);
  // A failed run must never leave an older video behind that looks like the new one.
  rmSync(path.join(renderDir, "visual.mp4"), { force: true });
  const targetVideo = finalVideoPath(root, spec.episodeId, options.theme);
  rmSync(targetVideo, { force: true });
  rmSync(path.join(path.dirname(targetVideo), "thumbnail.png"), { force: true });
  rmSync(path.join(path.dirname(targetVideo), "thumbnail.json"), { force: true });
  rmSync(path.join(out, "last-run.json"), { force: true });
  rmSync(runRecordPath(root, targetVideo), { force: true });
  const workDir = path.join(out, "docker-work");
  mkdirSync(workDir, { recursive: true });
  const visual = path.join(renderDir, "visual.mp4");
  run(
    "docker",
    [
      "run", "--rm", "--network", "none",
      "--cpus", "3", "--memory", "4g", "--shm-size", "1g",
      "-v", `${dockerPath(workDir)}:/work:ro`,
      "-v", `${dockerPath(renderDir)}:/render`,
      IMAGE,
      "/render/remotion-job.json",
    ],
    "docker-render",
  );
  if (!existsSync(visual)) throw new Error(`Docker render did not produce ${visual}`);
  log("docker-render", `visual.mp4 ready (job ${path.relative(root, jobPath)})`);

  const finalPath = mux(options.theme, visual, spec.episodeId, `build=${runId} kit=${kitHash.slice(0, 12)}`, audio.mix);
  log("mux", path.relative(root, finalPath));
  const gitHead = spawnSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8" }).stdout?.trim() ?? "unknown";
  const gitDirty = (spawnSync("git", ["status", "--porcelain"], { encoding: "utf8" }).stdout ?? "").trim().length > 0;
  const record = {
    runId,
    builtAt: new Date().toISOString(),
    episodeId: spec.episodeId,
    theme: options.theme,
    video: path.relative(root, finalPath),
    videoBytes: statSync(finalPath).size,
    videoSha256: createHash("sha256").update(readFileSync(finalPath)).digest("hex"),
    specSha256: createHash("sha256").update(readFileSync(specPath)).digest("hex"),
    renderImage: IMAGE,
    kitHash,
    episodeDir: path.relative(root, options.episodeDir).replace(/\\/g, "/"),
    inputsSha256,
    audioScoped: true,
    gitCommit: gitHead,
    gitDirty,
    scenes: spec.scenes.length,
    durationSec: Math.round((spec.durationFrames / spec.fps) * 10) / 10,
  };
  log("rendered", `${record.video} | ${record.builtAt} | commit ${gitHead}${gitDirty ? "+local changes" : ""} | image ${IMAGE}`);
  const probe = spawnSync(FFMPEG, ["-hide_banner", "-i", finalPath, "-vn", "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" });
  const volume = parseVolumeDetect(probe.stderr ?? "");
  log("audio", volume ? `mean ${volume.meanDb} dB, max ${volume.maxDb} dB` : "volumedetect failed");
  if (!audioIsAudible(volume)) throw new Error(`final video audio is silent or too quiet (${JSON.stringify(volume)})`);

  contactSheet(options.theme, spec, finalPath);
  motionStrip(options.theme, spec, finalPath);
  log("stills", "contact sheet + motion strip written");

  run(
    process.execPath,
    [path.join(root, "node_modules", "tsx", "dist", "cli.mjs"), "scripts/check-frames.ts", "--video", finalPath, "--spec", specPath],
    "check-frames",
  );

  const thumbSec = Math.max(0.1, Math.min(2, spec.scenes[0].endSec * 0.45));
  writeThumbnail(finalPath, thumbSec, FFMPEG, process.env.FFPROBE_PATH ?? "ffprobe");
  log("thumbnail", `thumbnail.png from ${thumbSec.toFixed(2)}s; review or select another frame with scripts/thumbnail.ts`);

  // The agent must look at the pixels: first/middle/last frame of every scene plus a one-page sheet. Not a gate; a missing decode only warns.
  const framesDir = path.join(out, "scene-frames");
  const framesRun = spawnSync(process.execPath, [path.join(root, "node_modules", "tsx", "dist", "cli.mjs"), "scripts/scene-frames.ts", "--video", finalPath, "--spec", specPath, "--out", framesDir], { cwd: root, encoding: "utf8" });
  if (framesRun.status === 0) log("scene-frames", `open ${path.relative(root, path.join(framesDir, "sheet.png"))} and each frame, then fill ${path.relative(root, path.join(framesDir, "scene-frames.md"))}`);
  else log("scene-frames", `WARNING could not decode scene frames: ${(framesRun.stderr || framesRun.stdout || "").trim().split("\n").slice(-1)[0]}`);

  // A render is current only after all required checks have passed. A failed
  // check leaves no last-run record, so make/which-video cannot certify it.
  writeFileSync(path.join(out, "last-run.json"), `${JSON.stringify(record, null, 2)}\n`, "utf8");
  const scopedRecord = runRecordPath(root, finalPath);
  mkdirSync(path.dirname(scopedRecord), { recursive: true });
  writeFileSync(scopedRecord, `${JSON.stringify(record, null, 2)}\n`, "utf8");
  log("BUILT", `${record.video} passed frame checks`);

  const report = {
    theme: options.theme,
    finalPath: path.relative(root, finalPath),
    spec: path.relative(root, specPath),
    durationSec: spec.durationSec,
    durationFrames: spec.durationFrames,
    scenes: spec.scenes.map((scene) => ({ id: scene.id, startSec: scene.startSec, endSec: scene.endSec })),
  };
  writeFileSync(path.join(out, `episode-d-report-${options.theme}.json`), JSON.stringify(report, null, 2));
  log("done", path.relative(root, finalPath));
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
