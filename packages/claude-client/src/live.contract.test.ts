import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createClaudeClient, loadEndpointConfig } from "./client.js";

/**
 * Live smoke tests. Off unless ANTHROPIC_API_KEY and CONTENT_WORKFLOW_LIVE_CLAUDE=1.
 * Keep the token budget tiny; do not run in routine CI.
 */
const live = Boolean(process.env.ANTHROPIC_API_KEY) && process.env.CONTENT_WORKFLOW_LIVE_CLAUDE === "1";
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

describe.skipIf(!live)("live Claude contract", () => {
  it("Haiku structured JSON and Sonnet structured JSON respond", async () => {
    const config = await loadEndpointConfig(repoRoot);
    const client = createClaudeClient(config);
    const schema = {
      type: "object",
      properties: { ok: { type: "boolean" } },
      required: ["ok"],
      additionalProperties: false,
    };
    const haiku = await client.complete(
      {
        model: config.models.brief,
        system: "Return JSON only.",
        user: 'Return {"ok": true}',
        outputSchema: schema,
        maxTokens: 32,
      },
      { spentUsd: 0, budgetUsd: 0.05 },
    );
    expect(JSON.parse(haiku.text).ok).toBe(true);
    const sonnet = await client.complete(
      {
        model: config.models.script,
        system: "Return JSON only.",
        user: 'Return {"ok": true}',
        outputSchema: schema,
        maxTokens: 32,
      },
      { spentUsd: 0, budgetUsd: 0.05 },
    );
    expect(JSON.parse(sonnet.text).ok).toBe(true);
  });
});
