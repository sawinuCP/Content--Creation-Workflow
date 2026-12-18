import { mkdtempSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyStock, stockRequests } from "./stock.js";

describe("stock footage for mock ideas", () => {
  it("asks for two scenes per topic and keeps the hook and the call to action graphic", () => {
    for (const f of ["layoffs", "pay", "ai", "jobs", "general"] as const) {
      expect(stockRequests(f).map((r) => r.sceneId)).toEqual(["s1", "s3"]);
    }
  });

  it("downloads a clip, records provenance in the storyboard, and skips softly when the key is missing", async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "stock-"));
    writeFileSync(path.join(dir, "storyboard.json"), JSON.stringify({ scenes: [{ id: "s1" }, { id: "s3" }] }));
    const old = process.env.PIXABAY_API_KEY;
    delete process.env.PIXABAY_API_KEY;
    const none = await applyStock(dir, dir, "pay");
    expect(none.applied).toEqual([]);
    expect(none.skipped[0]).toMatch(/PIXABAY_API_KEY/);

    process.env.PIXABAY_API_KEY = "test-key";
    const fake = (async (url: string) => {
      if (String(url).includes("pixabay.com/api/videos")) {
        return new Response(JSON.stringify({ hits: [{ id: 5, pageURL: "https://pixabay.com/videos/id-5/", user: "ann", duration: 15, tags: "", videos: { medium: { url: "https://cdn.example/v.mp4", width: 1920, height: 1080, size: 3 } } }] }), { status: 200 });
      }
      return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
    }) as unknown as typeof fetch;
    const out = await applyStock(dir, dir, "pay", fake);
    if (old === undefined) delete process.env.PIXABAY_API_KEY; else process.env.PIXABAY_API_KEY = old;
    expect(out.skipped).toEqual([]);
    const sb = JSON.parse(readFileSync(path.join(dir, "storyboard.json"), "utf8"));
    expect(sb.scenes[0].media).toMatchObject({ kind: "video", license: "Pixabay Content License", file: "media/s1-pixabay.mp4" });
    expect(existsSync(path.join(dir, "media", "s3-pixabay.mp4"))).toBe(true);
  });
});
