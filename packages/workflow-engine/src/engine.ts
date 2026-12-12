import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  BRIEF_REQUIRED_FIELDS,
  HUMAN_GATES,
  INVALIDATION_MAP,
  NEXT_SKILL,
  REVISION_TARGET_STATE,
  isAllowedForward,
  type ArtifactKind,
  type CreativeBrief,
  type ProjectRecord,
  type ProjectState,
} from "@content-workflow/domain-schemas";
import {
  appendEvent,
  sha256Buffer,
  withProjectLock,
  writeJsonAtomic,
} from "@content-workflow/local-storage";
import { WorkflowError } from "./errors.js";
import { assertGate1Script, DEFAULT_GATE1, type Gate1Config } from "./gate1.js";

export { WorkflowError } from "./errors.js";

export async function loadProject(projectRoot: string): Promise<ProjectRecord> {
  try {
    const raw = await readFile(path.join(projectRoot, "project.json"), "utf8");
    return JSON.parse(raw) as ProjectRecord;
  } catch (err) {
    try {
      const raw = await readFile(path.join(projectRoot, "project.json.bak"), "utf8");
      return JSON.parse(raw) as ProjectRecord;
    } catch {
      throw new WorkflowError(
        `Could not read project.json (${String(err)}). Backup also unreadable.`,
      );
    }
  }
}

async function persist(projectRoot: string, record: ProjectRecord): Promise<void> {
  record.updatedAt = new Date().toISOString();
  await writeJsonAtomic(path.join(projectRoot, "project.json"), record);
  await writeJsonAtomic(path.join(projectRoot, "project.json.bak"), record);
}

function markStale(record: ProjectRecord, kind: ArtifactKind): void {
  for (const downstream of INVALIDATION_MAP[kind]) {
    const ref = record.currentArtifacts[downstream];
    if (ref) ref.stale = true;
    record.approvals = record.approvals.filter((a) => a.kind !== downstream);
  }
  record.approvals = record.approvals.filter((a) => a.kind !== kind);
}

export function nextSkillFor(state: ProjectState): string | null {
  return NEXT_SKILL[state] ?? null;
}

function requireFreshArtifact(record: ProjectRecord, kind: ArtifactKind): void {
  const ref = record.currentArtifacts[kind];
  if (!ref) throw new WorkflowError(`Missing required artifact: ${kind}`);
  if (ref.stale) throw new WorkflowError(`Artifact is stale and must be regenerated: ${kind}`);
}

export async function transitionTo(
  projectRoot: string,
  to: ProjectState,
): Promise<ProjectRecord> {
  return withProjectLock(projectRoot, async () => {
    const record = await loadProject(projectRoot);
    if (record.state === "CANCELLED") {
      throw new WorkflowError("Cancelled projects cannot advance");
    }
    if (record.state === "FAILED") {
      throw new WorkflowError("Use retry from FAILED instead of a forward transition");
    }
    if (!isAllowedForward(record.state, to)) {
      throw new WorkflowError(`Forbidden transition: ${record.state} -> ${to}`);
    }
    const from = record.state;
    record.previousState = from;
    record.state = to;
    await appendEvent(projectRoot, { at: record.updatedAt, type: "transition", from, to });
    await persist(projectRoot, record);
    return record;
  });
}

export async function approveArtifact(
  projectRoot: string,
  kind: ArtifactKind,
  opts?: { gate1?: Gate1Config },
): Promise<ProjectRecord> {
  return withProjectLock(projectRoot, async () => {
    const record = await loadProject(projectRoot);
    const expectedKind = HUMAN_GATES[record.state === "BRIEF_DRAFT" ? "BRIEF_APPROVED" : record.state === "SCRIPT_DRAFT" ? "SCRIPT_APPROVED" : record.state === "ASSETS_READY" ? "STORYBOARD_APPROVED" : record.state === "PREVIEW_RENDERED" ? "PREVIEW_APPROVED" : record.state];
    const gateByKind: Partial<Record<ArtifactKind, ProjectState>> = {
      brief: "BRIEF_DRAFT",
      script: "SCRIPT_DRAFT",
      storyboard: "ASSETS_READY",
      preview: "PREVIEW_RENDERED",
    };
    const requiredState = gateByKind[kind];
    if (!requiredState || record.state !== requiredState) {
      throw new WorkflowError(
        `Cannot approve ${kind} from state ${record.state}${expectedKind ? ` (gate expects ${String(expectedKind)})` : ""}`,
      );
    }
    requireFreshArtifact(record, kind);
    if (kind === "brief") {
      await assertBriefComplete(projectRoot, record);
    }
    if (kind === "script") {
      await assertGate1Script(projectRoot, record, opts?.gate1 ?? DEFAULT_GATE1);
    }
    const ref = record.currentArtifacts[kind]!;
    record.approvals.push({
      artifact: ref.path,
      kind,
      sha256: ref.sha256,
      approvedAt: new Date().toISOString(),
      approvedBy: "local-user",
    });
    const next: Record<ArtifactKind, ProjectState> = {
      brief: "BRIEF_APPROVED",
      research: "RESEARCH_READY",
      script: "SCRIPT_APPROVED",
      narration: "NARRATION_READY",
      captions: "CAPTIONS_READY",
      storyboard: "STORYBOARD_APPROVED",
      assets: "STORYBOARD_APPROVED",
      manifest: "PRODUCTION_MANIFEST_READY",
      preview: "PREVIEW_APPROVED",
      final: "FINAL_RENDERED",
      qc: "QC_PASSED",
    };
    const from = record.state;
    record.state = next[kind];
    record.previousState = from;
    await appendEvent(projectRoot, {
      at: new Date().toISOString(),
      type: "approval",
      from,
      to: record.state,
      detail: { kind, sha256: ref.sha256 },
    });
    await persist(projectRoot, record);
    return record;
  });
}

