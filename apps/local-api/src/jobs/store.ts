import { appendFile, mkdir, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import type { RenderJob } from "@content-workflow/domain-schemas";
import { writeJsonAtomic } from "@content-workflow/local-storage";

const JOB_ID = /^[a-z0-9][a-z0-9-]{5,79}$/i;

export function jobsDir(projectRoot: string): string {
  return path.join(projectRoot, "render-jobs");
}

export function jobPath(projectRoot: string, jobId: string): string {
  assertJobId(jobId);
  return path.join(jobsDir(projectRoot), `${jobId}.json`);
}

export function jobLogPath(projectRoot: string, jobId: string): string {
  assertJobId(jobId);
  return path.join(jobsDir(projectRoot), `${jobId}.log`);
}

export function assertJobId(jobId: string): void {
  if (!JOB_ID.test(jobId)) throw new Error("Invalid render job id");
}

export function newJobId(): string {
  const stamp = new Date().toISOString().replace(/[^0-9]/g, "").slice(0, 17);
  const suffix = Math.random().toString(36).slice(2, 8);
  return `job-${stamp}-${suffix}`;
}

export async function saveJob(projectRoot: string, job: RenderJob): Promise<void> {
  assertJobId(job.jobId);
  await mkdir(jobsDir(projectRoot), { recursive: true });
  await writeJsonAtomic(jobPath(projectRoot, job.jobId), job);
}

export async function loadJob(projectRoot: string, jobId: string): Promise<RenderJob> {
  return JSON.parse(await readFile(jobPath(projectRoot, jobId), "utf8")) as RenderJob;
}

export async function listJobs(projectRoot: string): Promise<RenderJob[]> {
  let names: string[] = [];
  try {
    names = await readdir(jobsDir(projectRoot));
  } catch {
    return [];
  }
  const jobs: RenderJob[] = [];
  for (const name of names) {
    if (!name.endsWith(".json")) continue;
    try {
      jobs.push(JSON.parse(await readFile(path.join(jobsDir(projectRoot), name), "utf8")) as RenderJob);
    } catch {
      /* skip corrupt job records */
    }
  }
  return jobs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function activeJob(projectRoot: string): Promise<RenderJob | undefined> {
  const jobs = await listJobs(projectRoot);
  return jobs.find((job) => job.status === "queued" || job.status === "running");
}

// Serialize read-modify-write cycles per job file so overlapping progress updates
// cannot clobber each other or leave the record unreadable.
const updateLocks = new Map<string, Promise<void>>();

function withJobLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const previous = updateLocks.get(key) ?? Promise.resolve();
  const run = previous.then(fn, fn);
  updateLocks.set(
    key,
    run.then(
      () => undefined,
      () => undefined,
    ),
  );
  return run;
}

export function updateJob(
  projectRoot: string,
  jobId: string,
  patch: Partial<RenderJob>,
): Promise<RenderJob> {
  const key = jobPath(projectRoot, jobId);
  return withJobLock(key, async () => {
    const current = await loadJob(projectRoot, jobId);
    const next: RenderJob = { ...current, ...patch, jobId: current.jobId, projectId: current.projectId };
    await saveJob(projectRoot, next);
    return next;
  });
}

export async function appendJobLog(projectRoot: string, jobId: string, line: string): Promise<void> {
  await mkdir(jobsDir(projectRoot), { recursive: true });
  await appendFile(jobLogPath(projectRoot, jobId), `${new Date().toISOString()} ${line}\n`, "utf8");
}
