/**
 * Pixabay stock fetcher (free photos and videos, Pixabay Content License).
 *
 *   npx tsx scripts/pixabay.ts --episode <dir> --scene <id> --query "office meeting" --list [--video] [--reject "ID:reason;ID:reason"]
 *   npx tsx scripts/pixabay.ts --episode <dir> --scene <id> --query "office meeting" --id <reviewed-id> --apply [--video]
 *
 * The key is read from the PIXABAY_API_KEY environment variable or from a git-ignored .env file; it is never written anywhere.
 * Rules from the Pixabay API docs: cache responses for 24 h, no permanent hotlinking (files are downloaded), no bulk scraping
 * (one search per scene, 100 requests / 60 s limit), and show where media comes from (provenance is written to the storyboard).
 * Downloaded files go to <episode>/media/, which is git-ignored.
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import type { EpisodeScript, EpisodeStoryboard, TimingData } from "../packages/composition-templates/src/kit/episode.js";
import { loadEpisodeFixtures } from "../packages/composition-templates/src/kit/episodeLoad.js";

export const PIXABAY_LICENSE = "Pixabay Content License";
export const CACHE_SECONDS = 24 * 3600;

export interface PixabayImageHit { id: number; pageURL: string; user: string; imageWidth: number; imageHeight: number; largeImageURL: string; tags: string }
export interface PixabayVideoFile { url: string; width: number; height: number; size: number }
export interface PixabayVideoHit { id: number; pageURL: string; user: string; duration: number; tags: string; videos: Record<string, PixabayVideoFile> }

export function parseEnvFile(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m || line.trim().startsWith("#")) continue;
    out[m[1]!] = m[2]!.replace(/^["']|["']$/g, "");
  }
  return out;
}

export function loadKey(root: string, env: NodeJS.ProcessEnv = process.env): string {
  if (env.PIXABAY_API_KEY) return env.PIXABAY_API_KEY;
  const file = path.join(root, ".env");
  if (existsSync(file)) {
    const key = parseEnvFile(readFileSync(file, "utf8")).PIXABAY_API_KEY;
    if (key) return key;
  }
  throw new Error("PIXABAY_API_KEY is not set. Add PIXABAY_API_KEY=... to the git-ignored .env file (never commit it).");
}

export function searchUrl(kind: "image" | "video", query: string, key: string): string {
  const q = encodeURIComponent(query.trim().slice(0, 100));
  const base = kind === "image" ? "https://pixabay.com/api/" : "https://pixabay.com/api/videos/";
  const extra = kind === "image" ? "&image_type=photo&orientation=vertical&min_height=1280" : "&video_type=film";
  return `${base}?key=${encodeURIComponent(key)}&q=${q}&safesearch=true&per_page=20${extra}`;
}

/** Prefer a relevant portrait photo. Landscape fallback requires an explicit agent choice. */
export function pickImage(hits: PixabayImageHit[], allowLandscape = false): PixabayImageHit | undefined {
  return hits.find((h) => h.imageHeight > h.imageWidth && h.imageHeight >= 1280 && Boolean(h.largeImageURL))
    ?? (allowLandscape ? hits.find((h) => Boolean(h.largeImageURL)) : undefined);
}

function videoFile(hit: PixabayVideoHit): PixabayVideoFile | undefined {
  return [hit.videos.medium, hit.videos.large, hit.videos.small].find((f) => f && f.url && f.width > 0 && f.height > 0);
}

/** Search relevance is preserved within portrait results; landscape requires explicit opt-in. */
export function pickVideo(hits: PixabayVideoHit[], minSeconds: number, allowLandscape = false): { hit: PixabayVideoHit; file: PixabayVideoFile } | undefined {
  for (const hit of hits.filter((h) => { const file = videoFile(h); return Boolean(file && file.height > file.width); })) {
    if (hit.duration + 0.05 < minSeconds) continue;
    const file = videoFile(hit);
    if (file) return { hit, file };
  }
  if (!allowLandscape) return undefined;
  for (const hit of hits) {
    if (hit.duration + 0.05 < minSeconds) continue;
    const file = videoFile(hit);
    if (file) return { hit, file };
  }
  return undefined;
}

