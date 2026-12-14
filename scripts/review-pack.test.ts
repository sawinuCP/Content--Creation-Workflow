import { describe, expect, it } from "vitest";
import { isValidStill, reviewHtml } from "./reviewPackLib.js";

const png = (n: number) => {
  const b = new Uint8Array(n);
  b.set([0x89, 0x50, 0x4e, 0x47]);
  return b;
};
describe("review pack stills", () => {
  it("rejects a 1-byte file", () => expect(isValidStill(new Uint8Array(1))).toBe(false));
  it("rejects 30 KB that is not a PNG", () => expect(isValidStill(new Uint8Array(30 * 1024))).toBe(false));
  it("accepts a 30 KB PNG", () => expect(isValidStill(png(30 * 1024))).toBe(true));
  it("html lists every second and links the video", () => {
    const html = reviewHtml([1, 4], "../out/final-episode-d.mp4");
    expect(html).toContain("still-01s.png");
    expect(html).toContain("still-04s.png");
    expect(html).toContain("final-episode-d.mp4");
  });
});
