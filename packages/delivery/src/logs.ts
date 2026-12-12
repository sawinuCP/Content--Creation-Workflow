import { appendFile, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { redactSecrets } from "./redact.js";

export type AppLog = {
  at: string;
  correlationId: string;
  level: "info" | "warn" | "error";
  event: string;
  projectId?: string;
  detail?: unknown;
};

export function newCorrelationId(): string {
  return randomUUID();
}

export async function appendAppLog(projectRoot: string, log: AppLog): Promise<void> {
  await mkdir(path.join(projectRoot, "logs"), { recursive: true });
  const line = redactSecrets(JSON.stringify(log));
  await appendFile(path.join(projectRoot, "logs", "app.jsonl"), `${line}\n`, "utf8");
}
