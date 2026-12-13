#!/usr/bin/env node
/**
 * Phase 0 Claude contract spike.
 * Fails closed when ANTHROPIC_API_KEY is missing — no project files are written.
 */
if (!process.env.ANTHROPIC_API_KEY) {
  console.error(
    "ANTHROPIC_API_KEY is not set. Configuration error: no inference was attempted and no project files were mutated. Use --mock on generate commands, or set the key later for live calls.",
  );
  process.exit(1);
}

const models = await import("../config/models.json", { with: { type: "json" } });
console.log(
  JSON.stringify(
    {
      ok: true,
      message: "Key present. Live structured-output call is reserved for a budget-capped contract test.",
      models: models.default ?? models,
    },
    null,
    2,
  ),
);
