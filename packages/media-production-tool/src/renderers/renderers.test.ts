import { describe, expect, it } from "vitest";
import {
  createRemotionDockerRenderer,
  imageRefCandidates,
  remotionDockerRunArgs,
  remotionImageRef,
  selectRenderer,
} from "./index.js";

describe("renderer selection", () => {
  it("defaults to the FFmpeg renderer", () => {
    const renderer = selectRenderer({ ffmpegPath: "ffmpeg" });
    expect(renderer.id).toBe("ffmpeg");
  });

  it("selects the Remotion docker renderer when configured", () => {
    const renderer = selectRenderer({
      renderer: "remotion-docker",
      ffmpegPath: "ffmpeg",
      remotion: { image: "content-workflow/remotion-renderer:4.0.548" },
    });
    expect(renderer.id).toBe("remotion-docker");
  });

  it("rejects Remotion without an image", () => {
    expect(() => selectRenderer({ renderer: "remotion-docker", ffmpegPath: "ffmpeg" })).toThrow(/image/i);
  });

  it("pins the Remotion image by digest when configured", () => {
    expect(
      remotionImageRef({ image: "img:4.0.548", imageDigest: "sha256:abc" }),
    ).toBe("img:4.0.548@sha256:abc");
    expect(remotionImageRef({ image: "img@sha256:existing", imageDigest: "sha256:new" })).toBe(
      "img@sha256:existing",
    );
  });

  it("falls back to the tag when the digest pin is not a real manifest digest", () => {
    expect(imageRefCandidates({ image: "img:4.0.548", imageDigest: "sha256:abc" })).toEqual([
      "img:4.0.548@sha256:abc",
      "img:4.0.548",
    ]);
    expect(imageRefCandidates({ image: "img:4.0.548" })).toEqual(["img:4.0.548"]);
    expect(imageRefCandidates({ image: "img:4.0.548", imageDigest: "" })).toEqual(["img:4.0.548"]);
    expect(imageRefCandidates({ image: "img@sha256:existing", imageDigest: "sha256:new" })).toEqual([
      "img@sha256:existing",
    ]);
  });

  it("builds fixed docker args with resource limits and mounts", () => {
    const args = remotionDockerRunArgs(
      {
        image: "cw/remotion:4.0.548",
        cpus: "3",
        memory: "4g",
        shmSize: "1g",
        concurrency: 2,
        timeoutMs: 1000,
      },
      "C:/work/project",
      "C:/work/render",
      "C:/work/render/remotion-job.json",
    );
    expect(args.slice(0, 3)).toEqual(["run", "--rm", "--network"]);
    expect(args).toContain("none");
    expect(args).toContain("--cpus");
    expect(args).toContain("3");
    expect(args).toContain("--memory");
    expect(args).toContain("4g");
    expect(args).toContain("--shm-size");
    expect(args).toContain("1g");
    expect(args).toContain("--tmpfs");
    expect(args).toContain("C:/work/project:/work:ro");
    expect(args).toContain("C:/work/render:/render");
    expect(args).toContain("REMOTION_CONCURRENCY=2");
    expect(args).toContain("cw/remotion:4.0.548");
    expect(args.at(-1)).toBe("/render/remotion-job.json");
  });

  it("reports the Remotion renderer availability without throwing", async () => {
    const renderer = createRemotionDockerRenderer({ image: "definitely-missing-image:0" });
    const available = await renderer.isAvailable();
    expect(typeof available.ok).toBe("boolean");
    if (!available.ok) expect(available.code).toMatch(/DOCKER|IMAGE/);
  }, 20_000);
});