export function sceneDurationSeconds(script: EpisodeScript, storyboard: EpisodeStoryboard, timing: TimingData, sceneId: string): number {
  const scene = storyboard.scenes.find((item) => item.id === sceneId);
  if (!scene) throw new Error(`Scene ${sceneId} is not in storyboard.json`);
  const beat = script.beats.find((item) => item.id === scene.beatId);
  if (!beat) throw new Error(`Scene ${sceneId} refers to missing beat ${scene.beatId}`);
  const sentences = beat.sentenceIndexes.map((index) => timing.sentences.find((item) => item.index === index));
  if (sentences.length === 0 || sentences.some((item) => !item)) throw new Error(`Scene ${sceneId} has no complete measured timing`);
  return Math.max(...sentences.map((item) => item!.endSec)) - Math.min(...sentences.map((item) => item!.startSec));
}

export function provenance(kind: "image" | "video", hit: { id: number; pageURL: string; user: string }, file: string): { kind: "image" | "video"; file: string; source: string; license: string; attribution: string } {
  return { kind, file, source: hit.pageURL, license: PIXABAY_LICENSE, attribution: `${kind === "image" ? "Photo" : "Video"} by ${hit.user} on Pixabay (#${hit.id})` };
}

async function cachedJson(url: string, cacheDir: string, fetchFn: typeof fetch, now = Date.now()): Promise<unknown> {
  mkdirSync(cacheDir, { recursive: true });
  const name = createHash("sha256").update(url.replace(/key=[^&]*/, "key=")).digest("hex").slice(0, 24) + ".json";
  const file = path.join(cacheDir, name);
  if (existsSync(file) && now - statSync(file).mtimeMs < CACHE_SECONDS * 1000) return JSON.parse(readFileSync(file, "utf8"));
  const res = await fetchFn(url);
  if (res.status === 429) throw new Error("Pixabay rate limit (100 requests / 60 s) hit; wait a minute and retry.");
  if (!res.ok) throw new Error(`Pixabay returned HTTP ${res.status}`);
  const json = await res.json();
  writeFileSync(file, JSON.stringify(json));
  return json;
}

async function download(url: string, dest: string, fetchFn: typeof fetch): Promise<void> {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || !(parsed.hostname === "pixabay.com" || parsed.hostname.endsWith(".pixabay.com"))) throw new Error("Pixabay returned an unexpected asset URL");
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
  mkdirSync(path.dirname(dest), { recursive: true });
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length === 0 || bytes.length > 250 * 1024 * 1024) throw new Error("Pixabay asset is empty or exceeds the 250 MB scene-media limit");
  writeFileSync(dest, bytes);
}

export interface FetchOptions {
  root: string; episodeDir: string; sceneId: string; query: string; video: boolean; apply: boolean;
  minSeconds?: number; selectedId?: number; allowLandscape?: boolean; focalPoint?: { x: number; y: number };
  washOpacity?: number;
  blurPx?: number; gradePreset?: "neutral" | "warm" | "cool";
  selectionRationale?: string;
  fetchFn?: typeof fetch; ffprobe?: string;
}

