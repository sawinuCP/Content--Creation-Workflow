import { describe, expect, it } from "vitest";
import { createClaudeClient } from "./client.js";
import { ClaudeError } from "./errors.js";
import { createMockTransport, jsonResponse } from "./mock-transport.js";
import { modelForStage } from "./routing.js";
import type { ClaudeEndpointConfig, ClaudeRequest, ClaudeResponse } from "./types.js";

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

function cfg(over: Partial<ClaudeEndpointConfig> = {}): ClaudeEndpointConfig {
  return {
    provider: "anthropic",
    baseUrl: "https://api.anthropic.com",
    apiKeyEnv: "ANTHROPIC_API_KEY",
    anthropicVersion: "2023-06-01",
    timeoutMs: 5000,
    models,
    capabilities: { structuredOutputs: true, strictTools: true, tokenCounting: true },
    ...over,
  };
}

const schema = { type: "object", properties: { idea: { type: "string" } } };

describe("routing", () => {
  it("uses Haiku for brief and Sonnet for script", () => {
    expect(modelForStage("brief", models)).toBe("claude-haiku-5-5");
    expect(modelForStage("script", models)).toBe("claude-sonnet-5-5");
    expect(modelForStage("brief", models, { escalate: true })).toBe("claude-opus-5-5");
  });
});

describe("createClaudeClient", () => {
  it("parses mocked Haiku JSON", async () => {
    const client = createClaudeClient(
      cfg(),
      createMockTransport((req) => jsonResponse(req.model, { idea: "ok" })),
    );
    const res = await client.complete({
      model: models.brief,
      system: "sys",
      user: "idea",
      outputSchema: schema,
    });
    expect(JSON.parse(res.text).idea).toBe("ok");
    expect(res.model).toBe("claude-haiku-5-5");
  });

  it("parses mocked Sonnet JSON", async () => {
    const client = createClaudeClient(
      cfg(),
      createMockTransport((req) => jsonResponse(req.model, { spokenText: "hello" })),
    );
    const res = await client.complete({
      model: models.script,
      system: "sys",
      user: "write",
      outputSchema: schema,
    });
    expect(res.model).toBe("claude-sonnet-5-5");
  });

  it("fails clearly when structured outputs are missing", () => {
    expect(() =>
      createClaudeClient(
        cfg({ capabilities: { structuredOutputs: false, strictTools: false, tokenCounting: false } }),
      ),
    ).toThrow(/structured outputs/i);
  });

  it("blocks over-budget calls before the transport runs", async () => {
    let called = 0;
    const client = createClaudeClient(
      cfg(),
      createMockTransport(() => {
        called += 1;
        return jsonResponse("claude-haiku-5-5", { idea: "x" });
      }),
    );
    await expect(
      client.complete(
        { model: models.script, system: "s".repeat(8000), user: "u".repeat(8000), maxTokens: 8000, outputSchema: schema },
        { spentUsd: 0.99, budgetUsd: 1 },
      ),
    ).rejects.toMatchObject({ code: "budget_exceeded" });
    expect(called).toBe(0);
  });

  it("retries 429 then succeeds", async () => {
    let n = 0;
    const client = createClaudeClient(
      cfg(),
      createMockTransport(() => {
        n += 1;
        if (n === 1) throw new ClaudeError("rate_limit", "429", true, 429);
        return jsonResponse("claude-haiku-5-5", { idea: "after-retry" });
      }),
    );
    const res = await client.complete({ model: models.brief, system: "s", user: "u", outputSchema: schema });
    expect(JSON.parse(res.text).idea).toBe("after-retry");
    expect(n).toBe(2);
  });

  it("does not retry authentication errors", async () => {
    let n = 0;
    const client = createClaudeClient(
      cfg(),
      createMockTransport(() => {
        n += 1;
        throw new ClaudeError("authentication", "401", false, 401);
      }),
    );
    await expect(client.complete({ model: models.brief, system: "s", user: "u" })).rejects.toMatchObject({
      code: "authentication",
    });
    expect(n).toBe(1);
  });

  it("maps timeout from abort", async () => {
    const client = createClaudeClient(
      cfg(),
      createMockTransport(async () => {
        const err = new Error("timeout");
        err.name = "AbortError";
        throw err;
      }),
    );
    await expect(client.complete({ model: models.brief, system: "s", user: "u" })).rejects.toMatchObject({
      code: "timeout",
    });
  });

  it("rejects non-JSON when a schema was requested", async () => {
    const client = createClaudeClient(
      cfg(),
      createMockTransport(
        () =>
          ({
            id: "x",
            model: "claude-haiku-5-5",
            text: "not json",
            stopReason: "end_turn",
            usage: { inputTokens: 1, outputTokens: 1 },
            toolCalls: [],
            cached: false,
          }) satisfies ClaudeResponse,
      ),
    );
    await expect(
      client.complete({ model: models.brief, system: "s", user: "u", outputSchema: schema } satisfies ClaudeRequest),
    ).rejects.toMatchObject({ code: "invalid_structured_output" });
  });
});
