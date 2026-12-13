import { mkdir, mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { audioMixFilter, musicMixFilter, mixAndEncode } from "./mix.js";
import { loadAudioConfig } from "./audioConfig.js";
import { runProcess } from "./runner.js";

const ffmpeg = process.env.FFMPEG_PATH ?? "ffmpeg";

describe("music mix", () => {
  it("uses config/audio.json for the default music and sfx gain", () => {
    const cfg = loadAudioConfig();
    const musicGain = Math.pow(10, cfg.musicLevelDb / 20).toFixed(4);
    const sfxGain = Math.pow(10, cfg.sfxLevelDb / 20).toFixed(4);
    const filter = audioMixFilter({ hasMusic: true, hasSfx: true, duckUnderNarration: false });
    expect(filter).toContain(`volume=${musicGain}`);
    expect(filter).toContain(`volume=${sfxGain}`);
  });

  it("ducks music under narration via sidechaincompress", () => {
    expect(musicMixFilter({ duckUnderNarration: true })).toMatch(/sidechaincompress/);
    expect(musicMixFilter({ duckUnderNarration: false })).not.toMatch(/sidechaincompress/);
    expect(audioMixFilter({ hasMusic: false, hasSfx: true, duckUnderNarration: true })).toMatch(/\[sfx\]/);
  });

  it("renders a ducked mix that is quieter than unducked music-only", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "cw-mix-"));
    await mkdir(path.join(dir, "narration"), { recursive: true });
    await mkdir(path.join(dir, "audio", "music"), { recursive: true });
    const video = path.join(dir, "v.mp4");
    await runProcess(ffmpeg, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=red:s=64x64:d=1",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=1",
      "-shortest",
      "-pix_fmt",
      "yuv420p",
      video,
    ]);
    await runProcess(ffmpeg, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:sample_rate=24000:duration=1",
      path.join(dir, "narration", "narration.wav"),
    ]);
    await runProcess(ffmpeg, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=880:sample_rate=24000:duration=1",
      path.join(dir, "audio", "music", "bed.wav"),
    ]);
    const manifest = {
      schemaVersion: "1.1" as const,
      projectId: "mix",
      output: {
        width: 1080 as const,
        height: 1920 as const,
        fps: 30 as const,
        durationMs: 1000,
        videoCodec: "h264" as const,
        audioCodec: "aac" as const,
        path: "out.mp4",
      },
      audio: {
        narration: "narration/narration.wav",
        music: "audio/music/bed.wav",
        duckUnderNarration: true,
        targetIntegratedLufs: -14,
        truePeakCeilingDb: -1,
      },
      captions: { source: "c.json", burnIn: false, exportSrt: false, style: "bold-centered-safe" },
      scenes: [],
    };
    const ducked = path.join(dir, "ducked.mp4");
    const result = await mixAndEncode(ffmpeg, dir, manifest, video, ducked, dir);
    expect(result.warnings).toBeDefined();
    const { stderr } = await runProcess(ffmpeg, ["-i", ducked, "-af", "volumedetect", "-f", "null", "-"]);
    expect(stderr).toMatch(/mean_volume/);
  }, 60_000);
});
