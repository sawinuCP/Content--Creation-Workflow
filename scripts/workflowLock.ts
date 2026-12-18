import { randomUUID } from "node:crypto";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";

/** Serializes entry points while the legacy preparation scripts use shared out/ paths. */
export function acquireWorkflowLock(root: string): () => void {
  const out = path.join(root, "out");
  mkdirSync(out, { recursive: true });
  const file = path.join(out, ".workflow.lock");
  const inherited = process.env.CONTENT_WORKFLOW_LOCK_OWNER;
  if (inherited && existsSync(file)) {
    try {
      const held = JSON.parse(readFileSync(file, "utf8")) as { owner?: string };
      if (held.owner === inherited) return () => {};
    } catch { /* A corrupt lock must block the run below. */ }
  }
  const owner = randomUUID();
  let descriptor: number;
  try {
    descriptor = openSync(file, "wx");
  } catch {
    // Ctrl-C or a killed render can leave the file behind. Recover only when
    // its recorded process is gone, and confirm its contents before unlinking.
    let stale = false;
    let recorded = "";
    try {
      recorded = readFileSync(file, "utf8");
      const pid = (JSON.parse(recorded) as { pid?: number }).pid;
      if (Number.isInteger(pid) && pid! > 0) {
        try { process.kill(pid!, 0); }
        catch (error) { stale = (error as NodeJS.ErrnoException).code === "ESRCH"; }
      }
    } catch { /* An unreadable lock must block. */ }
    if (!stale || readFileSync(file, "utf8") !== recorded) {
      throw new Error(`Another video workflow owns ${file}; finish that run before starting another`);
    }
    unlinkSync(file);
    descriptor = openSync(file, "wx");
  }
  try { writeFileSync(descriptor, JSON.stringify({ owner, pid: process.pid, startedAt: new Date().toISOString() })); }
  finally { closeSync(descriptor); }
  process.env.CONTENT_WORKFLOW_LOCK_OWNER = owner;
  const release = () => {
    try {
      const held = JSON.parse(readFileSync(file, "utf8")) as { owner?: string };
      if (held.owner === owner) unlinkSync(file);
    } catch { /* Do not delete another process's lock. */ }
  };
  process.on("exit", release);
  return release;
}
