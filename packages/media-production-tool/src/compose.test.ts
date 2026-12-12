import { describe, expect, it } from "vitest";
import { loadV3Configs } from "@content-workflow/shorts-v3";
import { sceneVideoFilter } from "./compose.js";

const size = { width: 540, height: 960, fps: 30 };

describe("scene video filters", () => {
  it("uses zoompan for slow-push-in and duration-preserving fades for dissolve", async () => {
    const { theme } = await loadV3Configs();
    const zones = theme.safeZones;

    const push = sceneVideoFilter(
      { id: "s", startMs: 0, endMs: 1000, asset: "a.png", fit: "cover", motion: "slow-push-in", transitionOut: "cut" },
      size,
      1,
      false,
      false,
      undefined,
      zones,
    );
    expect(push).toMatch(/zoompan/);

    const dissolve = sceneVideoFilter(
      { id: "s", startMs: 0, endMs: 1000, asset: "a.png", fit: "cover", motion: "static", transitionOut: "dissolve" },
      size,
      1,
      true,
      true,
      undefined,
      zones,
    );
    expect(dissolve).toMatch(/fade=t=in/);
    expect(dissolve).toMatch(/fade=t=out/);
    expect(dissolve).not.toMatch(/xfade/);

    const overlay = sceneVideoFilter(
      {
        id: "s",
        startMs: 0,
        endMs: 1000,
        asset: "a.png",
        fit: "cover",
        motion: "static",
        overlayText: "The hook",
        transitionOut: "cut",
      },
      size,
      1,
      false,
      false,
      undefined,
      zones,
    );
    expect(overlay).toMatch(/drawtext/);
    expect(overlay).toMatch(/The hook/);
  });
});
