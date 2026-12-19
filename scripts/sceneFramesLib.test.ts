import { describe, expect, it } from "vitest";
import { frameFileName, sceneFrameNumbers, sceneFramesReport } from "./sceneFramesLib.js";

describe("scene frame review", () => {
  it("picks three increasing frames inside the scene and clamps to the last frame", () => {
    const frames = sceneFrameNumbers({ startFrame: 100, endFrame: 200 }, 1000);
    expect(frames).toEqual([112, 150, 188]);
    expect(sceneFrameNumbers({ startFrame: 100, endFrame: 200 }, 120)[2]).toBe(120);
  });
  it("names files safely and in scene order", () => {
    expect(frameFileName(0, "s1-a b", "mid")).toBe("01-s1-a_b-mid.png");
  });
  it("lists spoken words, plan and the five checks for each scene", () => {
    const spec = {
      episodeId: "x", durationSec: 10, durationFrames: 300, width: 1080, height: 1920, fps: 30, theme: { id: "paper-office" },
      scenes: [{ id: "s1", layout: "hero", setting: "void", transition: "cut", startSec: 0, endSec: 5, startFrame: 0, endFrame: 150, words: [{ word: "Hello" }, { word: "world" }], components: [{ type: "QuestionCard", slot: "hero" }], shotPurpose: "pose the question" }],
    } as never;
    const md = sceneFramesReport(spec, "out/x.mp4");
    expect(md).toContain('Spoken: "Hello world"');
    expect(md).toContain("QuestionCard@hero");
    expect(md).toContain("01-s1-start.png");
    expect(md).toContain("No large empty area");
  });
});
