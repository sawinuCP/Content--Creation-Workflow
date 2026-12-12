import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// Force test isolation: override worker env so results are deterministic
process.env.USE_ENERGY_FORCED_ALIGN = "1";
process.env.MFA_DISABLE = "1";
import { runPythonWorker, synthesizeChunk } from "./workers.js";

describe("python workers", () => {
  it("health checks without GPU", () => {
    const tts = runPythonWorker("python/tts-worker/worker.py", { op: "health" });
    expect(tts.gpuRequired).toBe(false);
    const align = runPythonWorker("python/alignment-worker/worker.py", { op: "health" });
    expect(align.engine).toBe("energy-forced-align");
    expect(align.fallbackChain).toEqual(["mfa-docker", "energy-forced-align", "chunk-duration-approx"]);
    expect(align.mfaEnabled).toBe(false);
  });

  it("reports MFA preflight without requiring MFA to be enabled", () => {
    const pre = runPythonWorker("python/alignment-worker/worker.py", { op: "mfa-preflight" });
    expect(pre.status).toBe("ok");
    expect(String(pre.image)).toMatch(/montreal-forced-aligner:v3\.4\.4/);
    expect(typeof pre.imagePresent).toBe("boolean");
  });

  it("places words on speech windows from a real wav", async () => {
    const { mkdtemp } = await import("node:fs/promises");
    const os = await import("node:os");
    const path = await import("node:path");
    const { spawnSync } = await import("node:child_process");
    const dir = await mkdtemp(path.join(os.tmpdir(), "cw-align-"));
    const wav = path.join(dir, "t.wav");
    const ff = spawnSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=1", "-ar", "24000", wav], {
      encoding: "utf8",
    });
    expect(ff.status).toBe(0);
    const aligned = runPythonWorker("python/alignment-worker/worker.py", {
      op: "align",
      wavPath: wav,
      ffmpegPath: "ffmpeg",
      chunks: [{ text: "Hello world", startMs: 0, endMs: 1000 }],
    });
    expect(aligned.alignmentEngine).toBe("energy-forced-align");
    expect((aligned.words as unknown[]).length).toBe(2);
  });

  it("rejects empty text with a structured code", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "cw-tts-"));
    expect(() =>
      synthesizeChunk({
        pythonPath: "python",
        text: "",
        voice: "af_heart",
        speed: 1,
        outputPath: path.join(dir, "x.wav"),
        language: "en",
      }),
    ).toThrow(/EMPTY_TEXT/);
    expect(() =>
      synthesizeChunk({
        pythonPath: "python",
        text: "Hola mundo",
        voice: "af_heart",
        speed: 1,
        outputPath: path.join(dir, "es.wav"),
        language: "es",
      }),
    ).toThrow(/UNSUPPORTED_LANGUAGE/);
  });
});
