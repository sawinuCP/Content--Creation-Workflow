import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { loadEpisodeFixtures } from "../packages/composition-templates/src/kit/episodeLoad.js";
import { mediaContentHash } from "./episodeMedia.js";
import { episodeAudioDir } from "./audioSnapshot.js";

export const REMOTION_VERSION = "4.0.548";
export const IMAGE_REPO = "content-workflow/remotion-renderer";

/** Everything that is copied into the renderer image (see containers/remotion-renderer/Dockerfile). */
const INPUT_ROOTS = [
  "containers/remotion-renderer/Dockerfile",
  "containers/remotion-renderer/package.json",
  "containers/remotion-renderer/tsconfig.json",
  "containers/remotion-renderer/src",
  "packages/composition-templates/src/kit",
];

function walk(abs: string, out: string[]): void {
  if (!existsSync(abs)) return;
  const st = statSync(abs);
  if (st.isFile()) {
    out.push(abs);
    return;
  }
  for (const name of readdirSync(abs).sort()) {
    if (name === "node_modules" || name === "dist") continue;
    walk(path.join(abs, name), out);
  }
}

/** Test files are excluded by .dockerignore, so they must not change the hash either. */
export function isImageInput(file: string): boolean {
  return !/\.test\.(ts|tsx)$/.test(file);
}

export function renderInputsHash(root: string): string {
  const files: string[] = [];
  for (const r of INPUT_ROOTS) walk(path.join(root, r), files);
  const h = createHash("sha256");
  for (const f of files.filter(isImageInput)) {
    h.update(path.relative(root, f).replace(/\\/g, "/"));
    h.update("\0");
    h.update(readFileSync(f));
    h.update("\0");
  }
  return h.digest("hex");
}

/** One stable local renderer tag. The image label records the current kit hash. */
export function imageTagFor(_hash: string): string {
  return `${IMAGE_REPO}:${REMOTION_VERSION}-local`;
}

export function imageMatchesKit(labelHash: string | undefined, kitHash: string): boolean {
  return labelHash === kitHash;
}

function hashFile(h: ReturnType<typeof createHash>, label: string, abs: string): void {
  h.update(label);
  h.update("\0");
  if (existsSync(abs)) h.update(readFileSync(abs));
  else h.update("missing");
  h.update("\0");
}

/**
 * Hash of every input that decides the rendered video besides the kit: the
 * fixture script/storyboard/claims, the timing file actually used, the theme
 * palette, the segmented narration and the final mix. `--skip-render` and
 * `which-video` compare this against the value recorded at render time, so a
 * new storyboard can never silently reuse an older video.
 */
export function episodeInputsHash(root: string, episodeDir: string, theme: string): string {
  // episodeDir may be relative to the repo root (as stored in last-run.json).
  const fixtures = loadEpisodeFixtures(root, path.resolve(root, episodeDir));
  // Resolve the effective timing file: loadEpisodeFixtures already picked it, and its
  // content (not its path) is what the spec depends on, so hashing the JSON is enough.
  const h = createHash("sha256");
  h.update(JSON.stringify({
    script: fixtures.script,
    storyboard: fixtures.storyboard,
    claims: fixtures.claims,
    timing: fixtures.timing,
  }));
  h.update("\0");
  h.update(mediaContentHash(path.resolve(root, episodeDir), fixtures.storyboard.scenes.flatMap((scene) => [scene.media?.file, ...(scene.mediaLayers ?? []).map((layer) => layer.file)].filter((file): file is string => Boolean(file)))));
  h.update("\0");
  hashFile(h, "theme", path.join(root, "config", "themes", `${theme}.json`));
  const audio = episodeAudioDir(root, fixtures.script.episodeId);
  hashFile(h, "narration", path.join(audio, "narration.wav"));
  hashFile(h, "mix", path.join(audio, "mix.wav"));
  return h.digest("hex");
}

export interface LastRun {
  runId: string;
  builtAt: string;
  video: string;
  videoSha256: string;
  kitHash: string;
  renderImage: string;
  gitCommit: string;
  gitDirty: boolean;
  /** Present since 2026-12-16; older records are treated as stale. */
  theme?: string;
  episodeDir?: string;
  inputsSha256?: string;
  audioScoped?: boolean;
}

export function runRecordPath(root: string, videoAbs: string): string {
  return path.join(root, "out", "run-records", `${path.basename(videoAbs, ".mp4")}.json`);
}

/** Problems that mean "the video you are about to open may not match the current code". Empty list = fresh. */
export function lastRunProblems(root: string, videoAbs: string): string[] {
  const scopedRecord = runRecordPath(root, videoAbs);
  const rec = existsSync(scopedRecord) ? scopedRecord : path.join(root, "out", "last-run.json");
  if (!existsSync(rec)) return ["out/last-run.json is missing: the render did not finish, so any video on disk is OLD"];
  const run = JSON.parse(readFileSync(rec, "utf8")) as LastRun;
  const problems: string[] = [];
  if (!existsSync(videoAbs)) return [`${path.relative(root, videoAbs)} does not exist`];
  const sha = createHash("sha256").update(readFileSync(videoAbs)).digest("hex");
  if (sha !== run.videoSha256) problems.push("the video on disk is not the one the last run recorded (it was replaced or edited)");
  if (run.kitHash !== renderInputsHash(root)) problems.push("the kit or renderer changed after this video was rendered: the video is OLD, render again");
  if (run.audioScoped !== true) problems.push("the run predates episode-scoped audio, so freshness cannot be proven: render again");
  if (!run.episodeDir || !run.inputsSha256) {
    problems.push("the run record does not say which script/storyboard/timing it rendered, so freshness cannot be proven: render again");
  } else {
    try {
      const fixture = loadEpisodeFixtures(root, path.resolve(root, run.episodeDir));
      const audio = episodeAudioDir(root, fixture.script.episodeId);
      if (!existsSync(path.join(audio, "narration.wav")) || !existsSync(path.join(audio, "mix.wav"))) problems.push("episode-scoped narration or mix is missing: render again");
      const expected = episodeInputsHash(root, run.episodeDir, run.theme ?? "paper-office");
      if (expected !== run.inputsSha256) {
        problems.push("the script, storyboard, timing, narration, mix or theme changed after this video was rendered: the video is OLD, render again");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      problems.push(`could not recompute the episode inputs (${message}): treat the video as OLD and render again`);
    }
  }
  return problems;
}
