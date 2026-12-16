import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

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

/** A different kit means a different tag, so an old image can never be used for new code. */
export function imageTagFor(hash: string): string {
  return `${IMAGE_REPO}:${REMOTION_VERSION}-${hash.slice(0, 12)}`;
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
}

/** Problems that mean "the video you are about to open may not match the current code". Empty list = fresh. */
export function lastRunProblems(root: string, videoAbs: string): string[] {
  const rec = path.join(root, "out", "last-run.json");
  if (!existsSync(rec)) return ["out/last-run.json is missing: the render did not finish, so any video on disk is OLD"];
  const run = JSON.parse(readFileSync(rec, "utf8")) as LastRun;
  const problems: string[] = [];
  if (!existsSync(videoAbs)) return [`${path.relative(root, videoAbs)} does not exist`];
  const sha = createHash("sha256").update(readFileSync(videoAbs)).digest("hex");
  if (sha !== run.videoSha256) problems.push("the video on disk is not the one the last run recorded (it was replaced or edited)");
  if (run.kitHash !== renderInputsHash(root)) problems.push("the kit or renderer changed after this video was rendered: the video is OLD, render again");
  return problems;
}
