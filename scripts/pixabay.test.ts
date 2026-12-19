import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { loadKey, parseEnvFile, pickImage, pickVideo, provenance, sceneDurationSeconds, searchUrl, type PixabayVideoHit } from "./pixabay.js";

describe("pixabay helpers", () => {
  it("parses .env lines and ignores comments", () => {
    expect(parseEnvFile('# c\nPIXABAY_API_KEY="abc"\nX=1\n')).toEqual({ PIXABAY_API_KEY: "abc", X: "1" });
  });
  it("prefers the environment variable and explains a missing key", () => {
    expect(loadKey("/nonexistent", { PIXABAY_API_KEY: "k" })).toBe("k");
    expect(() => loadKey("/nonexistent", {})).toThrow(/PIXABAY_API_KEY/);
  });
  it("builds vertical photo and film video queries and truncates to 100 chars", () => {
    expect(searchUrl("image", "a b", "k")).toContain("orientation=vertical");
    expect(searchUrl("video", "x".repeat(300), "k")).toMatch(/q=x{100}&/);
  });
  it("picks a vertical photo and a long-enough 1080p clip", () => {
    const img = [{ id: 1, pageURL: "p", user: "u", imageWidth: 2000, imageHeight: 1000, largeImageURL: "a", tags: "" }, { id: 2, pageURL: "p", user: "u", imageWidth: 900, imageHeight: 1600, largeImageURL: "b", tags: "" }];
    expect(pickImage(img)?.id).toBe(2);
    const f = (w: number, h: number) => ({ url: `u${w}`, width: w, height: h, size: 1 });
    const vids: PixabayVideoHit[] = [{ id: 1, pageURL: "p", user: "u", duration: 4, tags: "", videos: { medium: f(1080, 1920) } }, { id: 2, pageURL: "p", user: "u", duration: 9, tags: "", videos: { large: f(2160, 3840), medium: f(1080, 1920) } }];
    expect(pickVideo(vids, 6)?.hit.id).toBe(2);
    expect(pickVideo(vids, 6)?.file.width).toBe(1080);
    expect(pickVideo(vids, 20)).toBeUndefined();
  });
  it("prefers portrait video even when a landscape hit ranks first", () => {
    const file = (width: number, height: number) => ({ url: "https://cdn.pixabay.com/test.mp4", width, height, size: 1 });
    const hits: PixabayVideoHit[] = [
      { id: 1, pageURL: "p", user: "u", duration: 12, tags: "", videos: { medium: file(1920, 1080) } },
      { id: 2, pageURL: "p", user: "u", duration: 11, tags: "", videos: { medium: file(720, 1280) } },
    ];
    expect(pickVideo(hits, 8)?.hit.id).toBe(2);
    expect(pickVideo(hits.slice(0, 1), 8)).toBeUndefined();
    expect(pickVideo(hits.slice(0, 1), 8, true)?.hit.id).toBe(1);
    expect(pickImage([{ id: 3, pageURL: "p", user: "u", imageWidth: 1600, imageHeight: 900, largeImageURL: "x", tags: "" }])).toBeUndefined();
  });
  it("uses measured beat timing for a full scene instead of the old six-second default", () => {
    const dir = path.join(process.cwd(), "tests/fixtures/episode-f-howto");
    const script = JSON.parse(readFileSync(path.join(dir, "script.json"), "utf8"));
    const storyboard = JSON.parse(readFileSync(path.join(dir, "storyboard.json"), "utf8"));
    const timing = JSON.parse(readFileSync(path.join(dir, "timing.json"), "utf8"));
    expect(sceneDurationSeconds(script, storyboard, timing, "f2")).toBeGreaterThan(7);
    expect(sceneDurationSeconds(script, storyboard, timing, "f2")).toBeLessThan(9);
  });
  it("records source, license and attribution", () => {
    const p = provenance("image", { id: 7, pageURL: "https://pixabay.com/x", user: "sam" }, "media/a.jpg");
    expect(p).toMatchObject({ license: "Pixabay Content License", source: "https://pixabay.com/x" });
    expect(p.attribution).toContain("sam");
  });
});
