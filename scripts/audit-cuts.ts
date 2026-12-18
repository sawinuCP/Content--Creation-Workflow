/** Dense, decoded cut contact sheet for human transition review. */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { EpisodeSpec } from "../packages/composition-templates/src/kit/episode.js";

const args = process.argv.slice(2);
const arg = (name: string): string | undefined => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : undefined; };
const video = arg("--video");
const specFile = arg("--spec");
if (!video || !specFile) throw new Error("Usage: tsx scripts/audit-cuts.ts --video <mp4> --spec <episode-spec.json>");
const spec = JSON.parse(readFileSync(specFile, "utf8")) as EpisodeSpec;
const outDir = path.resolve(arg("--out") ?? "out/cut-audit");
mkdirSync(outDir, { recursive: true });
const ffmpeg = process.env.FFMPEG_PATH ?? "ffmpeg";
const escape = (value: string): string => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const rows: Array<{ scene: string; transition: string; purpose: string; timeSec: number; files: string[] }> = [];
for (let index = 1; index < spec.scenes.length; index += 1) {
  const scene = spec.scenes[index];
  const frames = [Math.max(0, scene.startFrame - 2), scene.startFrame, Math.min(spec.durationFrames - 1, scene.startFrame + 3)];
  const files: string[] = [];
  for (const [position, frame] of frames.entries()) {
    const file = `cut-${String(index).padStart(2, "0")}-${["before", "at", "after"][position]}.png`;
    const result = spawnSync(ffmpeg, ["-v", "error", "-ss", (frame / spec.fps).toFixed(4), "-i", video, "-frames:v", "1", "-vf", "scale=270:480:flags=area", "-y", path.join(outDir, file)], { encoding: "utf8" });
    if (result.status !== 0) throw new Error(`Could not decode ${scene.id} cut at frame ${frame}: ${result.stderr}`);
    files.push(file);
  }
  rows.push({ scene: scene.id, transition: scene.transition, purpose: scene.shotPurpose ?? "", timeSec: scene.startFrame / spec.fps, files });
}
const videoHref = path.relative(outDir, path.resolve(video)).replaceAll("\\", "/");
const figures = rows.map((row) => `<section><h2>${escape(row.scene)} — ${escape(row.transition)} at ${row.timeSec.toFixed(2)}s</h2><p>${escape(row.purpose)}</p><div class="frames">${row.files.map((file) => `<figure><img src="${file}" alt="${escape(row.scene)} ${file}"><figcaption>${file.split("-").at(-1)?.replace(".png", "")}</figcaption></figure>`).join("")}</div></section>`).join("\n");
writeFileSync(path.join(outDir, "index.html"), `<!doctype html><meta charset="utf-8"><title>Cut audit</title><style>body{font:16px Arial;background:#202020;color:#eee;margin:24px}a{color:#8cf}.frames{display:flex;gap:12px;flex-wrap:wrap}figure{margin:0}img{width:270px;height:480px;object-fit:cover}figcaption{text-align:center;padding:7px}section{border-top:1px solid #666;padding:16px 0}</style><h1>Decoded cut audit</h1><p>Inspect empty frames, stray bars, caption changes, and subject continuity. <a href="${escape(videoHref)}">Open video with audio</a>.</p>${figures}`);
writeFileSync(path.join(outDir, "manifest.json"), `${JSON.stringify({ video: path.resolve(video), spec: path.resolve(specFile), rows }, null, 2)}\n`);
console.log(`Reviewed ${rows.length} cuts: ${path.join(outDir, "index.html")}`);