async function assertBriefComplete(projectRoot: string, record: ProjectRecord): Promise<void> {
  const ref = record.currentArtifacts.brief;
  if (!ref) throw new WorkflowError("No brief to approve");
  const brief = JSON.parse(await readFile(path.join(projectRoot, ref.path), "utf8")) as CreativeBrief;
  const missing = BRIEF_REQUIRED_FIELDS.filter((field) => {
    const value = brief[field];
    return value === "" || value === undefined || value === null;
  });
  if (missing.length > 0) {
    throw new WorkflowError(`Brief is incomplete: ${missing.join(", ")}`);
  }
  const diskHash = sha256Buffer(`${JSON.stringify(brief, null, 2)}\n`);
  if (diskHash !== ref.sha256) {
    throw new WorkflowError("Brief hash does not match project.json; file was edited outside the workflow");
  }
}

export async function reviseArtifact(
  projectRoot: string,
  kind: ArtifactKind,
  reason: string,
): Promise<ProjectRecord> {
  return withProjectLock(projectRoot, async () => {
    const record = await loadProject(projectRoot);
    if (record.state === "CANCELLED") throw new WorkflowError("Cancelled project");
    markStale(record, kind);
    const from = record.state;
    record.state = "NEEDS_REVISION";
    record.revisionTarget = kind;
    record.previousState = from;
    await appendEvent(projectRoot, {
      at: new Date().toISOString(),
      type: "revision",
      from,
      to: record.state,
      detail: { kind, reason, resumeAt: REVISION_TARGET_STATE[kind] },
    });
    await persist(projectRoot, record);
    return record;
  });
}

export async function startRevision(projectRoot: string): Promise<ProjectRecord> {
  return withProjectLock(projectRoot, async () => {
    const record = await loadProject(projectRoot);
    if (record.state !== "NEEDS_REVISION" || !record.revisionTarget) {
      throw new WorkflowError("No revision target");
    }
    const from = record.state;
    record.state = REVISION_TARGET_STATE[record.revisionTarget];
    record.previousState = from;
    await appendEvent(projectRoot, {
      at: new Date().toISOString(),
      type: "resume-revision",
      from,
      to: record.state,
    });
    await persist(projectRoot, record);
    return record;
  });
}

export async function markFailed(
  projectRoot: string,
  stage: ProjectState,
  message: string,
): Promise<ProjectRecord> {
  return withProjectLock(projectRoot, async () => {
    const record = await loadProject(projectRoot);
    const from = record.state;
    record.previousState = from;
    record.state = "FAILED";
    record.failedStage = stage;
    record.lastError = { stage, message, at: new Date().toISOString(), retryable: true };
    await appendEvent(projectRoot, {
      at: record.lastError.at,
      type: "failed",
      from,
      to: "FAILED",
      detail: { stage, message },
    });
    await persist(projectRoot, record);
    return record;
  });
}

export async function retryFailed(projectRoot: string): Promise<ProjectRecord> {
  return withProjectLock(projectRoot, async () => {
    const record = await loadProject(projectRoot);
    if (record.state !== "FAILED" || !record.failedStage) {
      throw new WorkflowError("Project is not in a retryable FAILED state");
    }
    const from = record.state;
    record.state = record.failedStage;
    record.previousState = from;
    record.lastError = undefined;
    await appendEvent(projectRoot, {
      at: new Date().toISOString(),
      type: "retry",
      from,
      to: record.state,
    });
    await persist(projectRoot, record);
    return record;
  });
}

export async function cancelProject(projectRoot: string): Promise<ProjectRecord> {
  return withProjectLock(projectRoot, async () => {
    const record = await loadProject(projectRoot);
    if (record.state === "DELIVERED") {
      throw new WorkflowError("Delivered projects cannot be cancelled");
    }
    const from = record.state;
    record.previousState = from;
    record.state = "CANCELLED";
    await appendEvent(projectRoot, { at: new Date().toISOString(), type: "cancel", from, to: "CANCELLED" });
    await persist(projectRoot, record);
    return record;
  });
}

export async function recordArtifact(
  projectRoot: string,
  kind: ArtifactKind,
  relativePath: string,
  version: number,
  bytes: string,
): Promise<ProjectRecord> {
  return withProjectLock(projectRoot, async () => {
    const record = await loadProject(projectRoot);
    const sha = sha256Buffer(bytes);
    markStale(record, kind);
    record.currentArtifacts[kind] = { kind, path: relativePath, sha256: sha, version, stale: false };
    if (kind === "script" && record.state === "SCRIPT_APPROVED") record.state = "SCRIPT_DRAFT";
    if (kind === "brief" && record.state === "BRIEF_APPROVED") record.state = "BRIEF_DRAFT";
    if (kind === "storyboard" && record.state === "STORYBOARD_APPROVED") record.state = "STORYBOARD_DRAFT";
    await persist(projectRoot, record);
    return record;
  });
}

export function validateRecord(record: ProjectRecord): string[] {
  const errors: string[] = [];
  if (!record.projectId) errors.push("projectId missing");
  if (!record.state) errors.push("state missing");
  for (const approval of record.approvals) {
    const ref = record.currentArtifacts[approval.kind];
    if (!ref) {
      errors.push(`approval for ${approval.kind} has no current artifact`);
      continue;
    }
    if (ref.sha256 !== approval.sha256) {
      errors.push(`approval hash mismatch for ${approval.kind}`);
    }
    if (ref.stale) errors.push(`approved artifact ${approval.kind} is marked stale`);
  }
  return errors;
}
