import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { currentThumbnail } from "./thumbnail";

test("a package cover must belong to the current video and image", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "thumb-check-"));
  try {
    const video = path.join(dir, "final.mp4");
    const thumbnail = path.join(dir, "thumbnail.png");
    const digest = (file: string): string => createHash("sha256").update(readFileSync(file)).digest("hex");
    writeFileSync(video, "video one");
    writeFileSync(thumbnail, "image one");
    writeFileSync(path.join(dir, "thumbnail.json"), JSON.stringify({ videoSha256: digest(video), thumbnailSha256: digest(thumbnail), frameSec: 2, width: 1080, height: 1920 }));
    expect(currentThumbnail(video, thumbnail)).toBe(true);
    writeFileSync(video, "video two");
    expect(currentThumbnail(video, thumbnail)).toBe(false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
