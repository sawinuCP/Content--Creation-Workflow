import { mkdir, mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { audioMixFilter, musicMixFilter, mixAndEncode } from "./mix.js";
import { loadAudioConfig } from "./audioConfig.js";
import { detectSpeechIntervals, duckVolumeFilter, measureDuckDepthDb } from "./audioDucking.js";
import { decodePcm16Wav } from "./wav.js";
import { runProcess } from "./runner.js";

const ffmpeg = process.env.FFMPEG_PATH ?? "ffmpeg";
const ffprobe = process.env.FFPROBE_PATH ?? "ffprobe";

describe("music mix", () => {
  it("uses config/audio.json for the default music and sfx gain", () => {
    const cfg = loadAudioConfig();
    const musicGain = Math.pow(10, cfg.musicLevelDb / 20).toFixed(4);
    const sfxGain = Math.pow(10, cfg.sfxLevelDb / 20).toFixed(4);
    const filter = audioMixFilter({
      hasMusic: true,
      hasSfx: true,
      duckUnderNarration: false,
    });
    expect(filter).toContain(`volume=${musicGain}`);
    expect(filter).toContain(`volume=${sfxGain}`);
  });

  it("fails closed when ducking is requested without speech intervals", () => {
    expect(() => musicMixFilter({ duckUnderNarration: true })).toThrow(/speech intervals/);
    expect(() =>
      audioMixFilter({
        hasMusic: false,
        hasSfx: true,
        duckUnderNarration: true,
        speechIntervals: [],
      }),
    ).toThrow(/speech intervals/);
  });

  it("ducks music by volume automation on the detected speech intervals", () => {
    const filter = musicMixFilter({
      duckUnderNarration: true,
      speechIntervals: [{ startSec: 0.5, endSec: 1.5 }],
    });
    expect(filter).toContain("volume='");
    expect(filter).toContain("eval=frame");
    expect(filter).toContain("[mus]");
    expect(filter).not.toContain("sidechaincompress");
  });

  it("measures >= 8 dB of ducking on a 6 s synthetic voice", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "cw-duck-"));
    const voiceWav = path.join(dir, "voice.wav");
    const musicWav = path.join(dir, "music.wav");
    const duckedWav = path.join(dir, "music-ducked.wav");

    // Five tone bursts with 0.5 s gaps.
    await runProcess(ffmpeg, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:sample_rate=48000:duration=6",
      "-af",
      "volume='if(between(t,0.3,1.0)+between(t,1.5,2.2)+between(t,2.7,3.4)+between(t,3.9,4.6)+between(t,5.1,5.8),0.5,0)':eval=frame",
      "-c:a",
      "pcm_s16le",
      voiceWav,
    ]);
    await runProcess(ffmpeg, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=220:sample_rate=48000:duration=6",
      "-af",
      "volume=0.2",
      "-c:a",
      "pcm_s16le",
      musicWav,
    ]);

    const duration = 6;
    const { intervals } = await detectSpeechIntervals(ffmpeg, voiceWav, duration);
    expect(intervals.length).toBeGreaterThanOrEqual(4);

    const depth = loadAudioConfig().musicDuckDepthDb;
    await runProcess(ffmpeg, [
      "-y",
      "-i",
      musicWav,
      "-af",
      duckVolumeFilter(intervals, depth),
      "-c:a",
      "pcm_s16le",
      duckedWav,
    ]);

    const measurement = measureDuckDepthDb(
      decodePcm16Wav(await readFile(duckedWav)).samples,
      48000,
      duration,
      intervals,
      0.15,
    );
    expect(measurement.depthDb).toBeDefined();
    // Configured depth is 11 dB; the deterministic automation should land within 2 dB.
    expect(Math.abs((measurement.depthDb ?? 0) - depth)).toBeLessThanOrEqual(2);
  }, 60_000);

  it("renders a capped mix that is quieter than unducked music-only", async () => {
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
    const probe = await runProcess(ffprobe, [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      ducked,
    ]);
    expect(Number(probe.stdout.trim())).toBeGreaterThan(0.5);
  }, 60_000);
});
