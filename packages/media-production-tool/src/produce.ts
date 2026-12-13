import { mkdtemp, mkdir, rename } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type {
  MediaProductionRequest,
  MediaProductionResult,
  QCReport,
  RendererId,
  RenderReport,
} from "@content-workflow/domain-schemas";
import { canvasForMode, REMOTION_CONTRACT_VERSION } from "@content-workflow/composition-templates";
import { PathSafetyError, writeFileAtomic, writeJsonAtomic } from "@content-workflow/local-storage";
import { loadProject, markFailed, recordArtifact, reviseArtifact, transitionTo, WorkflowError } from "@content-workflow/workflow-engine";
import { captionsToAss } from "./ass.js";
import { burnCaptions, extractCover, wipeDir } from "./compose.js";
import { inspectAssets } from "./inspect.js";
import { mixAndEncode } from "./mix.js";
import { writeDeliverySidecars } from "./pack.js";
import { runTechnicalQc } from "./qc.js";
import { runProcess, sha256File, toolVersion } from "./runner.js";
import { sampleVisionQc, writeCompliancePackage } from "@content-workflow/delivery";
import { loadCaptions, loadManifestFile, validateProductionManifest } from "./validate-manifest.js";
import { selectRenderer, type RemotionRendererOptions } from "./renderers/index.js";

export type ProduceConfig = {
  ffmpegPath: string;
  ffprobePath: string;
  minFreeBytes?: number;
  /** Defaults to ffmpeg. The model-facing tool never supplies this. */
  renderer?: RendererId;
  remotion?: RemotionRendererOptions;
  onProgress?: (progress: { value: number; message?: string; frame?: number; totalFrames?: number }) => void;
  signal?: AbortSignal;
};

function checkAbort(signal?: AbortSignal): void {
  // Cancellation is observed at stage boundaries; the Remotion renderer also kills its container.
  signal?.throwIfAborted();
}

const STAGES = [
  "validate-manifest",
  "inspect-assets",
  "compose-visual",
  "mix-audio",
  "captions",
  "encode",
  "probe",
  "qc",
  "package",
] as const;

