/** Thirty distinct fixture ideas. `--plan` validates inputs; `--render` makes and checks every MP4 sequentially. */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { validateScript, validateStoryboard } from "../packages/composition-templates/src/kit/episode.js";
import { buildNarrationInput } from "./narrationInput.js";
import { planMockIdea, writeMockIdea } from "./mockIdea.js";
import { resolveTheme } from "./themes.js";
import { finalVideoPath } from "./episodeArgs.js";
import { lastRunProblems } from "./renderImage.js";

const root = process.cwd();
const mode = process.argv.includes("--render") ? "render" : "plan";
const ideas = JSON.parse(readFileSync(path.join(root, "tests", "benchmark-ideas.json"), "utf8")) as string[];
if (ideas.length !== 30 || new Set(ideas).size !== 30) throw new Error("benchmark-ideas.json must contain 30 unique ideas");
const selectedArg = process.argv.indexOf("--indices");
const selected = selectedArg >= 0 ? new Set((process.argv[selectedArg + 1] ?? "").split(",").map(Number)) : null;
if (selected && ([...selected].some((n) => !Number.isInteger(n) || n < 1 || n > 30) || selected.size === 0)) throw new Error("--indices must list numbers 1-30, such as 1,13,19,25");
const reportDir = path.join(root, "out", "benchmarks", "mock-30");
mkdirSync(reportDir, { recursive: true });
const reportName = selected ? `report-${[...selected].sort((a, b) => a - b).join("-")}.json` : mode === "plan" ? "plan-report.json" : "report.json";
const report: { mode: string; startedAt: string; entries: Array<Record<string, unknown>> } = { mode, startedAt: new Date().toISOString(), entries: [] };
const save = () => writeFileSync(path.join(reportDir, reportName), `${JSON.stringify(report, null, 2)}\n`, "utf8");

for (const [index, idea] of ideas.entries()) {
  if (selected && !selected.has(index + 1)) continue;
  const planned = planMockIdea(idea);
  validateScript(planned.script);
  validateStoryboard(planned.storyboard);
  buildNarrationInput(planned.script, []);
  const episodeDir = writeMockIdea(root, idea);
  const entry: Record<string, unknown> = { index: index + 1, idea, family: planned.family, episodeId: planned.script.episodeId, episodeDir: path.relative(root, episodeDir).replace(/\\/g, "/"), status: "planned", visualReview: "pending" };
  report.entries.push(entry);
  if (mode === "render") {
    const output = path.join(root, "out", "runs", planned.script.episodeId, "output");
    const video = path.join(output, "final.mp4");
    const qcPath = path.join(output, "qc-report.json");
    const qcBefore = existsSync(qcPath) ? JSON.parse(readFileSync(qcPath, "utf8")) as { passed?: boolean } : null;
    const sourceVideo = finalVideoPath(root, planned.script.episodeId, resolveTheme(root, undefined, episodeDir));
    if (process.argv.includes("--resume") && existsSync(video) && qcBefore?.passed === true && lastRunProblems(root, sourceVideo).length === 0) {
      Object.assign(entry, { status: "passed", reused: true, video: path.relative(root, video).replace(/\\/g, "/"), bytes: statSync(video).size, qcPassed: true });
      save();
      console.log(`[benchmark] ${index + 1}/30 passed (reused): ${idea}`);
      continue;
    }
    const tsx = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
    const started = Date.now();
    const result = spawnSync(process.execPath, [tsx, "scripts/make.ts", "--dry", "--idea", idea], { cwd: root, encoding: "utf8", maxBuffer: 128 * 1024 * 1024 });
    const logName = `${String(index + 1).padStart(2, "0")}-${planned.script.episodeId}.log`;
    writeFileSync(path.join(reportDir, logName), `${result.stdout ?? ""}\n${result.stderr ?? ""}`, "utf8");
    const qc = existsSync(qcPath) ? JSON.parse(readFileSync(qcPath, "utf8")) as { passed?: boolean } : null;
    const passed = result.status === 0 && existsSync(video) && qc?.passed === true;
    Object.assign(entry, { status: passed ? "passed" : "failed", exitCode: result.status, durationSec: Math.round((Date.now() - started) / 1000), video: passed ? path.relative(root, video).replace(/\\/g, "/") : null, bytes: passed ? statSync(video).size : null, qcPassed: qc?.passed ?? false, log: logName });
    if (passed && existsSync(path.join(root, "out", "check-frames-report.json"))) {
      copyFileSync(path.join(root, "out", "check-frames-report.json"), path.join(reportDir, `${String(index + 1).padStart(2, "0")}-frames.json`));
    }
    for (const [source, suffix] of [["contact-sheet.png", "contact.png"], ["motion-strip.png", "motion.png"]]) {
      const file = path.join(root, "out", source);
      if (existsSync(file) && existsSync(sourceVideo)) copyFileSync(file, path.join(reportDir, `${String(index + 1).padStart(2, "0")}-${suffix}`));
    }
  }
  save();
  console.log(`[benchmark] ${index + 1}/30 ${entry.status}: ${idea}`);
}
console.log(`[benchmark] report: ${path.relative(root, path.join(reportDir, reportName))}`);
