import { afterEach, describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildEpisodeSpec } from "../packages/composition-templates/src/kit/episode.js";
import { stageEpisodeMedia } from "./episodeMedia.js";
import { fetchForScene, listForScene } from "./pixabay.js";

const temporary: string[] = [];
afterEach(() => { for (const dir of temporary.splice(0)) rmSync(dir, { recursive: true, force: true }); });

function episodeCopy(name: string): { root: string; episodeDir: string } {
  const root = mkdtempSync(path.join(os.tmpdir(), "cw-pixabay-"));
  temporary.push(root);
  const episodeDir = path.join(root, "episode");
  mkdirSync(episodeDir);
  writeFileSync(path.join(root, ".env"), "PIXABAY_API_KEY=test-only\n");
  for (const file of ["script.json", "storyboard.json", "timing.json", "claims.json"]) copyFileSync(path.join(process.cwd(), "tests/fixtures", name, file), path.join(episodeDir, file));
  return { root, episodeDir };
}

describe("Pixabay agent-to-render adapter", () => {
  it("lists, applies, probes and stages a reviewed portrait image without a network call", async () => {
    const { root, episodeDir } = episodeCopy("episode-d");
    const jpg = path.join(root, "portrait.jpg");
    const made = spawnSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "color=c=blue:s=720x1280", "-frames:v", "1", jpg], { encoding: "utf8" });
    expect(made.status).toBe(0);
    const hits = [{ id: 123, pageURL: "https://pixabay.com/photos/123/", user: "creator", imageWidth: 720, imageHeight: 1280, largeImageURL: "https://cdn.pixabay.com/photo/123.jpg", tags: "office" }];
    let downloads = 0;
    const fetchFn = (async (url: string | URL | Request) => {
      if (String(url).includes("/api/")) return new Response(JSON.stringify({ hits }), { status: 200 });
      downloads += 1;
      return new Response(readFileSync(jpg), { status: 200 });
    }) as typeof fetch;
    const base = { root, episodeDir, sceneId: "s2-context", query: "office desk", video: false, apply: true, fetchFn, selectionRationale: "A desk visually establishes the office context." };
    const shortlist = await listForScene(base);
    expect(shortlist.candidates[0]).toMatchObject({ id: 123, portrait: true, source: "https://pixabay.com/photos/123/" });
    expect(downloads).toBe(0);
    await expect(fetchForScene({ ...base, selectedId: 123, selectionRationale: undefined })).rejects.toThrow(/--purpose/);
    expect(downloads).toBe(0);
    await expect(fetchForScene(base)).rejects.toThrow(/--id/);
    const media = await fetchForScene({ ...base, selectedId: 123 });
    expect(media).toMatchObject({ file: "media/s2-context-pixabay-123.jpg", source: "https://pixabay.com/photos/123/", providerAssetId: "123" });
    expect(downloads).toBe(1);
    const storyboard = JSON.parse(readFileSync(path.join(episodeDir, "storyboard.json"), "utf8"));
    expect(storyboard.scenes[1].media).toMatchObject({ providerAssetId: "123", license: "Pixabay Content License", washOpacity: 0.5, blurPx: 3, gradePreset: "neutral", selectionRationale: base.selectionRationale });
    const script = JSON.parse(readFileSync(path.join(episodeDir, "script.json"), "utf8"));
    const timing = JSON.parse(readFileSync(path.join(episodeDir, "timing.json"), "utf8"));
    const theme = JSON.parse(readFileSync(path.join(process.cwd(), "config/themes/paper-office.json"), "utf8"));
    const spec = buildEpisodeSpec(script, storyboard, timing, theme);
    stageEpisodeMedia(spec, episodeDir, path.join(root, "render"));
    expect(spec.scenes[1].media?.src).toBe("episode-media/scene-1.jpg");
    expect(existsSync(path.join(root, "render/public/episode-media/scene-1.jpg"))).toBe(true);
  });

  it("rejects a six-second video for an eight-second scene before download or storyboard edit", async () => {
    const { root, episodeDir } = episodeCopy("episode-f-howto");
    const original = readFileSync(path.join(episodeDir, "storyboard.json"), "utf8");
    let downloads = 0;
    const hits = [{ id: 456, pageURL: "https://pixabay.com/videos/456/", user: "creator", duration: 6.1, tags: "office", videos: { medium: { url: "https://cdn.pixabay.com/video/456.mp4", width: 720, height: 1280, size: 1 } } }];
    const fetchFn = (async (url: string | URL | Request) => { if (String(url).includes("/api/")) return new Response(JSON.stringify({ hits }), { status: 200 }); downloads += 1; throw new Error("unexpected download"); }) as typeof fetch;
    await expect(fetchForScene({ root, episodeDir, sceneId: "f2", query: "office", video: true, apply: true, selectedId: 456, fetchFn, selectionRationale: "The office depicts the narrated workplace." })).rejects.toThrow(/at least/);
    expect(downloads).toBe(0);
    expect(readFileSync(path.join(episodeDir, "storyboard.json"), "utf8")).toBe(original);
  });

  it("applies a decoded portrait video that covers the measured scene", async () => {
    const { root, episodeDir } = episodeCopy("episode-f-howto");
    const mp4 = path.join(root, "portrait.mp4");
    const made = spawnSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "color=c=blue:s=540x960:r=1", "-t", "10", "-c:v", "libx264", "-pix_fmt", "yuv420p", mp4], { encoding: "utf8" });
    expect(made.status).toBe(0);
    const hits = [{ id: 789, pageURL: "https://pixabay.com/videos/789/", user: "creator", duration: 10, tags: "office", videos: { medium: { url: "https://cdn.pixabay.com/video/789.mp4", width: 540, height: 960, size: 1 } } }];
    const fetchFn = (async (url: string | URL | Request) => String(url).includes("/api/")
      ? new Response(JSON.stringify({ hits }), { status: 200 })
      : new Response(readFileSync(mp4), { status: 200 })) as typeof fetch;
    const shortlist = await listForScene({ root, episodeDir, sceneId: "f2", query: "office", video: true, apply: false, fetchFn });
    expect(shortlist.requiredSeconds).toBeGreaterThan(7);
    expect(shortlist.candidates[0]).toMatchObject({ id: 789, portrait: true, longEnough: true });
    const media = await fetchForScene({ root, episodeDir, sceneId: "f2", query: "office", video: true, apply: true, selectedId: 789, fetchFn, selectionRationale: "The office depicts the narrated workplace." });
    expect(media.file).toBe("media/f2-pixabay-789.mp4");
    const storyboard = JSON.parse(readFileSync(path.join(episodeDir, "storyboard.json"), "utf8"));
    const script = JSON.parse(readFileSync(path.join(episodeDir, "script.json"), "utf8"));
    const timing = JSON.parse(readFileSync(path.join(episodeDir, "timing.json"), "utf8"));
    const theme = JSON.parse(readFileSync(path.join(process.cwd(), "config/themes/paper-office.json"), "utf8"));
    const spec = buildEpisodeSpec(script, storyboard, timing, theme);
    stageEpisodeMedia(spec, episodeDir, path.join(root, "render"));
    expect(spec.scenes[1].media?.src).toBe("episode-media/scene-1.mp4");
  });
});
