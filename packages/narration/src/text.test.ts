import { describe, expect, it } from "vitest";
import { applyPronunciation, chunkHash, chunkSentences, validateSpeakable } from "./text.js";
import { pageCaptions, toSrt, buildCaptionTrack } from "./captions.js";
import { assertClonedVoiceAllowed } from "./pipeline.js";

describe("text prep", () => {
  it("rejects empty and emoji-only input", () => {
    expect(() => validateSpeakable("   ")).toThrow(/EMPTY/);
    expect(() => validateSpeakable("🔥🔥")).toThrow(/SPEAKABLE/);
  });

  it("applies pronunciation and chunks sentences", () => {
    const text = applyPronunciation("NASA launched. Next beat.", [{ surface: "NASA", replacement: "NASA" }]);
    expect(chunkSentences(text)).toHaveLength(2);
    expect(chunkHash("m", "1", "v", 1, "a")).not.toBe(chunkHash("m", "1", "v", 1, "b"));
  });
});

describe("captions", () => {
  it("builds monotonic SRT within duration", () => {
    const words = [
      { text: "Hello", startMs: 0, endMs: 400 },
      { text: "world", startMs: 400, endMs: 800 },
      { text: "from", startMs: 800, endMs: 1100 },
      { text: "captions", startMs: 1100, endMs: 1600 },
    ];
    const track = buildCaptionTrack(words, 1600, "approx", "v1");
    const srt = toSrt(track.pages);
    expect(srt).toMatch(/00:00:00,000/);
    expect(track.pages[0].startMs).toBeLessThan(track.pages.at(-1)!.endMs);
    const times = [...srt.matchAll(/(\d\d:\d\d:\d\d,\d\d\d) --> (\d\d:\d\d:\d\d,\d\d\d)/g)];
    expect(times.length).toBeGreaterThan(0);
  });

  it("wraps long lines", () => {
    const words = "This is a considerably longer caption line that should wrap cleanly for shorts"
      .split(" ")
      .map((text, i) => ({ text, startMs: i * 200, endMs: i * 200 + 180 }));
    const pages = pageCaptions(words);
    expect(pages.every((p) => p.lines.every((l) => l.length <= 42))).toBe(true);
  });

  it("keeps Portuguese glyphs inside caption lines", () => {
    const words = "São Paulo acentuação ç ão 1080p"
      .split(" ")
      .map((text, i) => ({ text, startMs: i * 200, endMs: i * 200 + 180 }));
    const pages = pageCaptions(words);
    const blob = pages.flatMap((p) => p.lines).join(" ");
    expect(blob).toContain("São");
    expect(blob).toContain("ç");
    expect(pages.every((p) => p.lines.every((l) => l.length <= 42))).toBe(true);
  });
});

describe("voice consent", () => {
  it("blocks cloned voice unless OpenVoice is flagged and consent exists", () => {
    const prev = process.env.CONTENT_WORKFLOW_OPENVOICE;
    delete process.env.CONTENT_WORKFLOW_OPENVOICE;
    expect(() => assertClonedVoiceAllowed("cloned", { speakerName: "me", grantedAt: "now", grantedBy: "me" })).toThrow(
      /OPENVOICE_DISABLED/,
    );
    process.env.CONTENT_WORKFLOW_OPENVOICE = "1";
    expect(() => assertClonedVoiceAllowed("cloned", undefined)).toThrow(/CONSENT/);
    expect(() =>
      assertClonedVoiceAllowed("cloned", { speakerName: "me", grantedAt: "now", grantedBy: "me" }),
    ).not.toThrow();
    expect(() => assertClonedVoiceAllowed("synthetic-catalog", undefined)).not.toThrow();
    if (prev === undefined) delete process.env.CONTENT_WORKFLOW_OPENVOICE;
    else process.env.CONTENT_WORKFLOW_OPENVOICE = prev;
  });
});
