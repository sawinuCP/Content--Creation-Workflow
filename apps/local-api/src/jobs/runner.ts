import type { MediaProductionMode, RendererId, RenderJob } from "@content-workflow/domain-schemas";
import { produceShortVideo, type ProduceConfig } from "@content-workflow/media-production-tool";
import { activeJob, appendJobLog, loadJob, newJobId, saveJob, updateJob } from "./store.js";

const controllers = new Map<string, AbortController>();

export type StartRenderJobOptions = {
  projectRoot: string;
  projectId: string;
  manifestPath: string;
  mode: MediaProductionMode;
  renderer: RendererId;
  config: ProduceConfig;
};

function now(): string {
  return new Date().toISOString();
}

/**
 * Create a queued job and start it in the background. Returns immediately so the HTTP layer
 * can respond 202 and the UI can poll.
 */
export async function startRenderJob(opts: StartRenderJobOptions): Promise<RenderJob> {
  const existing = await activeJob(opts.projectRoot);
  if (existing) {
    throw new Error(`A render job is already active (${existing.jobId}); wait or cancel it first`);
  }
  const jobId = newJobId();
  const job: RenderJob = {
    schemaVersion: "1.0",
    jobId,
    projectId: opts.projectId,
    mode: opts.mode,
    renderer: opts.renderer,
    status: "queued",
    progress: 0,
    createdAt: now(),
    logPath: `render-jobs/${jobId}.log`,
  };
  await saveJob(opts.projectRoot, job);
  void executeRenderJob(opts, jobId).catch(() => undefined);
  return job;
}

/** Run a job to completion. Exposed for tests and CLI --wait. */
export async function runRenderJob(opts: StartRenderJobOptions): Promise<RenderJob> {
  const existing = await activeJob(opts.projectRoot);
  if (existing) {
    throw new Error(`A render job is already active (${existing.jobId}); wait or cancel it first`);
  }
  const jobId = newJobId();
  const job: RenderJob = {
    schemaVersion: "1.0",
    jobId,
    projectId: opts.projectId,
    mode: opts.mode,
    renderer: opts.renderer,
    status: "queued",
    progress: 0,
    createdAt: now(),
    logPath: `render-jobs/${jobId}.log`,
  };
  await saveJob(opts.projectRoot, job);
  return executeRenderJob(opts, jobId);
}

/** Run a job to completion. Exposed for tests and CLI --wait. */
export async function executeRenderJob(opts: StartRenderJobOptions, jobId: string): Promise<RenderJob> {
  const current = await loadJob(opts.projectRoot, jobId);
  if (current.status === "cancelled") return current;
  const controller = new AbortController();
  controllers.set(jobId, controller);
  await updateJob(opts.projectRoot, jobId, { status: "running", startedAt: now(), progress: 0.01 });
  await appendJobLog(opts.projectRoot, jobId, `start mode=${opts.mode} renderer=${opts.renderer}`).catch(() => undefined);

  // Coalesce progress writes: at most one in flight, latest value wins.
  type ProgressEvent = { value: number; message?: string; frame?: number; totalFrames?: number };
  let queuedProgress: ProgressEvent | null = null;
  let progressInFlight: Promise<void> | null = null;
  const writeProgress = (progress: ProgressEvent): Promise<void> =>
    updateJob(opts.projectRoot, jobId, {
      progress: Math.max(0, Math.min(1, progress.value)),
      message: progress.message,
      frame: progress.frame,
      totalFrames: progress.totalFrames,
    }).then(
      () => undefined,
      () => undefined,
    );
  const pumpProgress = (): void => {
    if (progressInFlight || !queuedProgress) return;
    const next = queuedProgress;
    queuedProgress = null;
    progressInFlight = writeProgress(next).finally(() => {
      progressInFlight = null;
      pumpProgress();
    });
  };
  const drainProgress = async (): Promise<void> => {
    while (progressInFlight) await progressInFlight;
  };

  try {
    const result = await produceShortVideo(
      {
        projectRoot: opts.projectRoot,
        manifestPath: opts.manifestPath,
        mode: opts.mode,
        renderer: opts.renderer,
      },
      {
        ...opts.config,
        renderer: opts.renderer,
        signal: controller.signal,
        onProgress: (progress) => {
          queuedProgress = progress;
          pumpProgress();
        },
      },
    );
    await drainProgress();
    const after = await loadJob(opts.projectRoot, jobId);
    if (after.status === "cancelled") return after;
    const succeeded = result.status === "succeeded";
    const final = await updateJob(opts.projectRoot, jobId, {
      status: succeeded ? "succeeded" : "failed",
      progress: succeeded ? 1 : after.progress,
      result,
      error: succeeded ? undefined : result.errors.join("; ") || "Render failed",
      finishedAt: now(),
      message: succeeded ? "done" : "failed",
    });
    await appendJobLog(opts.projectRoot, jobId, `finish status=${final.status}`).catch(() => undefined);
    return final;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const after = await loadJob(opts.projectRoot, jobId);
    if (after.status === "cancelled") return after;
    const failed = await updateJob(opts.projectRoot, jobId, {
      status: "failed",
      error: message,
      finishedAt: now(),
      message: "failed",
    });
    await appendJobLog(opts.projectRoot, jobId, `error ${message}`).catch(() => undefined);
    return failed;
  } finally {
    controllers.delete(jobId);
  }
}

export async function cancelRenderJob(projectRoot: string, jobId: string): Promise<RenderJob> {
  const job = await loadJob(projectRoot, jobId);
  if (job.status !== "queued" && job.status !== "running") return job;
  controllers.get(jobId)?.abort();
  const cancelled = await updateJob(projectRoot, jobId, {
    status: "cancelled",
    finishedAt: now(),
    message: "cancelled",
  });
  await appendJobLog(projectRoot, jobId, "cancelled").catch(() => undefined);
  return cancelled;
}
