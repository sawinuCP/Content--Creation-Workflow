import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { CONTRACT_VERSION, type RenderJobContract } from "./contract.js";
import { prepareAssets } from "./prepare-assets.js";

const here = path.dirname(fileURLToPath(import.meta.url));

function emit(event: Record<string, unknown>): void {
  process.stdout.write(`${JSON.stringify(event)}\n`);
}

function fail(code: string, message: string): never {
  emit({ type: "error", code, message });
  process.exit(1);
}

async function renderEpisode(job: RenderJobContract): Promise<void> {
  const inputProps = { spec: job.episodeSpec };
  emit({ type: "progress", progress: 0, message: "bundling", totalFrames: Math.round((job.durationMs / 1000) * job.fps) });
  const serveUrl = await bundle({
    entryPoint: path.join(here, "EpisodeRoot.js"),
    publicDir: path.join(path.dirname(job.outputPath), "public"),
    onProgress: (progress: number) => {
      emit({ type: "progress", progress: Math.min(0.15, progress * 0.15), message: "bundling" });
    },
  });
  const composition = await selectComposition({ serveUrl, id: "Episode", inputProps });
  const totalFrames = composition.durationInFrames;
  emit({ type: "progress", progress: 0.15, message: "rendering", totalFrames });
  const concurrency = Number.parseInt(process.env.REMOTION_CONCURRENCY ?? "", 10);
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    pixelFormat: "yuv420p",
    outputLocation: job.outputPath,
    inputProps,
    ...(Number.isFinite(concurrency) && concurrency > 0 ? { concurrency } : {}),
    onProgress: ({ progress, renderedFrames }) => {
      emit({
        type: "progress",
        progress: 0.15 + Math.max(0, Math.min(1, progress)) * 0.85,
        frame: renderedFrames,
        totalFrames,
        message: "rendering",
      });
    },
  });
  emit({ type: "done", outputPath: job.outputPath, totalFrames });
}

async function main(): Promise<void> {
  const jobPath = process.argv[2];
  if (!jobPath) fail("JOB_MISSING", "Usage: node dist/render.js <job.json>");
  let job: RenderJobContract;
  try {
    job = JSON.parse(await readFile(jobPath, "utf8")) as RenderJobContract;
  } catch (err) {
    fail("JOB_INVALID", `Could not read job JSON: ${String(err)}`);
  }
  if (job.contractVersion !== CONTRACT_VERSION) {
    fail("CONTRACT_VERSION_MISMATCH", `Expected ${CONTRACT_VERSION}, got ${job.contractVersion}`);
  }
  const isEpisode = job.episodeSpec !== undefined && job.episodeSpec !== null;
  if (!isEpisode && !job.scenes.length) fail("SCENES_EMPTY", "Job has no scenes");

  if (isEpisode) {
    await renderEpisode(job);
    return;
  }

  const renderRoot = path.dirname(job.outputPath);
  const publicDir = path.join(renderRoot, "public");
  await mkdir(publicDir, { recursive: true });
  const prepared = await prepareAssets(job, { projectRoot: job.projectRoot, publicDir });
  const inputProps = {
    scenes: prepared.scenes,
    fps: job.fps,
    durationMs: job.durationMs,
    width: job.width,
    height: job.height,
  };

  emit({ type: "progress", progress: 0, message: "bundling", totalFrames: Math.round((job.durationMs / 1000) * job.fps) });
  const serveUrl = await bundle({
    entryPoint: path.join(here, "Root.js"),
    publicDir,
    onProgress: (progress: number) => {
      emit({ type: "progress", progress: Math.min(0.15, progress * 0.15), message: "bundling" });
    },
  });
  const composition = await selectComposition({
    serveUrl,
    id: "Short",
    inputProps,
  });
  const totalFrames = composition.durationInFrames;
  emit({ type: "progress", progress: 0.15, message: "rendering", totalFrames });

  const concurrency = Number.parseInt(process.env.REMOTION_CONCURRENCY ?? "", 10);
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    pixelFormat: "yuv420p",
    outputLocation: job.outputPath,
    inputProps,
    ...(Number.isFinite(concurrency) && concurrency > 0 ? { concurrency } : {}),
    onProgress: ({ progress, renderedFrames }) => {
      emit({
        type: "progress",
        progress: 0.15 + Math.max(0, Math.min(1, progress)) * 0.85,
        frame: renderedFrames,
        totalFrames,
        message: "rendering",
      });
    },
  });

  emit({ type: "done", outputPath: job.outputPath, totalFrames });
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: string })?.code ?? "RENDER_FAILED";
  fail(code, message);
});
