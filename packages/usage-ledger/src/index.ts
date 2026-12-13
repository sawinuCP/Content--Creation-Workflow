import { appendFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { UsageLedgerEntry } from "@content-workflow/domain-schemas";

export async function appendUsage(projectRoot: string, entry: UsageLedgerEntry): Promise<void> {
  const dir = path.join(projectRoot, "logs");
  await mkdir(dir, { recursive: true });
  await appendFile(path.join(dir, "usage-ledger.jsonl"), `${JSON.stringify(entry)}\n`, "utf8");
}

export async function sumUsageUsd(projectRoot: string): Promise<number> {
  try {
    const raw = await readFile(path.join(projectRoot, "logs", "usage-ledger.jsonl"), "utf8");
    return raw
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as UsageLedgerEntry)
      .reduce((sum, row) => sum + row.estimatedCostUsd, 0);
  } catch {
    return 0;
  }
}

export function assertBudget(spentUsd: number, estimatedNextUsd: number, capUsd: number): void {
  if (spentUsd + estimatedNextUsd > capUsd) {
    throw new Error(
      `Budget exceeded: spent $${spentUsd.toFixed(4)} + estimate $${estimatedNextUsd.toFixed(4)} > cap $${capUsd.toFixed(2)}. No inference call was made.`,
    );
  }
}