function readScene(o: FetchOptions): { storyboard: EpisodeStoryboard; scene: EpisodeStoryboard["scenes"][number]; requiredSeconds: number } {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,100}$/.test(o.sceneId)) throw new Error("Scene ID must be a simple file-safe identifier");
  if (!o.query.trim()) throw new Error("Pixabay query cannot be empty");
  if (o.selectedId !== undefined && (!Number.isSafeInteger(o.selectedId) || o.selectedId <= 0)) throw new Error("--id must be a positive Pixabay asset ID");
  const storyboard = JSON.parse(readFileSync(path.join(o.episodeDir, "storyboard.json"), "utf8")) as EpisodeStoryboard;
  const scene = storyboard.scenes.find((item) => item.id === o.sceneId);
  if (!scene) throw new Error(`Scene ${o.sceneId} is not in ${path.join(o.episodeDir, "storyboard.json")}`);
  if (o.minSeconds !== undefined && (!Number.isFinite(o.minSeconds) || o.minSeconds <= 0)) throw new Error("--min-seconds must be a positive number");
  if (o.focalPoint && (![o.focalPoint.x, o.focalPoint.y].every((value) => Number.isFinite(value) && value >= 0 && value <= 1))) throw new Error("--focal requires x,y between 0 and 1");
  if (o.washOpacity !== undefined && (!Number.isFinite(o.washOpacity) || o.washOpacity < 0 || o.washOpacity > 0.85)) throw new Error("--wash must be between 0 and 0.85");
  if (o.blurPx !== undefined && (!Number.isFinite(o.blurPx) || o.blurPx < 0 || o.blurPx > 14)) throw new Error("--blur must be between 0 and 14 pixels");
  if (o.gradePreset !== undefined && !["neutral", "warm", "cool"].includes(o.gradePreset)) throw new Error("--grade must be neutral, warm or cool");
  if (o.apply && (!o.selectionRationale || o.selectionRationale.trim().length < 12 || o.selectionRationale.length > 300)) throw new Error("--apply needs --purpose explaining how the reviewed asset depicts this scene (12-300 characters)");
  let requiredSeconds = o.minSeconds ?? 0;
  if (o.video) {
    const { script, timing } = loadEpisodeFixtures(o.root, o.episodeDir);
    requiredSeconds = Math.max(requiredSeconds, sceneDurationSeconds(script, storyboard, timing, o.sceneId) + 0.1);
  }
  return { storyboard, scene, requiredSeconds };
}

async function hitsFor(o: FetchOptions): Promise<unknown[]> {
  const key = loadKey(o.root);
  const json = (await cachedJson(searchUrl(o.video ? "video" : "image", o.query, key), path.join(o.root, "out", "pixabay-cache"), o.fetchFn ?? fetch)) as { hits?: unknown[] };
  return json.hits ?? [];
}

export interface PixabayCandidate { id: number; source: string; contributor: string; tags: string; width: number; height: number; durationSec?: number; portrait: boolean; longEnough: boolean }

/** A metadata-only shortlist for an agent to inspect before choosing --id. */
export async function listForScene(o: FetchOptions): Promise<{ requiredSeconds: number; candidates: PixabayCandidate[] }> {
  const { requiredSeconds } = readScene(o);
  const hits = await hitsFor(o);
  const candidates = o.video ? (hits as PixabayVideoHit[]).map((hit) => {
    const file = videoFile(hit);
    return { id: hit.id, source: hit.pageURL, contributor: hit.user, tags: hit.tags, width: file?.width ?? 0, height: file?.height ?? 0, durationSec: hit.duration, portrait: Boolean(file && file.height > file.width), longEnough: hit.duration + 0.05 >= requiredSeconds };
  }) : (hits as PixabayImageHit[]).map((hit) => ({ id: hit.id, source: hit.pageURL, contributor: hit.user, tags: hit.tags, width: hit.imageWidth, height: hit.imageHeight, portrait: hit.imageHeight > hit.imageWidth, longEnough: true }));
  return { requiredSeconds, candidates };
}

