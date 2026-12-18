import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import type { EpisodeSpec } from "../packages/composition-templates/src/kit/episode.js";

export function mediaSourcePath(episodeDir: string, file: string): string {
  if (!/^media\/[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(file) || file.split("/").includes("..")) {
    throw new Error(`Media file must be relative to the episode's media/ directory: ${file}`);
  }
  const base = realpathSync(episodeDir);
  const candidate = path.join(base, ...file.split("/"));
  if (!existsSync(candidate)) throw new Error(`Missing episode media: ${candidate}`);
  const actual = realpathSync(candidate);
  if (!actual.startsWith(base + path.sep)) throw new Error(`Episode media escapes its directory: ${file}`);
  if (!statSync(actual).isFile()) throw new Error(`Episode media is not a file: ${file}`);
  return actual;
}

export function mediaContentHash(episodeDir: string, files: string[]): string {
  const h = createHash("sha256");
  for (const file of [...new Set(files)].sort()) {
    h.update(file);
    h.update("\0");
    h.update(createHash("sha256").update(readFileSync(mediaSourcePath(episodeDir, file))).digest());
    h.update("\0");
  }
  return h.digest("hex");
}

/** Copies only referenced media into the bundle's public folder; the Docker worker stays network-isolated. */
export function stageEpisodeMedia(spec: EpisodeSpec, episodeDir: string, renderDir: string, ffprobe = "ffprobe"): void {
  const publicDir = path.join(renderDir, "public");
  const mediaDir = path.join(publicDir, "episode-media");
  rmSync(mediaDir, { recursive: true, force: true });
  mkdirSync(mediaDir, { recursive: true });
  for (const [index, scene] of spec.scenes.entries()) {
    const stage = (media: NonNullable<typeof scene.media>, name: string, layer: boolean): void => {
      const source = mediaSourcePath(episodeDir, media.file);
      if (statSync(source).size > 250 * 1024 * 1024) throw new Error(`Episode media exceeds 250 MB: ${media.file}`);
      if (layer) {
        const probe = spawnSync(ffprobe, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,pix_fmt", "-of", "json", source], { encoding: "utf8" });
        const stream = probe.status === 0 ? (JSON.parse(probe.stdout || "{}") as { streams?: Array<{ width?: number; height?: number; pix_fmt?: string }> }).streams?.[0] : undefined;
        const { width, height, pix_fmt: pixelFormat } = stream ?? {};
        if (probe.status !== 0 || !Number.isFinite(width) || !Number.isFinite(height) || width < 540 || height < 960 || Math.abs(width / height - 9 / 16) > 0.01) {
          throw new Error(`Episode media layer ${media.file} must be a portrait 9:16 image at least 540x960`);
        }
        if (!pixelFormat || !/^(?:rgba|bgra|argb|abgr|yuva\w*|gbrap\w*|ya\d+)$/.test(pixelFormat)) throw new Error(`Episode media layer ${media.file} needs an alpha channel`);
      }
      if (media.kind === "video") {
      const probe = spawnSync(ffprobe, ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", source], { encoding: "utf8" });
      const duration = Number(probe.stdout?.trim());
      const needed = (media.trimStartSec ?? 0) + scene.endSec - scene.startSec;
      if (probe.status !== 0 || !Number.isFinite(duration) || duration + 0.05 < needed) {
        throw new Error(`Episode video ${media.file} must cover selected interval for scene ${scene.id} (through ${needed.toFixed(2)} s)`);
      }
      }
      const filename = `${name}${path.extname(source).toLowerCase()}`;
      copyFileSync(source, path.join(mediaDir, filename));
      media.src = `episode-media/${filename}`;
    };
    if (scene.media) stage(scene.media, `scene-${index}`, false);
    for (const [layerIndex, layer] of (scene.mediaLayers ?? []).entries()) stage(layer, `scene-${index}-layer-${layerIndex}`, true);
  }
}
