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
    if (!scene.media) continue;
    const source = mediaSourcePath(episodeDir, scene.media.file);
    if (statSync(source).size > 250 * 1024 * 1024) throw new Error(`Episode media exceeds 250 MB: ${scene.media.file}`);
    if (scene.media.kind === "video") {
      const probe = spawnSync(ffprobe, ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", source], { encoding: "utf8" });
      const duration = Number(probe.stdout?.trim());
      if (probe.status !== 0 || !Number.isFinite(duration) || duration + 0.05 < scene.endSec - scene.startSec) {
        throw new Error(`Episode video ${scene.media.file} must cover scene ${scene.id} (${(scene.endSec - scene.startSec).toFixed(2)} s)`);
      }
    }
    const extension = path.extname(source).toLowerCase();
    const name = `scene-${index}${extension}`;
    copyFileSync(source, path.join(mediaDir, name));
    scene.media.src = `episode-media/${name}`;
  }
}
