import { describe, expect, it } from "vitest";
import { AUDIO_CONFIG_KEYS, loadAudioConfig, parseAudioConfig } from "./audioConfig.js";

describe("config/audio.json", () => {
  it("parses the real file and exposes exactly the mixer keys", () => {
    const cfg = loadAudioConfig();
    expect(Object.keys(cfg).sort()).toEqual([...AUDIO_CONFIG_KEYS].sort());
  });

  it("keeps every numeric value within a sane mixing range", () => {
    const cfg = loadAudioConfig();
    expect(cfg.voiceLevelDb).toBe(0);
    expect(cfg.musicLevelDb).toBeLessThanOrEqual(0);
    expect(cfg.musicLevelDb).toBeGreaterThanOrEqual(-30);
    expect(cfg.musicDuckDepthDb).toBeGreaterThanOrEqual(4);
    expect(cfg.musicDuckDepthDb).toBeLessThanOrEqual(20);
    expect(cfg.sfxLevelDb).toBeLessThanOrEqual(0);
    expect(cfg.sfxLevelDb).toBeGreaterThanOrEqual(-40);
    expect(cfg.sfxDuckDepthDb).toBeGreaterThanOrEqual(0);
    expect(cfg.sfxDuckDepthDb).toBeLessThanOrEqual(12);
    expect(cfg.sfxMinGapMs).toBeGreaterThanOrEqual(500);
    expect(cfg.sfxMinGapMs).toBeLessThanOrEqual(5000);
    expect(cfg.roomToneLevelDb).toBeLessThanOrEqual(-12);
    expect(cfg.targetLufs).toBe(-14);
    expect(cfg.truePeakDb).toBeLessThanOrEqual(-1);
  });

  it("rejects a non-numeric level", () => {
    const cfg = loadAudioConfig();
    expect(() => parseAudioConfig({ ...cfg, musicLevelDb: "loud" })).toThrow(/musicLevelDb/);
  });
});
