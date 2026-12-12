import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createProjectLayout, writeInitialProject, writeJsonAtomic } from "@content-workflow/local-storage";
import { PROJECT_STATES, isAllowedForward, type ProjectState } from "@content-workflow/domain-schemas";
import {
  approveArtifact,
  cancelProject,
  loadProject,
  markFailed,
  recordArtifact,
  retryFailed,
  reviseArtifact,
  startRevision,
  transitionTo,
  validateRecord,
  WorkflowError,
} from "./engine.js";

const tmpDirs: string[] = [];

async function freshProject() {
  const root = await mkdtemp(path.join(os.tmpdir(), "cw-"));
  tmpDirs.push(root);
  const id = "2026-12-03-test-short";
  const created = await writeInitialProject({
    root,
    projectId: id,
    title: "Test short",
    factual: false,
  });
  return created;
}

afterEach(async () => {
  tmpDirs.length = 0;
});

describe("create + resume", () => {
  it("creates BRIEF_DRAFT and reloads after restart", async () => {
    const { projectRoot, record } = await freshProject();
    expect(record.state).toBe("BRIEF_DRAFT");
    const reloaded = await loadProject(projectRoot);
    expect(reloaded.state).toBe("BRIEF_DRAFT");
    expect(reloaded.currentArtifacts.brief?.path).toMatch(/brief-v001\.json$/);
  });
});

describe("approvals", () => {
  it("blocks incomplete brief approval", async () => {
    const { projectRoot } = await freshProject();
    await expect(approveArtifact(projectRoot, "brief")).rejects.toThrow(/incomplete/i);
  });

  it("approves a complete brief", async () => {
    const { projectRoot, record } = await freshProject();
    const briefPath = path.join(projectRoot, record.currentArtifacts.brief!.path);
    const brief = JSON.parse(await readFile(briefPath, "utf8"));
    Object.assign(brief, {
      message: "One takeaway",
      audience: "creators",
      objective: "teach",
      cta: "try the workflow",
      tone: "direct",
    });
    const json = `${JSON.stringify(brief, null, 2)}\n`;
    await writeFile(briefPath, json, "utf8");
    await recordArtifact(projectRoot, "brief", record.currentArtifacts.brief!.path, 1, json);
    const approved = await approveArtifact(projectRoot, "brief");
    expect(approved.state).toBe("BRIEF_APPROVED");
    expect(approved.approvals[0]?.kind).toBe("brief");
  });
});

describe("invalidation", () => {
  it("changing script marks narration through final stale and drops those approvals", async () => {
    const { projectRoot } = await freshProject();
    const loaded = await loadProject(projectRoot);
    loaded.currentArtifacts.script = {
      kind: "script",
      path: "script/script-v001.json",
      sha256: "aaa",
      version: 1,
    };
    loaded.currentArtifacts.narration = {
      kind: "narration",
      path: "narration/narration.wav",
      sha256: "bbb",
      version: 1,
    };
    loaded.currentArtifacts.preview = {
      kind: "preview",
      path: "previews/preview.mp4",
      sha256: "ccc",
      version: 1,
    };
    loaded.approvals = [
      {
        artifact: "script/script-v001.json",
        kind: "script",
        sha256: "aaa",
        approvedAt: new Date().toISOString(),
        approvedBy: "local-user",
      },
      {
        artifact: "previews/preview.mp4",
        kind: "preview",
        sha256: "ccc",
        approvedAt: new Date().toISOString(),
        approvedBy: "local-user",
      },
    ];
    loaded.state = "PREVIEW_APPROVED";
    await writeJsonAtomic(path.join(projectRoot, "project.json"), loaded);
    await reviseArtifact(projectRoot, "script", "rewrite hook");
    const after = await loadProject(projectRoot);
    expect(after.state).toBe("NEEDS_REVISION");
    expect(after.currentArtifacts.narration?.stale).toBe(true);
    expect(after.currentArtifacts.preview?.stale).toBe(true);
    expect(after.approvals.find((a) => a.kind === "preview")).toBeUndefined();
    const resumed = await startRevision(projectRoot);
    expect(resumed.state).toBe("SCRIPT_DRAFT");
  });
});

describe("failure and cancel", () => {
  it("FAILED retry returns to the failed stage", async () => {
    const { projectRoot } = await freshProject();
    await markFailed(projectRoot, "BRIEF_DRAFT", "disk full");
    const failed = await loadProject(projectRoot);
    expect(failed.state).toBe("FAILED");
    const retried = await retryFailed(projectRoot);
    expect(retried.state).toBe("BRIEF_DRAFT");
  });

  it("cancel is terminal except delivered", async () => {
    const { projectRoot } = await freshProject();
    await cancelProject(projectRoot);
    await expect(transitionTo(projectRoot, "BRIEF_APPROVED")).rejects.toBeInstanceOf(WorkflowError);
  });
});

describe("transition table", () => {
  it("every listed project state is a string union member", () => {
    expect(PROJECT_STATES).toContain("NEEDS_REVISION");
    expect(PROJECT_STATES).toContain("FAILED");
    expect(PROJECT_STATES).toContain("CANCELLED");
  });

  it("rejects unknown hops", () => {
    expect(isAllowedForward("QC_PASSED", "IDEA")).toBe(false);
  });
});

describe("corrupt project.json", () => {
  it("recovers from backup", async () => {
    const { projectRoot, record } = await freshProject();
    await writeFile(path.join(projectRoot, "project.json"), "{not-json", "utf8");
    const recovered = await loadProject(projectRoot);
    expect(recovered.projectId).toBe(record.projectId);
  });
});

describe("validate", () => {
  it("flags hash mismatch vs approval", async () => {
    const errors = validateRecord({
      schemaVersion: "1.0",
      projectId: "x",
      title: "t",
      state: "SCRIPT_APPROVED" as ProjectState,
      createdAt: "",
      updatedAt: "",
      language: "en",
      locale: "en-US",
      factual: false,
      currentArtifacts: {
        script: { kind: "script", path: "script/a.json", sha256: "new", version: 2 },
      },
      approvals: [
        {
          artifact: "script/a.json",
          kind: "script",
          sha256: "old",
          approvedAt: "",
          approvedBy: "local-user",
        },
      ],
    });
    expect(errors.join(" ")).toMatch(/hash mismatch/);
  });
});

describe("layout helper exists", () => {
  it("creates folders", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "cw-layout-"));
    await createProjectLayout(root);
  });
});
