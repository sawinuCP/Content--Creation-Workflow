import { describe, expect, it } from "vitest";
import { loadV3Configs, wpmGuard } from "@content-workflow/shorts-v3";
import { DEFAULT_QC_LIMITS, evaluateQc, type ProbeFacts } from "./makeLib.js";

describe("55–60 second production window", () => {
  it("accepts a measured 58 second decoder or job-check episode at the guard and QC limits", async () => {
    const { formats } = await loadV3Configs(process.cwd());
    const facts = { width: 1080, height: 1920, fps: 30, durationMs: 58_000, videoCodec: "h264", audioCodec: "aac", pixelFormat: "yuv420p", fileSizeBytes: 4_000_000, integratedLufs: -14, truePeakDb: -1.5, meanVolumeDb: -18, seekable: true } as ProbeFacts;
    for (const id of ["decoder", "job_check"] as const) {
      const format = formats.formats[id];
      expect(format.maxDurationMs).toBe(60_000);
      expect(wpmGuard("word ".repeat(150), 58_000, format)).toEqual([]);
      expect(evaluateQc(facts, { ...DEFAULT_QC_LIMITS, minDurationMs: format.minDurationMs, maxDurationMs: format.maxDurationMs }).passed).toBe(true);
      expect(evaluateQc({ ...facts, durationMs: 60_100 }, { ...DEFAULT_QC_LIMITS, minDurationMs: format.minDurationMs, maxDurationMs: format.maxDurationMs }).passed).toBe(false);
    }
  });
});
