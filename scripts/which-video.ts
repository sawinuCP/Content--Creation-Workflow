/** Prints which video the last run produced, and whether it still matches the code. */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { lastRunProblems } from "./renderImage";

const root = process.cwd();
const rec = path.join(root, "out", "last-run.json");
if (!existsSync(rec)) {
  console.log("No finished run recorded (out/last-run.json missing). Any video in out/ is from an older or failed run.");
  process.exit(1);
}
const run = JSON.parse(readFileSync(rec, "utf8"));
console.log(`video     ${run.video}  (${run.videoBytes} bytes, ${run.durationSec}s, ${run.scenes} scenes)`);
console.log(`built     ${run.builtAt}`);
console.log(`episode   ${run.episodeId}   theme ${run.theme}`);
console.log(`code      commit ${run.gitCommit}${run.gitDirty ? " + uncommitted changes" : ""}   image ${run.renderImage}`);
const problems = lastRunProblems(root, path.join(root, run.video));
if (problems.length) {
  console.log("\nWARNING:");
  problems.forEach((p) => console.log(` - ${p}`));
  process.exit(2);
}
console.log("\nOK: this video matches the current code.");
