import { afterEach, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { mediaContentHash, mediaSourcePath, stageEpisodeMedia } from "./episodeMedia.js";
import type { EpisodeSpec } from "../packages/composition-templates/src/kit/episode.js";

const created: string[] = [];
afterEach(() => { for (const dir of created.splice(0)) rmSync(dir, { recursive: true, force: true }); });

it("stages a credited local image and changes the input hash when its bytes change", () => {
  const dir = mkdtempSync(path.join(process.cwd(), "out", "episode-media-"));
  created.push(dir);
  const episode = path.join(dir, "episode");
  mkdirSync(path.join(episode, "media"), { recursive: true });
  const source = path.join(episode, "media", "workplace.png");
  writeFileSync(source, "first image");
  const media = { kind: "image" as const, file: "media/workplace.png", source: "Original camera", license: "Owned by creator" };
  const spec = { scenes: [{ id: "s1", startSec: 0, endSec: 3, media }] } as unknown as EpisodeSpec;
  const before = mediaContentHash(episode, [media.file]);
  stageEpisodeMedia(spec, episode, path.join(dir, "render"));
  expect(spec.scenes[0].media?.src).toBe("episode-media/scene-0.png");
  expect(readFileSync(path.join(dir, "render", "public", "episode-media", "scene-0.png"), "utf8")).toBe("first image");
  writeFileSync(source, "changed image");
  expect(mediaContentHash(episode, [media.file])).not.toBe(before);
});

it("rejects media paths outside the episode", () => {
  const dir = mkdtempSync(path.join(process.cwd(), "out", "episode-media-"));
  created.push(dir);
  expect(() => mediaSourcePath(dir, "../secret.png")).toThrow(/relative/);
  expect(() => mediaSourcePath(dir, "media/../secret.png")).toThrow(/relative/);
});

it("checks the selected source interval after a video in-point", () => {
  const dir = mkdtempSync(path.join(process.cwd(), "out", "episode-media-"));
  created.push(dir);
  const episode = path.join(dir, "episode");
  mkdirSync(path.join(episode, "media"), { recursive: true });
  const source = path.join(episode, "media", "clip.mp4");
  const createdClip = spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=c=blue:s=160x90:r=30", "-t", "2", "-c:v", "mpeg4", "-y", source], { encoding: "utf8" });
  expect(createdClip.status, createdClip.stderr).toBe(0);
  const media = { kind: "video" as const, file: "media/clip.mp4", source: "Synthetic test", license: "Generated here", trimStartSec: 0.4 };
  const spec = { scenes: [{ id: "s1", startSec: 0, endSec: 1.5, media }] } as unknown as EpisodeSpec;
  expect(() => stageEpisodeMedia(spec, episode, path.join(dir, "render"))).not.toThrow();
  media.trimStartSec = 0.7;
  expect(() => stageEpisodeMedia(spec, episode, path.join(dir, "render"))).toThrow(/selected interval/);
});

it("stages a portrait foreground layer and includes its bytes in the content hash", () => {
  const dir = mkdtempSync(path.join(process.cwd(), "out", "episode-media-"));
  created.push(dir);
  const episode = path.join(dir, "episode");
  mkdirSync(path.join(episode, "media"), { recursive: true });
  const source = path.join(episode, "media", "foreground.png");
  const generated = spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=c=red:s=540x960:r=1", "-frames:v", "1", "-vf", "format=rgba,colorchannelmixer=aa=0.5", "-y", source], { encoding: "utf8" });
  expect(generated.status, generated.stderr).toBe(0);
  const layer = { kind: "image" as const, file: "media/foreground.png", source: "Synthetic test", license: "Generated here" };
  const spec = { scenes: [{ id: "s1", startSec: 0, endSec: 2, mediaLayers: [layer] }] } as unknown as EpisodeSpec;
  const before = mediaContentHash(episode, [layer.file]);
  stageEpisodeMedia(spec, episode, path.join(dir, "render"));
  expect(spec.scenes[0].mediaLayers[0].src).toBe("episode-media/scene-0-layer-0.png");
  expect(readFileSync(path.join(dir, "render", "public", "episode-media", "scene-0-layer-0.png"))).toEqual(readFileSync(source));
  writeFileSync(source, "changed image");
  expect(mediaContentHash(episode, [layer.file])).not.toBe(before);
  const opaque = path.join(episode, "media", "opaque.png");
  const generatedOpaque = spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=c=red:s=540x960:r=1", "-frames:v", "1", "-pix_fmt", "rgb24", "-y", opaque], { encoding: "utf8" });
  expect(generatedOpaque.status, generatedOpaque.stderr).toBe(0);
  layer.file = "media/opaque.png";
  expect(() => stageEpisodeMedia(spec, episode, path.join(dir, "render"))).toThrow(/alpha channel/);
});
