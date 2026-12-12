import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

export type ProjectEvent = {
  at: string;
  type: string;
  from?: string;
  to?: string;
  detail?: unknown;
};

export async function appendEvent(projectRoot: string, event: ProjectEvent): Promise<void> {
  const dir = path.join(projectRoot, "logs");
  await mkdir(dir, { recursive: true });
  await appendFile(path.join(dir, "events.jsonl"), `${JSON.stringify(event)}\n`, "utf8");
}
