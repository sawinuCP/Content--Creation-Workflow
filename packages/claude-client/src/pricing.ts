import type { ClaudeError } from "./errors.js";
import { ClaudeError as Err } from "./errors.js";

export type ModelPrices = {
  inputPerMTok: number;
  outputPerMTok: number;
  cacheReadPerMTok: number;
};

/** Standard rates from the blueprint (30 Nov 2026). Recheck before budgeting. */
export const MODEL_PRICES: Record<string, ModelPrices> = {
  "claude-haiku-5-5": { inputPerMTok: 0.1, outputPerMTok: 0.5, cacheReadPerMTok: 0.01 },
  "claude-sonnet-5-5": { inputPerMTok: 2, outputPerMTok: 10, cacheReadPerMTok: 0.1 },
  "claude-opus-5-5": { inputPerMTok: 4, outputPerMTok: 20, cacheReadPerMTok: 0.2 },
  "claude-fable-5-2": { inputPerMTok: 8, outputPerMTok: 40, cacheReadPerMTok: 0.2 },
};

export type UsageTokens = {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens?: number;
  cacheCreationTokens?: number;
};

export function estimateCostUsd(model: string, usage: UsageTokens, opts?: { batch?: boolean }): number {
  const prices = MODEL_PRICES[model] ?? MODEL_PRICES["claude-haiku-5-5"];
  const input = (usage.inputTokens / 1_000_000) * prices.inputPerMTok;
  const output = (usage.outputTokens / 1_000_000) * prices.outputPerMTok;
  const cache = ((usage.cacheReadTokens ?? 0) / 1_000_000) * prices.cacheReadPerMTok;
  const standard = input + output + cache;
  const billed = opts?.batch ? standard * 0.5 : standard;
  return Number(billed.toFixed(6));
}

export function heuristicInputTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export function budgetExceeded(spent: number, estimatedNext: number, cap: number): ClaudeError {
  return new Err(
    "budget_exceeded",
    `Budget exceeded: spent $${spent.toFixed(4)} + estimate $${estimatedNext.toFixed(4)} > cap $${cap.toFixed(2)}. No inference call was made.`,
    false,
  );
}
