/** Generate a local, episode-specific review page for the decoded final MP4. */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { EpisodeSpec } from "../packages/composition-templates/src/kit/episode.js";
import { episodeReviewHtml } from "./episodeReviewLib.js";

const args = process.argv.slice(2);
const arg = (name: string): string | undefined => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : undefined; };
const video = arg("--video");
const specFile = arg("--spec");
if (!video || !specFile) throw new Error("Usage: tsx scripts/episode-review.ts --video <mp4> --spec <episode-spec.json> [--out <dir>]");
const outDir = path.resolve(arg("--out") ?? path.join(path.dirname(path.resolve(video)), "review"));
const spec = JSON.parse(readFileSync(specFile, "utf8")) as EpisodeSpec;
const videoSha256 = createHash("sha256").update(readFileSync(video)).digest("hex");
const videoHref = path.relative(outDir, path.resolve(video)).replaceAll("\\", "/");
mkdirSync(outDir, { recursive: true });
writeFileSync(path.join(outDir, "index.html"), episodeReviewHtml(spec, videoHref, videoSha256));
console.log(`Episode review: ${path.join(outDir, "index.html")}`);
