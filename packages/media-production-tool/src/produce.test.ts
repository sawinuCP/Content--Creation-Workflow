import { mkdir, writeFile } from "node:fs/promises";
import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { writeInitialProject, writeJsonAtomic } from "@content-workflow/local-storage";
import { approveArtifact, loadProject } from "@content-workflow/workflow-engine";
import type { ProductionManifest } from "@content-workflow/domain-schemas";
import { produceShortVideo } from "./produce.js";
import { extractFrame, extractFramePpm } from "./compose.js";
import { assertPlateColor, readPpmAverage } from "./golden.js";
import { runProcess } from "./runner.js";

const ffmpeg = process.env.FFMPEG_PATH ?? "ffmpeg";
const ffprobe = process.env.FFPROBE_PATH ?? "ffprobe";
const cfg = { ffmpegPath: ffmpeg, ffprobePath: ffprobe, minFreeBytes: 1024 };

async function readyProject(motion: string, transitionOut: string) {
  const root = await mkdtemp(path.join(os.tmpdir(), "cw-media-"));
  const created = await writeInitialProject({ root, projectId: "media", title: "Media", factual: false });
  const pr = created.projectRoot;
  await mkdir(path.join(pr, "assets", "source"), { recursive: true });
  await mkdir(path.join(pr, "captions"), { recursive: true });
  await mkdir(path.join(pr, "narration"), { recursive: true });
  await mkdir(path.join(pr, "manifests"), { recursive: true });
  await runProcess(ffmpeg, [
    "-y",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440:sample_rate=24000:duration=2",
    "-ar",
    "24000",
    path.join(pr, "narration", "narration.wav"),
  ]);
  await runProcess(ffmpeg, [
    "-y",
    "-f",
    "lavfi",
    "-i",
    "color=c=0xff3355:s=128x128:d=1",
    "-frames:v",
    "1",
    path.join(pr, "assets", "source", "plate.png"),
  ]);
  const captions = {
    schemaVersion: "1.0",
    alignmentEngine: "t",
    alignmentVersion: "1",
    durationMs: 2000,
    words: [
      { text: "Hello", startMs: 0, endMs: 800 },
      { text: "world", startMs: 800, endMs: 2000 },
    ],
    pages: [
      { startMs: 0, endMs: 800, lines: ["Hello"] },
      { startMs: 800, endMs: 2000, lines: ["world"] },
    ],
  };
  await writeFile(path.join(pr, "captions", "captions.json"), `${JSON.stringify(captions, null, 2)}\n`);
  const manifest: ProductionManifest = {
    schemaVersion: "1.1",
    projectId: "media",
    output: {
      width: 1080,
      height: 1920,
      fps: 30,
      durationMs: 2000,
      videoCodec: "h264",
      audioCodec: "aac",
      path: "output/final.mp4",
    },
    audio: {
      narration: "narration/narration.wav",
      duckUnderNarration: true,
      targetIntegratedLufs: -14,
      truePeakCeilingDb: -1,
    },
    captions: { source: "captions/captions.json", burnIn: true, exportSrt: true, style: "bold-centered-safe" },
    scenes: [
      {
        id: "scene-01",
        startMs: 0,
        endMs: 1000,
        asset: "assets/source/plate.png",
        fit: "cover",
        motion,
        overlayText: "Hello",
        transitionOut,
      },
      {
        id: "scene-02",
        startMs: 1000,
        endMs: 2000,
        asset: "assets/source/plate.png",
        fit: "contain",
        motion: "static",
        overlayText: "world",
        transitionOut: "cut",
      },
    ],
  };
  await writeJsonAtomic(path.join(pr, "manifests", "production.json"), manifest);
  const rec = await loadProject(pr);
  rec.state = "PRODUCTION_MANIFEST_READY";
  rec.currentArtifacts.manifest = { kind: "manifest", path: "manifests/production.json", sha256: "m", version: 1 };
  rec.currentArtifacts.captions = { kind: "captions", path: "captions/captions.json", sha256: "c", version: 1 };
  rec.currentArtifacts.narration = { kind: "narration", path: "narration/narration.json", sha256: "n", version: 1 };
  await writeJsonAtomic(path.join(pr, "project.json"), rec);
  return pr;
}

