import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** Numeric mix settings read from `config/audio.json`. */
export interface AudioConfig {
  voiceLevelDb: number;
  musicLevelDb: number;
  musicDuckDepthDb: number;
  sfxLevelDb: number;
  sfxDuckDepthDb: number;
  sfxMinGapMs: number;
  roomToneLevelDb: number;
  targetLufs: number;
  truePeakDb: number;
}

/** The exact set of numeric keys the mixer depends on. */
export const AUDIO_CONFIG_KEYS = [
  "voiceLevelDb",
  "musicLevelDb",
  "musicDuckDepthDb",
  "sfxLevelDb",
  "sfxDuckDepthDb",
  "sfxMinGapMs",
  "roomToneLevelDb",
  "targetLufs",
  "truePeakDb",
] as const;

/** `config/audio.json` at the repository root, resolved from this module. */
export const DEFAULT_AUDIO_CONFIG_PATH = fileURLToPath(
  new URL("../../../config/audio.json", import.meta.url),
);

export function parseAudioConfig(raw: unknown): AudioConfig {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error("audio config must be a JSON object");
  }
  const obj = raw as Record<string, unknown>;
  const out = {} as AudioConfig;
  for (const key of AUDIO_CONFIG_KEYS) {
    const value = obj[key];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new Error(`audio config: "${key}" must be a finite number`);
    }
    out[key] = value;
  }
  return out;
}

export function loadAudioConfig(configPath = DEFAULT_AUDIO_CONFIG_PATH): AudioConfig {
  return parseAudioConfig(JSON.parse(readFileSync(configPath, "utf8")));
}