function probeMedia(file: string, video: boolean, requiredSeconds: number, ffprobe: string): { width: number; height: number; durationSec: number } {
  const probe = spawnSync(ffprobe, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", file], { encoding: "utf8" });
  if (probe.status !== 0) throw new Error(`Downloaded Pixabay ${video ? "video" : "image"} could not be decoded by ffprobe`);
  const data = JSON.parse(probe.stdout || "{}") as { streams?: Array<{ width?: number; height?: number }>; format?: { duration?: string } };
  const width = data.streams?.[0]?.width ?? 0;
  const height = data.streams?.[0]?.height ?? 0;
  const durationSec = Number(data.format?.duration ?? 0);
  if (width < 540 || height < 540) throw new Error(`Downloaded Pixabay asset is too small (${width}x${height})`);
  if (video && (!Number.isFinite(durationSec) || durationSec + 0.05 < requiredSeconds)) throw new Error(`Downloaded Pixabay video is ${durationSec.toFixed(2)}s, shorter than this scene's required ${requiredSeconds.toFixed(2)}s`);
  return { width, height, durationSec };
}

export async function fetchForScene(o: FetchOptions): Promise<ReturnType<typeof provenance>> {
  const fetchFn = o.fetchFn ?? fetch;
  const { storyboard, scene, requiredSeconds } = readScene(o);
  if (o.apply && o.selectedId === undefined) throw new Error("--apply needs --id from a reviewed --list shortlist");
  const hits = await hitsFor(o);
  let url: string; let ext: string; let prov: ReturnType<typeof provenance>; let assetId: number;
  let selectedPortrait: boolean;
  if (!o.video) {
    const choices = o.selectedId === undefined ? hits as PixabayImageHit[] : (hits as PixabayImageHit[]).filter((hit) => hit.id === o.selectedId);
    const hit = pickImage(choices, o.allowLandscape);
    if (!hit) throw new Error(`No suitable Pixabay portrait photo for "${o.query}"${o.selectedId === undefined ? "" : ` with ID ${o.selectedId}`}; use --list to review candidates`);
    url = hit.largeImageURL; ext = ".jpg"; prov = provenance("image", hit, `media/${o.sceneId}-pixabay-${hit.id}${ext}`);
    assetId = hit.id;
    selectedPortrait = hit.imageHeight > hit.imageWidth;
  } else {
    const choices = o.selectedId === undefined ? hits as PixabayVideoHit[] : (hits as PixabayVideoHit[]).filter((hit) => hit.id === o.selectedId);
    const pick = pickVideo(choices, requiredSeconds, o.allowLandscape);
    if (!pick) throw new Error(`No suitable Pixabay portrait video of at least ${requiredSeconds.toFixed(2)}s for "${o.query}"${o.selectedId === undefined ? "" : ` with ID ${o.selectedId}`}; use --list or choose a still`);
    url = pick.file.url; ext = ".mp4"; prov = provenance("video", pick.hit, `media/${o.sceneId}-pixabay-${pick.hit.id}${ext}`);
    assetId = pick.hit.id;
    selectedPortrait = pick.file.height > pick.file.width;
  }
  if (!selectedPortrait && !o.focalPoint) throw new Error("Landscape media needs --allow-landscape and an agent-selected --focal x,y for the portrait crop");
  const destination = path.join(o.episodeDir, prov.file);
  const temporary = `${destination}.download`;
  try {
    await download(url, temporary, fetchFn);
    const details = probeMedia(temporary, o.video, requiredSeconds, o.ffprobe ?? process.env.FFPROBE_PATH ?? "ffprobe");
    if (selectedPortrait && (details.width >= details.height || details.width < 540 || details.height < 960)) throw new Error(`Downloaded Pixabay asset is not a usable portrait (${details.width}x${details.height})`);
    if (!selectedPortrait && details.width <= details.height) throw new Error("Pixabay candidate dimensions changed; review the asset again");
    copyFileSync(temporary, destination);
  } finally {
    rmSync(temporary, { force: true });
  }
  const media = { ...prov, ...(o.focalPoint ? { focalPoint: o.focalPoint } : {}), washOpacity: o.washOpacity ?? 0.5, blurPx: o.blurPx ?? (o.video ? 2 : 3), gradePreset: o.gradePreset ?? "neutral", ...(o.selectionRationale ? { selectionRationale: o.selectionRationale.trim() } : {}), providerAssetId: String(assetId), retrievedAt: new Date().toISOString() };
  if (o.apply) {
    scene.media = media;
    writeFileSync(path.join(o.episodeDir, "storyboard.json"), JSON.stringify(storyboard, null, 2) + "\n");
  }
  return media;
}

export interface MediaReviewEntry { scene: string; query: string; video: boolean; shortlisted: number[]; rejected: Array<{ id: number; reason: string }>; chosen?: { id: number; purpose: string } }

/** Keeps a small per-episode review log (Pixabay IDs and reasons only, no key) so a later agent does not repeat a rejected choice. */
export function recordMediaReview(episodeDir: string, entry: MediaReviewEntry): string {
  const file = path.join(episodeDir, "media-review.json");
  const log: { entries: MediaReviewEntry[] } = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { entries: [] };
  const i = log.entries.findIndex((e) => e.scene === entry.scene && e.query === entry.query && e.video === entry.video);
  if (i >= 0) {
    const prev = log.entries[i]!;
    const rejected = [...prev.rejected];
    for (const r of entry.rejected) if (!rejected.some((x) => x.id === r.id)) rejected.push(r);
    log.entries[i] = { ...prev, ...entry, shortlisted: entry.shortlisted.length ? entry.shortlisted : prev.shortlisted, rejected, chosen: entry.chosen ?? prev.chosen };
  } else log.entries.push(entry);
  writeFileSync(file, JSON.stringify(log, null, 2) + "\n");
  return file;
}

/** "123:too generic office;456:landscape crop loses the subject" -> [{id,reason}] */
export function parseRejects(text: string | undefined): Array<{ id: number; reason: string }> {
  if (!text) return [];
  return text.split(";").map((part) => part.trim()).filter(Boolean).map((part) => {
    const m = /^(\d+)\s*:\s*(.{8,200})$/.exec(part);
    if (!m) throw new Error(`--reject entries must look like "<pixabay id>:<reason of at least 8 characters>" separated by ';' (got "${part}")`);
    return { id: Number(m[1]), reason: m[2]!.trim() };
  });
}

function arg(name: string): string | undefined { const i = process.argv.indexOf(`--${name}`); return i >= 0 ? process.argv[i + 1] : undefined; }

if (process.argv[1]?.endsWith("pixabay.ts")) {
  const episode = arg("episode"); const scene = arg("scene"); const query = arg("query");
  if (!episode || !scene || !query) { console.error("Usage: tsx scripts/pixabay.ts --episode <dir> --scene <id> --query <text> [--video] [--list [--reject ID:reason;ID:reason] | --id N --apply --purpose <reason> [--reject ID:reason]] [--allow-landscape --focal x,y] [--min-seconds N] [--wash 0.5] [--blur 3] [--grade neutral]"); process.exit(2); }
  const focal = arg("focal")?.split(",").map(Number);
  const options: FetchOptions = {
    root: process.cwd(), episodeDir: path.resolve(episode), sceneId: scene, query,
    video: process.argv.includes("--video"), apply: process.argv.includes("--apply"),
    selectedId: arg("id") === undefined ? undefined : Number(arg("id")),
    minSeconds: arg("min-seconds") === undefined ? undefined : Number(arg("min-seconds")),
    washOpacity: arg("wash") === undefined ? undefined : Number(arg("wash")),
    blurPx: arg("blur") === undefined ? undefined : Number(arg("blur")),
    gradePreset: arg("grade") as FetchOptions["gradePreset"],
    selectionRationale: arg("purpose"),
    allowLandscape: process.argv.includes("--allow-landscape"),
    focalPoint: focal ? { x: focal[0]!, y: focal[1]! } : undefined,
  };
  if (options.selectedId !== undefined && (!Number.isSafeInteger(options.selectedId) || options.selectedId <= 0)) { console.error("--id must be a positive Pixabay asset ID"); process.exit(2); }
  if (focal && focal.length !== 2) { console.error("--focal must be x,y, for example 0.7,0.5"); process.exit(2); }
  const rejected = parseRejects(arg("reject"));
  const isList = process.argv.includes("--list");
  const action = isList ? listForScene(options).then((r) => {
    recordMediaReview(options.episodeDir, { scene, query, video: options.video ?? false, shortlisted: r.candidates.map((c) => c.id), rejected });
    return r;
  }) : fetchForScene(options).then((p) => {
    if (options.apply && options.selectedId !== undefined) recordMediaReview(options.episodeDir, { scene, query, video: options.video ?? false, shortlisted: [], rejected, chosen: { id: options.selectedId, purpose: options.selectionRationale ?? "" } });
    return p;
  });
  action.then((p) => console.log(JSON.stringify(p, null, 2)))
    .catch((e) => { console.error(String(e.message ?? e)); process.exit(1); });
}
