/**
 * Pixabay stock fetcher (free photos and videos, Pixabay Content License).
 *
 *   npx tsx scripts/pixabay.ts --episode tests/fixtures/episode-f-howto --scene f2 --query "office meeting" [--video] [--min-seconds 6] [--apply]
 *
 * The key is read from the PIXABAY_API_KEY environment variable or from a git-ignored .env file; it is never written anywhere.
 * Rules from the Pixabay API docs: cache responses for 24 h, no permanent hotlinking (files are downloaded), no bulk scraping
 * (one search per scene, 100 requests / 60 s limit), and show where media comes from (provenance is written to the storyboard).
 * Downloaded files go to <episode>/media/, which is git-ignored.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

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

/** The first vertical photo that is at least 1280 px tall. Pixabay's list is already relevance-ranked. */
export function pickImage(hits: PixabayImageHit[]): PixabayImageHit | undefined {
  return hits.find((h) => h.imageHeight >= h.imageWidth && h.imageHeight >= 1280) ?? hits[0];
}

/** A clip long enough for the scene; prefers 1080p ("medium"), then "large", then "small". Never 4K "large" over 1080p to keep files small. */
export function pickVideo(hits: PixabayVideoHit[], minSeconds: number): { hit: PixabayVideoHit; file: PixabayVideoFile } | undefined {
  for (const hit of hits) {
    if (hit.duration + 0.05 < minSeconds) continue;
    const file = [hit.videos.medium, hit.videos.large, hit.videos.small].find((f) => f && f.url);
    if (file) return { hit, file };
  }
  return undefined;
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
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
  mkdirSync(path.dirname(dest), { recursive: true });
  writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
}

export interface FetchOptions { root: string; episodeDir: string; sceneId: string; query: string; video: boolean; minSeconds: number; apply: boolean; fetchFn?: typeof fetch }

export async function fetchForScene(o: FetchOptions): Promise<ReturnType<typeof provenance>> {
  const fetchFn = o.fetchFn ?? fetch;
  const key = loadKey(o.root);
  const cacheDir = path.join(o.root, "out", "pixabay-cache");
  const kind = o.video ? "video" : "image";
  const json = (await cachedJson(searchUrl(kind, o.query, key), cacheDir, fetchFn)) as { hits?: unknown[] };
  const hits = json.hits ?? [];
  let url: string; let ext: string; let prov: ReturnType<typeof provenance>;
  const stem = `${o.sceneId}-pixabay`;
  if (!o.video) {
    const hit = pickImage(hits as PixabayImageHit[]);
    if (!hit) throw new Error(`No Pixabay photo for "${o.query}"`);
    url = hit.largeImageURL; ext = ".jpg"; prov = provenance("image", hit, `media/${stem}${ext}`);
  } else {
    const pick = pickVideo(hits as PixabayVideoHit[], o.minSeconds);
    if (!pick) throw new Error(`No Pixabay video of at least ${o.minSeconds}s for "${o.query}"`);
    url = pick.file.url; ext = ".mp4"; prov = provenance("video", pick.hit, `media/${stem}${ext}`);
  }
  await download(url, path.join(o.episodeDir, prov.file), fetchFn);
  if (o.apply) {
    const sbFile = path.join(o.episodeDir, "storyboard.json");
    const sb = JSON.parse(readFileSync(sbFile, "utf8")) as { scenes: Array<{ id: string; media?: unknown }> };
    const scene = sb.scenes.find((s) => s.id === o.sceneId);
    if (!scene) throw new Error(`Scene ${o.sceneId} is not in ${sbFile}`);
    scene.media = prov;
    writeFileSync(sbFile, JSON.stringify(sb, null, 2) + "\n");
  }
  return prov;
}

function arg(name: string): string | undefined { const i = process.argv.indexOf(`--${name}`); return i >= 0 ? process.argv[i + 1] : undefined; }

if (process.argv[1]?.endsWith("pixabay.ts")) {
  const episode = arg("episode"); const scene = arg("scene"); const query = arg("query");
  if (!episode || !scene || !query) { console.error("Usage: tsx scripts/pixabay.ts --episode <dir> --scene <id> --query <text> [--video] [--min-seconds N] [--apply]"); process.exit(2); }
  fetchForScene({ root: process.cwd(), episodeDir: path.resolve(episode), sceneId: scene, query, video: process.argv.includes("--video"), minSeconds: Number(arg("min-seconds") ?? 6), apply: process.argv.includes("--apply") })
    .then((p) => console.log(JSON.stringify(p, null, 2)))
    .catch((e) => { console.error(String(e.message ?? e)); process.exit(1); });
}
