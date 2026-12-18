import { expect, it } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { acquireWorkflowLock } from "./workflowLock.js";

it("allows a child to inherit the run lock and rejects an unrelated run", () => {
  const root = mkdtempSync(path.join(process.cwd(), "out", "workflow-lock-"));
  const original = process.env.CONTENT_WORKFLOW_LOCK_OWNER;
  try {
    const release = acquireWorkflowLock(root);
    const owner = process.env.CONTENT_WORKFLOW_LOCK_OWNER;
    expect(existsSync(path.join(root, "out", ".workflow.lock"))).toBe(true);
    acquireWorkflowLock(root)();
    delete process.env.CONTENT_WORKFLOW_LOCK_OWNER;
    expect(() => acquireWorkflowLock(root)).toThrow(/Another video workflow/);
    process.env.CONTENT_WORKFLOW_LOCK_OWNER = owner;
    release();
    expect(existsSync(path.join(root, "out", ".workflow.lock"))).toBe(false);
  } finally {
    if (original === undefined) delete process.env.CONTENT_WORKFLOW_LOCK_OWNER;
    else process.env.CONTENT_WORKFLOW_LOCK_OWNER = original;
    rmSync(root, { recursive: true, force: true });
  }
});

it("recovers a lock left by a dead workflow process", () => {
  const root = mkdtempSync(path.join(process.cwd(), "out", "workflow-lock-stale-"));
  const original = process.env.CONTENT_WORKFLOW_LOCK_OWNER;
  try {
    const dir = path.join(root, "out");
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, ".workflow.lock"), JSON.stringify({ owner: "old", pid: 99999999 }));
    delete process.env.CONTENT_WORKFLOW_LOCK_OWNER;
    const release = acquireWorkflowLock(root);
    expect(existsSync(path.join(dir, ".workflow.lock"))).toBe(true);
    release();
    expect(existsSync(path.join(dir, ".workflow.lock"))).toBe(false);
  } finally {
    if (original === undefined) delete process.env.CONTENT_WORKFLOW_LOCK_OWNER;
    else process.env.CONTENT_WORKFLOW_LOCK_OWNER = original;
    rmSync(root, { recursive: true, force: true });
  }
});
