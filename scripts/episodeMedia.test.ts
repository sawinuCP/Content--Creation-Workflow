import { afterEach, expect, it } from "vitest";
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
