import { estimateCostUsd, type UsageTokens } from "./pricing.js";

export type BatchJob = {
  id: string;
  model: string;
  usage: UsageTokens;
  ok: boolean;
  error?: string;
};

export type BatchReconcile = {
  succeeded: BatchJob[];
  failed: BatchJob[];
  estimatedCostUsd: number;
  partialFailure: boolean;
};

/** Offline Message Batches stand-in: 50% of standard rates; keep successful rows if some fail. */
export function reconcileBatch(jobs: BatchJob[]): BatchReconcile {
  const succeeded = jobs.filter((j) => j.ok);
  const failed = jobs.filter((j) => !j.ok);
  const estimatedCostUsd = Number(
    succeeded.reduce((sum, j) => sum + estimateCostUsd(j.model, j.usage, { batch: true }), 0).toFixed(6),
  );
  return { succeeded, failed, estimatedCostUsd, partialFailure: failed.length > 0 };
}