export async function produceShortVideo(
  request: MediaProductionRequest,
  cfg: ProduceConfig,
): Promise<MediaProductionResult> {
  const warnings: string[] = [];
  const errors: string[] = [];
  const stages: string[] = ["validate-manifest"];
  const rendererId: RendererId = request.renderer ?? cfg.renderer ?? "ffmpeg";
  const reportRel =
    request.mode === "validate-only" ? "output/validate-report.json" : request.mode === "preview" ? "previews/render-report.json" : "output/qc-report.json";
  try {
    const manifest = await loadManifestFile(request.projectRoot, request.manifestPath);
    const vErrors = await validateProductionManifest({
      projectRoot: request.projectRoot,
      manifest,
      minFreeBytes: cfg.minFreeBytes ?? 200 * 1024 * 1024,
      mode: request.mode,
    });
    errors.push(...vErrors);
    const inspect = await inspectAssets(cfg.ffprobePath, request.projectRoot, manifest);
    stages.push("inspect-assets");
    errors.push(...inspect.errors);

    if (request.mode === "validate-only" || errors.length) {
      const ffmpegVersion = await toolVersion(cfg.ffmpegPath).catch(() => "unknown");
      const ffprobeVersion = await toolVersion(cfg.ffprobePath).catch(() => "unknown");
      const report: RenderReport = {
        schemaVersion: "1.0",
        mode: request.mode,
        compositor: rendererId === "remotion-docker" ? "remotion-docker" : "ffmpeg-filtergraph",
        remotionContractVersion: REMOTION_CONTRACT_VERSION,
        ffmpegVersion,
        ffprobeVersion,
        width: manifest.output.width,
        height: manifest.output.height,
        fps: manifest.output.fps,
        durationMs: manifest.output.durationMs,
        stages: [...stages],
        warnings,
        renderer: {
          id: rendererId,
          version: rendererId === "ffmpeg" ? "ffmpeg-filtergraph" : REMOTION_CONTRACT_VERSION,
        },
      };
      await mkdir(path.join(request.projectRoot, "output"), { recursive: true });
      await writeJsonAtomic(path.join(request.projectRoot, reportRel), { ...report, errors });
      return {
        status: errors.length ? "failed" : "succeeded",
        reportPath: reportRel,
        warnings,
        errors,
        durationMs: manifest.output.durationMs,
      };
    }

    const record = await loadProject(request.projectRoot);
    if (request.mode === "preview") {
      if (record.state !== "PRODUCTION_MANIFEST_READY" && record.state !== "PREVIEW_RENDERED") {
        throw new WorkflowError(`Cannot preview from state ${record.state}`);
      }
    }
    if (request.mode === "final") {
      if (record.state !== "PREVIEW_APPROVED") {
        throw new WorkflowError("Gate 3: approve the preview before final render");
      }
    }

    const size = canvasForMode(request.mode === "preview" ? "preview" : "final");
    const workDir = await mkdtemp(path.join(os.tmpdir(), "cw-render-"));
    try {
      const renderer = selectRenderer({ renderer: rendererId, ffmpegPath: cfg.ffmpegPath, remotion: cfg.remotion });
      const visualResult = await renderer.render({
        projectRoot: request.projectRoot,
        manifest,
        mode: request.mode,
        size,
        workDir,
        onProgress: cfg.onProgress,
        signal: cfg.signal,
      });
      warnings.push(...visualResult.meta.warnings);
      stages.push("compose-visual");
      checkAbort(cfg.signal);
      const captions = await loadCaptions(request.projectRoot, manifest.captions.source);
      const assPath = path.join(workDir, "captions.ass");
      await writeFileAtomic(assPath, captionsToAss(captions, size, manifest.captions.style));
      stages.push("captions");
      const captioned = path.join(workDir, "captioned.mp4");
      if (manifest.captions.burnIn) await burnCaptions(cfg.ffmpegPath, visualResult.videoPath, assPath, captioned);
      else await runProcess(cfg.ffmpegPath, ["-y", "-i", visualResult.videoPath, "-c", "copy", captioned], { timeoutMs: 30_000 });
      checkAbort(cfg.signal);

      stages.push("mix-audio", "encode");
      const tmpOut = path.join(workDir, "out.mp4");
      const mix = await mixAndEncode(cfg.ffmpegPath, request.projectRoot, manifest, captioned, tmpOut, workDir);
      warnings.push(...mix.warnings);
      checkAbort(cfg.signal);

      const outRel = request.mode === "preview" ? "previews/preview.mp4" : "output/final.mp4";
      const outAbs = path.join(request.projectRoot, outRel);
      await mkdir(path.dirname(outAbs), { recursive: true });
      await rename(tmpOut, outAbs);
      const checksum = await sha256File(outAbs);

      stages.push("probe", "qc");
      const qc: QCReport = await runTechnicalQc({
        ffmpegPath: cfg.ffmpegPath,
        ffprobePath: cfg.ffprobePath,
        mediaPath: outAbs,
        expected: { ...size, durationMs: manifest.output.durationMs },
      });
      checkAbort(cfg.signal);
      qc.integratedLufs = mix.integratedLufs;
      qc.truePeakDb = mix.truePeakDb;
      if (mix.truePeakDb !== undefined && mix.truePeakDb > manifest.audio.truePeakCeilingDb + 0.5) {
        qc.findings.push({ code: "true-peak", severity: "error", message: "True peak exceeds ceiling" });
        qc.passed = false;
      }
      warnings.push(...qc.findings.filter((f) => f.severity === "warning").map((f) => f.message));
      if (!qc.passed) {
        errors.push(...qc.findings.filter((f) => f.severity === "error").map((f) => f.message));
      }

      const coverRel = request.mode === "preview" ? "previews/cover.png" : "output/cover.png";
      await extractCover(cfg.ffmpegPath, outAbs, path.join(request.projectRoot, coverRel));
      stages.push("package");

      const ffmpegVersion = await toolVersion(cfg.ffmpegPath);
      const ffprobeVersion = await toolVersion(cfg.ffprobePath);
      const report: RenderReport = {
        schemaVersion: "1.0",
        mode: request.mode,
        compositor: rendererId === "remotion-docker" ? "remotion-docker" : "ffmpeg-filtergraph",
        remotionContractVersion: REMOTION_CONTRACT_VERSION,
        ffmpegVersion,
        ffprobeVersion,
        width: size.width,
        height: size.height,
        fps: size.fps,
        durationMs: manifest.output.durationMs,
        stages: [...STAGES],
        outputPath: outRel,
        checksum,
        warnings,
        renderer: {
          id: visualResult.meta.id,
          version: visualResult.meta.version,
          image: visualResult.meta.image,
          imageDigest: visualResult.meta.imageDigest,
          renderMs: visualResult.meta.renderMs,
          chromiumVersion: visualResult.meta.chromiumVersion,
        },
      };

      let subtitlePath: string | undefined;
      if (request.mode === "final") {
        const pack = await writeDeliverySidecars({ projectRoot: request.projectRoot, manifest, captions, report });
        subtitlePath = pack.srtRel;
        await writeJsonAtomic(path.join(request.projectRoot, "output", "manifest.json"), manifest);
        await writeJsonAtomic(path.join(request.projectRoot, "output", "qc-report.json"), qc);
        await writeJsonAtomic(path.join(request.projectRoot, "output", "render-report.json"), report);
        await writeCompliancePackage(request.projectRoot, { ffmpegVersion, ffprobeVersion });
        const vision = await sampleVisionQc({
          projectRoot: request.projectRoot,
          enabled: process.env.CONTENT_WORKFLOW_VISION_QC === "1",
          budgetUsd: 1,
          frameCount: 3,
        });
        if (vision.sampled) warnings.push(`vision-qc-sampled:${vision.sampled}`);
        const qcJson = `${JSON.stringify(qc, null, 2)}\n`;
        await recordArtifact(request.projectRoot, "final", outRel, 1, `${checksum}\n`);
        await recordArtifact(request.projectRoot, "qc", "output/qc-report.json", 1, qcJson);
        const after = await loadProject(request.projectRoot);
        if (qc.passed) {
          if (after.state === "PREVIEW_APPROVED") await transitionTo(request.projectRoot, "FINAL_RENDERED");
          const rendered = await loadProject(request.projectRoot);
          if (rendered.state === "FINAL_RENDERED") await transitionTo(request.projectRoot, "QC_PASSED");
        } else {
          await reviseArtifact(request.projectRoot, "final", errors.join("; ") || "QC failed");
        }
      } else {
        await writeJsonAtomic(path.join(request.projectRoot, "previews", "render-report.json"), report);
        await writeJsonAtomic(path.join(request.projectRoot, "previews", "qc-report.json"), qc);
        await recordArtifact(request.projectRoot, "preview", outRel, 1, `${checksum}\n`);
        if (!qc.passed) {
          await reviseArtifact(request.projectRoot, "preview", errors.join("; ") || "Preview QC failed");
        } else {
          const after = await loadProject(request.projectRoot);
          if (after.state === "PRODUCTION_MANIFEST_READY") await transitionTo(request.projectRoot, "PREVIEW_RENDERED");
        }
      }

      return {
        status: qc.passed ? "succeeded" : "failed",
        outputPath: outRel,
        subtitlePath,
        coverPath: coverRel,
        reportPath: request.mode === "final" ? "output/qc-report.json" : "previews/render-report.json",
        durationMs: qc.durationMs,
        integratedLufs: mix.integratedLufs,
        truePeakDb: mix.truePeakDb,
        checksum,
        warnings,
        errors,
      };
    } finally {
      await wipeDir(workDir).catch(() => undefined);
    }
  } catch (err) {
    const message =
      err instanceof PathSafetyError || err instanceof WorkflowError || err instanceof Error ? err.message : String(err);
    errors.push(message);
    await writeJsonAtomic(path.join(request.projectRoot, "output", "last-render-error.json"), { errors }).catch(() => undefined);
    if (/silence|QC failed|true peak/i.test(message) && request.mode !== "validate-only") {
      await reviseArtifact(request.projectRoot, request.mode === "final" ? "final" : "preview", message).catch(() => undefined);
    }
    return {
      status: "failed",
      reportPath: "output/last-render-error.json",
      warnings,
      errors,
    };
  }
}

export { loadManifestFile, validateProductionManifest };
