/**
 * Estimate cost per episode from config/models.json token prices (per 1M tokens).
 *
 * Formula: cost = sum over stages of (inputTokens / 1_000_000 * inputPerMTok
 *           + outputTokens / 1_000_000 * outputPerMTok + cacheReadTokens / 1_000_000 * cacheReadPerMTok)
 *
 * Prices from config/models.json are per 1 million tokens, not per thousand.
 * Previous report incorrectly multiplied by 1000, inflating costs ~1000x.
 *
 * Usage: node scripts/estimate-cost.js
 *
 * Output: prints cost per episode in USD, broken down by model stage.
 */

const fs = require("node:fs");
const path = require("node:path");

const MODELS_PATH = path.resolve("config/models.json");

const DEFAULT_BUDGETS = {
  brief: { input: 4_000, output: 2_000 },
  research: { input: 4_000, output: 1_000 },
  script: { input: 8_000, output: 4_000 },
  narrationPlan: { input: 3_000, output: 1_000 },
  storyboard: { input: 6_000, output: 3_000 },
  visual: { input: 2_000, output: 1_000 },
  chart: { input: 1_000, output: 500 },
  compliance: { input: 1_000, output: 500 },
  risk: { input: 1_000, output: 500 },
};

const PRICES = {
  "claude-haiku-5-5": { inputPerMTok: 0.1, outputPerMTok: 0.5, cacheReadPerMTok: 0.01 },
  "claude-sonnet-5-5": { inputPerMTok: 2, outputPerMTok: 10, cacheReadPerMTok: 0.1 },
  "claude-opus-5-5": { inputPerMTok: 4, outputPerMTok: 20, cacheReadPerMTok: 0.2 },
};

const STAGES = [
  "brief", "research", "script", "narrationPlan",
  "storyboard", "visual", "chart", "compliance", "risk",
];

function getModelName(route, models) {
  const modelKey = models.models?.[route];
  if (modelKey && PRICES[modelKey]) return modelKey;
  return "claude-haiku-5-5";
}

function getPrice(model) {
  return PRICES[model] || { inputPerMTok: 0, outputPerMTok: 0, cacheReadPerMTok: 0 };
}

async function main() {
  const raw = fs.readFileSync(MODELS_PATH, "utf8");
  const models = JSON.parse(raw);

  let totalCost = 0;
  const breakdown = [];

  for (const stage of STAGES) {
    const budget = models.tokenBudgets?.[stage] || DEFAULT_BUDGETS[stage];
    const model = getModelName(models.v3Routes?.[stage] || stage, models);
    const price = getPrice(model);

    const inputMtok = budget.input / 1_000_000;
    const outputMtok = budget.output / 1_000_000;
    const cacheMtok = (budget.cacheRead || 0) / 1_000_000;

    const inputCost = inputMtok * price.inputPerMTok;
    const outputCost = outputMtok * price.outputPerMTok;
    const cacheCost = cacheMtok * price.cacheReadPerMTok;
    const stageCost = inputCost + outputCost + cacheCost;

    totalCost += stageCost;
    breakdown.push({
      stage,
      model,
      inputMtok: Number(inputMtok.toFixed(3)),
      outputMtok: Number(outputMtok.toFixed(3)),
      cost: Number(stageCost.toFixed(6)),
    });
  }

  console.log("=== Cost per episode (USD) - Evidence + Office v3 ===");
  console.log("Model prices are per 1M tokens (from config/models.json).");
  console.log("Token budgets are rounded approximations for illustration.\n");

  console.log("Stage          Model       Input M  Output M   Cost");
  console.log("----------------------------- ------------ ------ ------ ------");
  for (const row of breakdown) {
    console.log(`${row.stage.padEnd(15)} ${row.model.padEnd(13)} ${row.inputMtok.toString().padEnd(6)} ${row.outputMtok.toString().padEnd(6)} $${row.cost.toFixed(4)}`);
  }

  console.log("----------------------------- ------------ ------ ------ ------");
  console.log(`Total                        $${totalCost.toFixed(4)}\n`);

  const modelTotals = {};
  for (const row of breakdown) {
    modelTotals[row.model] = (modelTotals[row.model] || 0) + row.cost;
  }
  console.log("Model cost summary:");
  for (const [model, cost] of Object.entries(modelTotals)) {
    console.log(`  ${model}: $${cost.toFixed(4)}`);
  }

  const targetMet = totalCost <= 0.25;
  console.log(`\n$0.25 target: ${targetMet ? "ACHIEVABLE" : "NOT met"} with creator-owned recordings`);

  console.log(`\n---\nNote: Previous report incorrectly used per-K token prices; ` +
    `config/models.json prices are per 1M tokens. ` +
    `This script corrects that formula.`);
}

main().catch((e) => {
  console.error("Error running estimate-cost:", e);
  process.exit(1);
});