import { mkdtemp, readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { RenderJob } from "@content-workflow/domain-schemas";
import { writeInitialProject } from "@content-workflow/local-storage";
import { recoverProjectJobs } from "./recover.js";
import { cancelRenderJob, executeRenderJob, startRenderJob } from "./runner.js";
import { activeJob, listJobs, loadJob, newJobId, saveJob, updateJob } from "./store.js";

async function project(): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), "cw-jobs-"));
  const created = await writeInitialProject({ root, projectId: "jobs", title: "Jobs", factual: false });
  return created.projectRoot;
}

function job(projectRoot: string, overrides: Partial<RenderJob> = {}): RenderJob {
  const id = newJobId();
  return {
    schemaVersion: "1.0",
    jobId: id,
    projectId: "jobs",
    mode: "validate-only",
    renderer: "ffmpeg",
    status: "running",
    progress: 0.2,
    createdAt: new Date().toISOString(),
    logPath: `render-jobs/${id}.log`,
    ...overrides,
  };
}

describe("render job store", () => {
  it("writes, lists, updates, and finds one active job", async () => {
    const root = await project();
    const first = job(root);
    await saveJob(root, first);
    expect((await loadJob(root, first.jobId)).status).toBe("running");
    expect((await listJobs(root)).map((j) => j.jobId)).toContain(first.jobId);
    expect((await activeJob(root))?.jobId).toBe(first.jobId);
    const updated = await updateJob(root, first.jobId, { progress: 0.8 });
    expect(updated.progress).toBe(0.8);
    await updateJob(root, first.jobId, { status: "succeeded" });
    expect(await activeJob(root)).toBeUndefined();
  });

  it("rejects a second active render for the same project", async () => {
    const root = await project();
    await saveJob(root, job(root));
    await expect(
      startRenderJob({
        projectRoot: root,
        projectId: "jobs",
        manifestPath: "manifests/production.json",
        mode: "validate-only",
        renderer: "ffmpeg",
        config: { ffmpegPath: "ffmpeg", ffprobePath: "ffprobe" },
      }),
    ).rejects.toThrow(/already active/i);
  });

  it("cancels a queued/running job", async () => {
    const root = await project();
    const running = job(root);
    await saveJob(root, running);
    const cancelled = await cancelRenderJob(root, running.jobId);
    expect(cancelled.status).toBe("cancelled");
    expect(await activeJob(root)).toBeUndefined();
  });

  it("recovers orphaned running jobs as failed", async () => {
    const root = await project();
    const orphan = job(root);
    await saveJob(root, orphan);
    expect(await recoverProjectJobs(root)).toBe(1);
    const recovered = await loadJob(root, orphan.jobId);
    expect(recovered.status).toBe("failed");
    expect(recovered.error).toMatch(/restart/i);
  });

  it("serializes concurrent updates without corrupting the record", async () => {
    const root = await project();
    const created = job(root);
    await saveJob(root, created);
    await Promise.all(
      Array.from({ length: 40 }, (_, i) =>
        updateJob(root, created.jobId, { progress: (i + 1) / 40, message: `p${i}` }),
      ),
    );
    const reloaded = await loadJob(root, created.jobId);
    expect(reloaded.progress).toBeGreaterThan(0);
    expect(reloaded.progress).toBeLessThanOrEqual(1);
    const leftovers = (await readdir(path.join(root, "render-jobs"))).filter((n) =>
      n.endsWith(".tmp"),
    );
    expect(leftovers).toHaveLength(0);
  });

  it("executes a job to a terminal state and records the result", async () => {
    const root = await project();
    const created = job(root);
    await saveJob(root, created);
    const finished = await executeRenderJob(
      {
        projectRoot: root,
        projectId: "jobs",
        manifestPath: "manifests/does-not-exist.json",
        mode: "validate-only",
        renderer: "ffmpeg",
        config: { ffmpegPath: "ffmpeg", ffprobePath: "ffprobe" },
      },
      created.jobId,
    );
    expect(["failed", "succeeded"]).toContain(finished.status);
    expect(finished.finishedAt).toBeTruthy();
    expect(finished.result).toBeTruthy();
  }, 30_000);
});
