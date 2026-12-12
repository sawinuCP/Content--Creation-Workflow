import { afterEach, describe, expect, it } from "vitest";
import { reconcileBatch } from "./batch.js";
import { estimateCostUsd } from "./pricing.js";
import { modelForStage } from "./routing.js";

const models = {
  brief: "claude-haiku-5-5",
  research: "claude-haiku-5-5",
  script: "claude-sonnet-5-5",
  narrationPlan: "claude-haiku-5-5",
  storyboard: "claude-sonnet-5-5",
  visionQc: "claude-haiku-5-5",
  escalation: "claude-opus-5-5",
  economical: "claude-haiku-5-5",
  creative: "claude-sonnet-5-5",
};

afterEach(() => {
  delete process.env.CONTENT_WORKFLOW_STORYBOARD_HAIKU;
});

describe("phase 8 routing and batch", () => {
  it("keeps Sonnet storyboard when the Haiku flag is off", () => {
    expect(modelForStage("storyboard", models)).toBe("claude-sonnet-5-5");
  });

  it("routes storyboard to Haiku when flagged", () => {
    process.env.CONTENT_WORKFLOW_STORYBOARD_HAIKU = "1";
    expect(modelForStage("storyboard", models)).toBe("claude-haiku-5-5");
  });

  it("applies 50% batch discount and keeps successes on partial failure", () => {
    const usage = { inputTokens: 1_000_000, outputTokens: 0 };
    const standard = estimateCostUsd("claude-haiku-5-5", usage);
    const batch = estimateCostUsd("claude-haiku-5-5", usage, { batch: true });
    expect(batch).toBeCloseTo(standard * 0.5, 6);
    const result = reconcileBatch([
      { id: "a", model: "claude-haiku-5-5", usage, ok: true },
      { id: "b", model: "claude-haiku-5-5", usage, ok: false, error: "timeout" },
    ]);
    expect(result.partialFailure).toBe(true);
    expect(result.succeeded).toHaveLength(1);
    expect(result.estimatedCostUsd).toBeCloseTo(batch, 6);
  });
});
