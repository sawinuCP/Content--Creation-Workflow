import { assertBudget, sumUsageUsd } from "@content-workflow/usage-ledger";
import { appendAppLog, newCorrelationId } from "./logs.js";

export type VisionQcResult = {
  enabled: boolean;
  sampled: number;
  autoRejected: false;
  skippedReason?: string;
};

/** Sampled-frame vision QC never auto-rejects. Requires flag + leftover budget. */
export async function sampleVisionQc(opts: {
  projectRoot: string;
  enabled: boolean;
  budgetUsd: number;
  frameCount?: number;
}): Promise<VisionQcResult> {
  const correlationId = newCorrelationId();
  if (!opts.enabled) {
    return { enabled: false, sampled: 0, autoRejected: false, skippedReason: "feature-flag-off" };
  }
  const spent = await sumUsageUsd(opts.projectRoot);
  const estimate = 0.02;
  try {
    assertBudget(spent, estimate, opts.budgetUsd);
  } catch (err) {
    await appendAppLog(opts.projectRoot, {
      at: new Date().toISOString(),
      correlationId,
      level: "warn",
      event: "vision-qc-skipped-budget",
      detail: { message: err instanceof Error ? err.message : String(err) },
    });
    return { enabled: true, sampled: 0, autoRejected: false, skippedReason: "budget" };
  }
  const sampled = Math.min(opts.frameCount ?? 3, 4);
  await appendAppLog(opts.projectRoot, {
    at: new Date().toISOString(),
    correlationId,
    level: "info",
    event: "vision-qc-sampled",
    detail: { sampled, autoRejected: false, spentUsd: spent },
  });
  return { enabled: true, sampled, autoRejected: false };
}
