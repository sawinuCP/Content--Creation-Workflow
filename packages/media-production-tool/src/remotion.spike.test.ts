import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { writeInitialProject, writeJsonAtomic } from "@content-workflow/local-storage";
import { approveArtifact, loadProject } from "@content-workflow/workflow-engine";
import type { ProductionManifest, RenderReport } from "@content-workflow/domain-schemas";
import { produceShortVideo } from "./produce.js";
import { runProcess } from "./runner.js";

const ffmpeg = process.env.FFMPEG_PATH ?? "ffmpeg";
const ffprobe = process.env.FFPROBE_PATH ?? "ffprobe";
const image = process.env.REMOTION_IMAGE ?? "content-workflow/remotion-renderer:4.0.548";
const runSpike = process.env.RUN_REMOTION_SPIKE === "1";

/**
 * Opt-in 10s end-to-end spike: Remotion Docker renders the visual layer, then host FFmpeg burns
 * captions, mixes audio, encodes, and runs QC. Not part of the normal suite.
 *
 *   RUN_REMOTION_SPIKE=1 npx vitest run packages/media-production-tool/src/remotion.spike.test.ts
 */
describe.skipIf(!runSpike)("Remotion Docker 10s spike", () => {
  it("renders a 10s preview and final with host captions/audio/QC", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "cw-remotion-spike-"));
    const created = await writeInitialProject({ root, projectId: "remotion10", title: "Remotion spike", factual: false });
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
      "sine=frequency=440:sample_rate=24000:duration=10",
      path.join(pr, "narration", "narration.wav"),
    ]);
    await runProcess(ffmpeg, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=0x2244aa:s=320x320:d=1",
      "-frames:v",
      "1",
      path.join(pr, "assets", "source", "plate.png"),
    ]);
    const captions = {
      schemaVersion: "1.0",
      alignmentEngine: "silence-aware",
      alignmentVersion: "silence-aware-v1",
      durationMs: 10000,
      words: [
        { text: "Remotion", startMs: 0, endMs: 4000 },
        { text: "spike", startMs: 4000, endMs: 10000 },
      ],
      pages: [
        { startMs: 0, endMs: 4000, lines: ["Remotion"] },
        { startMs: 4000, endMs: 10000, lines: ["spike"] },
      ],
    };
    await writeFile(path.join(pr, "captions", "captions.json"), `${JSON.stringify(captions, null, 2)}\n`);
    const manifest: ProductionManifest = {
      schemaVersion: "1.1",
      projectId: "remotion10",
      output: {
        width: 1080,
        height: 1920,
        fps: 30,
        durationMs: 10000,
        videoCodec: "h264",
        audioCodec: "aac",
        path: "output/final.mp4",
      },
      audio: {
        narration: "narration/narration.wav",
        duckUnderNarration: false,
        targetIntegratedLufs: -14,
        truePeakCeilingDb: -1,
      },
      captions: { source: "captions/captions.json", burnIn: true, exportSrt: true, style: "bold-centered-safe" },
      scenes: [
        {
          id: "scene-01",
          startMs: 0,
          endMs: 5000,
          asset: "assets/source/plate.png",
          fit: "cover",
          motion: "slow-push-in",
          overlayText: "Remotion",
          transitionOut: "dissolve",
        },
        {
          id: "scene-02",
          startMs: 5000,
          endMs: 10000,
          asset: "assets/source/plate.png",
          fit: "contain",
          motion: "static",
          overlayText: "spike",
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

    const preview = await produceShortVideo(
      {
        projectRoot: pr,
        manifestPath: "manifests/production.json",
        mode: "preview",
        renderer: "remotion-docker",
      },
      {
        ffmpegPath: ffmpeg,
        ffprobePath: ffprobe,
        minFreeBytes: 1024,
        renderer: "remotion-docker",
        remotion: { image },
      },
    );
    expect(preview.status, preview.errors.join("; ")).toBe("succeeded");
    const previewReport = JSON.parse(
      await readFile(path.join(pr, "previews", "render-report.json"), "utf8"),
    ) as RenderReport;
    expect(previewReport.renderer?.id).toBe("remotion-docker");
    expect(previewReport.compositor).toBe("remotion-docker");
    console.log(
      `remotion preview: ${previewReport.renderer?.renderMs}ms · ${previewReport.renderer?.image} · ${preview.durationMs}ms output`,
    );

    const { stdout } = await runProcess(ffprobe, [
      "-v",
      "error",
      "-show_entries",
      "format=duration:stream=width,height,codec_type",
      "-of",
      "json",
      path.join(pr, "previews", "preview.mp4"),
    ]);
    const probe = JSON.parse(stdout) as {
      format: { duration: string };
      streams: Array<{ codec_type: string; width?: number; height?: number }>;
    };
    const v = probe.streams.find((s) => s.codec_type === "video")!;
    expect(v.width).toBe(540);
    expect(v.height).toBe(960);
    expect(probe.streams.some((s) => s.codec_type === "audio")).toBe(true);
    expect(Math.abs(Number(probe.format.duration) * 1000 - 10000)).toBeLessThan(400);

    await approveArtifact(pr, "preview");
    const final = await produceShortVideo(
      {
        projectRoot: pr,
        manifestPath: "manifests/production.json",
        mode: "final",
        renderer: "remotion-docker",
      },
      {
        ffmpegPath: ffmpeg,
        ffprobePath: ffprobe,
        minFreeBytes: 1024,
        renderer: "remotion-docker",
        remotion: { image },
      },
    );
    expect(final.status, final.errors.join("; ")).toBe("succeeded");
    const finalReport = JSON.parse(
      await readFile(path.join(pr, "output", "render-report.json"), "utf8"),
    ) as RenderReport;
    console.log(`remotion final: ${finalReport.renderer?.renderMs}ms · 1080x1920`);
    const { stdout: fprobe } = await runProcess(ffprobe, [
      "-v",
      "error",
      "-show_entries",
      "format=duration:stream=width,height,codec_type",
      "-of",
      "json",
      path.join(pr, "output", "final.mp4"),
    ]);
    const fp = JSON.parse(fprobe) as {
      format: { duration: string };
      streams: Array<{ codec_type: string; width?: number; height?: number }>;
    };
    const fv = fp.streams.find((s) => s.codec_type === "video")!;
    expect(fv.width).toBe(1080);
    expect(fv.height).toBe(1920);
    expect(fp.streams.some((s) => s.codec_type === "audio")).toBe(true);
    expect(Math.abs(Number(fp.format.duration) * 1000 - 10000)).toBeLessThan(400);
  }, 900_000);
});