describe("produce_short_video", () => {
  it("validate-only lists manifest problems without rendering", async () => {
    const pr = await readyProject("static", "cut");
    await writeFile(path.join(pr, "assets", "source", "plate.png"), "not-an-image");
    const result = await produceShortVideo({ projectRoot: pr, manifestPath: "manifests/production.json", mode: "validate-only" }, cfg);
    expect(result.status).toBe("failed");
    expect(result.errors.join(" ")).toMatch(/Corrupt|Unreadable|unsupported/i);
    const rec = await loadProject(pr);
    expect(rec.state).toBe("PRODUCTION_MANIFEST_READY");
    expect(rec.currentArtifacts.preview).toBeUndefined();
  });

  it("rejects path traversal and does not preview before gate 3 for final", async () => {
    const pr = await readyProject("static", "cut");
    const abs = await produceShortVideo(
      { projectRoot: pr, manifestPath: "C:/Windows/system32/config", mode: "validate-only" },
      cfg,
    );
    expect(abs.status).toBe("failed");
    expect(abs.errors.join(" ")).toMatch(/Absolute|forbidden|relative/i);

    const trav = await produceShortVideo({ projectRoot: pr, manifestPath: "../secret.json", mode: "validate-only" }, cfg);
    expect(trav.status).toBe("failed");

    const tooSoon = await produceShortVideo({ projectRoot: pr, manifestPath: "manifests/production.json", mode: "final" }, cfg);
    expect(tooSoon.status).toBe("failed");
    expect(tooSoon.errors.join(" ")).toMatch(/Gate 3|preview/i);
  });

  it("blocks render when free disk is below the preflight", async () => {
    const pr = await readyProject("static", "cut");
    const result = await produceShortVideo(
      { projectRoot: pr, manifestPath: "manifests/production.json", mode: "validate-only" },
      { ...cfg, minFreeBytes: Number.MAX_SAFE_INTEGER },
    );
    expect(result.status).toBe("failed");
    expect(result.errors.join(" ")).toMatch(/disk/i);
  });

  it("renders preview 540x960 then final 1080x1920 after gate 3 for three visual styles", async () => {
    const styles: Array<[string, string]> = [
      ["slow-push-in", "cut"],
      ["snap-zoom", "cut"],
      ["static", "dissolve"],
    ];
    for (const [motion, transition] of styles) {
      const pr = await readyProject(motion, transition);
      const preview = await produceShortVideo({ projectRoot: pr, manifestPath: "manifests/production.json", mode: "preview" }, cfg);
      expect(preview.status, preview.errors.join("; ")).toBe("succeeded");
      expect(preview.outputPath).toBe("previews/preview.mp4");
      const rec = await loadProject(pr);
      expect(rec.state).toBe("PREVIEW_RENDERED");

      const { stdout } = await runProcess(ffprobe, [
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height",
        "-of",
        "json",
        path.join(pr, "previews", "preview.mp4"),
      ]);
      const probe = JSON.parse(stdout) as { streams: Array<{ width: number; height: number }> };
      expect(probe.streams[0].width).toBe(540);
      expect(probe.streams[0].height).toBe(960);

      await approveArtifact(pr, "preview");
      const final = await produceShortVideo({ projectRoot: pr, manifestPath: "manifests/production.json", mode: "final" }, cfg);
      expect(final.status, final.errors.join("; ")).toBe("succeeded");
      const done = await loadProject(pr);
      expect(done.state).toBe("QC_PASSED");
      const { stdout: fprobe } = await runProcess(ffprobe, [
        "-v",
        "error",
        "-show_entries",
        "stream=codec_name,width,height,codec_type:format=duration",
        "-of",
        "json",
        path.join(pr, "output", "final.mp4"),
      ]);
      const fp = JSON.parse(fprobe) as {
        format: { duration: string };
        streams: Array<{ codec_type: string; codec_name: string; width?: number; height?: number }>;
      };
      const v = fp.streams.find((s) => s.codec_type === "video")!;
      const a = fp.streams.find((s) => s.codec_type === "audio")!;
      expect(v.width).toBe(1080);
      expect(v.height).toBe(1920);
      expect(v.codec_name).toMatch(/h264|avc/);
      expect(a.codec_name).toBe("aac");
      expect(Math.abs(Number(fp.format.duration) * 1000 - 2000)).toBeLessThan(250);

      await extractFrame(ffmpeg, path.join(pr, "output", "final.mp4"), 0.1, path.join(pr, "output", "hook.png"));
      await extractFrame(ffmpeg, path.join(pr, "output", "final.mp4"), 1.0, path.join(pr, "output", "mid.png"));
      await extractFrame(ffmpeg, path.join(pr, "output", "final.mp4"), 1.8, path.join(pr, "output", "end.png"));
      await extractFramePpm(ffmpeg, path.join(pr, "output", "final.mp4"), 0.2, path.join(pr, "output", "hook.ppm"));
      const rgb = await readPpmAverage(path.join(pr, "output", "hook.ppm"));
      assertPlateColor(rgb, "red", 4);
    }
  }, 180_000);

  it("fails QC on silent narration and records NEEDS_REVISION", async () => {
    const pr = await readyProject("static", "cut");
    await runProcess(ffmpeg, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "anullsrc=r=24000:cl=mono:d=2",
      path.join(pr, "narration", "narration.wav"),
    ]);
    const preview = await produceShortVideo({ projectRoot: pr, manifestPath: "manifests/production.json", mode: "preview" }, cfg);
    expect(preview.status).toBe("failed");
    expect(preview.errors.join(" ")).toMatch(/silence/i);
    const rec = await loadProject(pr);
    expect(rec.state).toBe("NEEDS_REVISION");
    expect(rec.revisionTarget).toBe("preview");
  }, 90_000);
});
