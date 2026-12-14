import { describe, expect, it } from "vitest";
import { audioIsAudible, parseVolumeDetect } from "./audioProbe.js";

describe("audio probe", () => {
  it("parses volumedetect output", () => {
    const out = "[Parsed_volumedetect_0 @ 0x1] mean_volume: -17.1 dB\n[Parsed_volumedetect_0 @ 0x1] max_volume: -1.4 dB";
    expect(parseVolumeDetect(out)).toEqual({ meanDb: -17.1, maxDb: -1.4 });
    expect(parseVolumeDetect("nothing")).toBeNull();
  });
  it("rejects silence and near-silence, accepts a normal mix", () => {
    expect(audioIsAudible({ meanDb: -91, maxDb: -91 })).toBe(false);
    expect(audioIsAudible({ meanDb: -45, maxDb: -20 })).toBe(false);
    expect(audioIsAudible(null)).toBe(false);
    expect(audioIsAudible({ meanDb: -17.1, maxDb: -1.4 })).toBe(true);
  });
});
