import { describe, expect, it } from "vitest";
import { DEFAULT_QC_LIMITS, evaluateQc, parseEbur128, parseFraction, sha256, srtFromPages, srtTime, transcriptFromBeats, type ProbeFacts } from "./makeLib.js";

const good: ProbeFacts = {
  width: 1080, height: 1920, fps: 30, durationMs: 38966, videoCodec: "h264", audioCodec: "aac", pixelFormat: "yuv420p",
  fileSizeBytes: 3_700_000, integratedLufs: -14.2, truePeakDb: -1.5, meanVolumeDb: -17.1, seekable: true,
};
const limits = { ...DEFAULT_QC_LIMITS, minDurationMs: 35000, maxDurationMs: 55000 };

describe("srt", () => {
  it("formats times", () => {
    expect(srtTime(0)).toBe("00:00:00,000");
    expect(srtTime(3661.5)).toBe("01:01:01,500");
  });
  it("numbers cues and never overlaps them", () => {
    const pages = [
      { startSec: 0, endSec: 2, text: "one two three", words: [], lines: 1, widthPx: 1, heightPx: 1, sentenceIndex: 0 },
      { startSec: 1.9, endSec: 4, text: "four five six", words: [], lines: 1, widthPx: 1, heightPx: 1, sentenceIndex: 0 },
    ];
    const srt = srtFromPages(pages);
    expect(srt).toContain("1\n00:00:00,000 --> 00:00:02,000\none two three");
    expect(srt).toContain("2\n00:00:02,000 --> 00:00:04,000\nfour five six");
  });
  it("transcript joins beats", () => {
    expect(transcriptFromBeats([{ spokenText: "A. " }, { spokenText: "B." }])).toBe("A.\n\nB.\n");
  });
});

describe("qc verdict fails on each bad fact", () => {
  it("passes a good file", () => expect(evaluateQc(good, limits).passed).toBe(true));
  const cases: Array<[string, Partial<ProbeFacts>]> = [
    ["QC_RESOLUTION", { width: 720 }],
    ["QC_FPS", { fps: 24 }],
    ["QC_VIDEO_CODEC", { videoCodec: "vp9" }],
    ["QC_AUDIO_CODEC", { audioCodec: "mp3" }],
    ["QC_PIXEL_FORMAT", { pixelFormat: "yuv444p" }],
    ["QC_DURATION", { durationMs: 20000 }],
    ["QC_SILENT", { meanVolumeDb: -60 }],
    ["QC_LOUDNESS", { integratedLufs: -20 }],
    ["QC_TRUE_PEAK", { truePeakDb: -0.2 }],
    ["QC_SEEKABLE", { seekable: false }],
  ];
  for (const [code, patch] of cases) {
    it(`${code}`, () => {
      const report = evaluateQc({ ...good, ...patch }, limits);
      expect(report.passed).toBe(false);
      expect(report.findings.map((f) => f.code)).toContain(code);
    });
  }
});

describe("parsers and hashes", () => {
  it("parses ebur128 summary", () => {
    const text = "noise\n  Summary:\n\n  Integrated loudness:\n    I:         -14.0 LUFS\n    Threshold: -24.0 LUFS\n\n  True peak:\n    Peak:       -1.5 dBFS\n";
    expect(parseEbur128(text)).toEqual({ integratedLufs: -14, truePeakDb: -1.5 });
    expect(parseEbur128("nothing")).toBeNull();
  });
  it("fractions and sha256", () => {
    expect(parseFraction("30/1")).toBe(30);
    expect(parseFraction("30000/1001")).toBeCloseTo(29.97, 2);
    expect(sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});
