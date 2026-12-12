import { copyFile, readFile } from "node:fs/promises";
import path from "node:path";
import { writeFileAtomic, writeJsonAtomic } from "@content-workflow/local-storage";
import { loadProject, transitionTo, WorkflowError } from "@content-workflow/workflow-engine";
import { buildComplianceFlags, renderComplianceMarkdown } from "./compliance.js";
import { REQUIRED_OUTPUT, scanInventory, writeReproducibilityManifest } from "./inventory.js";
import { appendAppLog, newCorrelationId } from "./logs.js";
import { redactSecrets } from "./redact.js";

export async function writeCompliancePackage(
  projectRoot: string,
  extra?: { ffmpegVersion?: string; ffprobeVersion?: string },
): Promise<{ flags: Awaited<ReturnType<typeof buildComplianceFlags>>; missing: string[] }> {
  const record = await loadProject(projectRoot);
  const flags = await buildComplianceFlags(projectRoot, record);
  const md = renderComplianceMarkdown(record.projectId, flags);
  await writeFileAtomic(path.join(projectRoot, "output", "compliance-checklist.md"), redactSecrets(md));
  try {
    await copyFile(path.join(projectRoot, "assets", "asset-ledger.json"), path.join(projectRoot, "output", "asset-ledger.json"));
  } catch {
    await writeJsonAtomic(path.join(projectRoot, "output", "asset-ledger.json"), { schemaVersion: "1.0", assets: [] });
  }
  const repro = await writeReproducibilityManifest(projectRoot, extra ?? {});
  await writeJsonAtomic(path.join(projectRoot, "output", "reproducibility.json"), repro);
  const inventory = await scanInventory(projectRoot);
  await writeJsonAtomic(path.join(projectRoot, "output", "inventory.json"), { files: inventory });
  const missing = inventory.filter((i) => !i.present).map((i) => i.path);
  return { flags, missing };
}

export async function deliverProject(projectRoot: string): Promise<{ state: string; missing: string[] }> {
  const record = await loadProject(projectRoot);
  if (record.state !== "QC_PASSED") {
    throw new WorkflowError(`Cannot deliver from ${record.state}; QC must pass first`);
  }
  const packed = await writeCompliancePackage(projectRoot);
  const blocking = packed.flags.filter((f) => f.severity === "blocking" && !f.ok);
  if (blocking.length) {
    throw new WorkflowError(`Compliance blocking: ${blocking.map((f) => f.id).join(", ")}`);
  }
  const inventory = await scanInventory(projectRoot);
  const missing = inventory.filter((i) => REQUIRED_OUTPUT.includes(i.path as (typeof REQUIRED_OUTPUT)[number]) && !i.present).map((i) => i.path);
  if (missing.length) {
    throw new WorkflowError(`Output package incomplete: ${missing.join(", ")}`);
  }
  await transitionTo(projectRoot, "DELIVERED");
  await appendAppLog(projectRoot, {
    at: new Date().toISOString(),
    correlationId: newCorrelationId(),
    level: "info",
    event: "delivered",
    projectId: record.projectId,
  });
  return { state: "DELIVERED", missing: [] };
}

export { REQUIRED_OUTPUT };
