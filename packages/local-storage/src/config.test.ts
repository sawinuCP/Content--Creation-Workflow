import { afterEach, describe, expect, it } from "vitest";
import { loadAppConfig, resolveRendererId } from "./config.js";

const ENV_KEYS = ["CONTENT_WORKFLOW_RENDERER", "CONTENT_WORKFLOW_REMOTION"] as const;

afterEach(() => {
  for (const key of ENV_KEYS) delete process.env[key];
});

describe("renderer config", () => {
  it("maps renderer aliases", () => {
    expect(resolveRendererId("ffmpeg")).toBe("ffmpeg");
    expect(resolveRendererId("remotion")).toBe("remotion-docker");
    expect(resolveRendererId("remotion-docker")).toBe("remotion-docker");
    expect(resolveRendererId("nope")).toBeUndefined();
  });

  it("defaults to FFmpeg", async () => {
    const cfg = await loadAppConfig();
    expect(cfg.renderer.default).toBe("ffmpeg");
  });

  it("enables Remotion with CONTENT_WORKFLOW_REMOTION=1", async () => {
    process.env.CONTENT_WORKFLOW_REMOTION = "1";
    expect((await loadAppConfig()).renderer.default).toBe("remotion-docker");
  });

  it("forces FFmpeg rollback with CONTENT_WORKFLOW_REMOTION=0", async () => {
    process.env.CONTENT_WORKFLOW_REMOTION = "0";
    expect((await loadAppConfig()).renderer.default).toBe("ffmpeg");
  });

  it("lets CONTENT_WORKFLOW_RENDERER win over the flag", async () => {
    process.env.CONTENT_WORKFLOW_REMOTION = "0";
    process.env.CONTENT_WORKFLOW_RENDERER = "remotion";
    expect((await loadAppConfig()).renderer.default).toBe("remotion-docker");
  });
});
