import { readdir } from "node:fs/promises";
import path from "node:path";
import { loadAppConfig, projectDir } from "@content-workflow/local-storage";
import { listJobs, updateJob } from "./store.js";

/** Mark orphaned queued/running jobs as failed after a restart. */
export async function recoverProjectJobs(projectRoot: string): Promise<number> {
  const jobs = await listJobs(projectRoot);
  let recovered = 0;
  for (const job of jobs) {
    if (job.status !== "queued" && job.status !== "running") continue;
    await updateJob(projectRoot, job.jobId, {
      status: "failed",
      error: "Interrupted by a server restart; retry the render",
      message: "recovered-after-restart",
      finishedAt: new Date().toISOString(),
    });
    recovered += 1;
  }
  return recovered;
}

export async function recoverAllJobs(): Promise<number> {
  const cfg = await loadAppConfig();
  let entries: string[] = [];
  try {
    entries = await readdir(path.join(cfg.root, "projects"));
  } catch {
    return 0;
  }
  let recovered = 0;
  for (const id of entries) {
    recovered += await recoverProjectJobs(projectDir(cfg.root, id));
  }
  return recovered;
}
