import { afterEach, describe, expect, it } from "vitest";
import { createFetchTransport } from "./fetch-transport.js";
import type { ClaudeEndpointConfig } from "./types.js";

const KEY_ENV = "CW_TEST_ANTHROPIC_KEY";

const cfg: ClaudeEndpointConfig = {
  provider: "anthropic",
  baseUrl: "https://api.anthropic.com",
  apiKeyEnv: KEY_ENV,
  anthropicVersion: "2023-06-01",
  timeoutMs: 200,
  models: {
    brief: "claude-haiku-5-5",
    research: "claude-haiku-5-5",
    script: "claude-sonnet-5-5",
    narrationPlan: "claude-haiku-5-5",
    storyboard: "claude-sonnet-5-5",
    visionQc: "claude-haiku-5-5",
    escalation: "claude-opus-5-5",
    economical: "claude-haiku-5-5",
    creative: "claude-sonnet-5-5",
  },
};

afterEach(() => {
  delete process.env[KEY_ENV];
});

describe("fetch transport", () => {
  it("fails closed with no key and does not fetch", async () => {
    delete process.env[KEY_ENV];
    let fetched = 0;
    const tx = createFetchTransport(cfg, async () => {
      fetched += 1;
      return new Response("nope");
    });
    await expect(tx.messages({ model: "claude-haiku-5-5", system: "s", user: "u" })).rejects.toMatchObject({
      code: "configuration",
    });
    expect(fetched).toBe(0);
  });

  it("maps 500 to provider_unavailable", async () => {
    process.env[KEY_ENV] = "test-key";
    const tx = createFetchTransport(cfg, async () => new Response("down", { status: 500, headers: { "request-id": "r1" } }));
    await expect(tx.messages({ model: "claude-haiku-5-5", system: "s", user: "u" })).rejects.toMatchObject({
      code: "provider_unavailable",
      status: 500,
    });
  });

  it("maps network failure to retryable provider_unavailable", async () => {
    process.env[KEY_ENV] = "test-key";
    const tx = createFetchTransport(cfg, async () => {
      throw new TypeError("network disconnect");
    });
    await expect(tx.messages({ model: "claude-haiku-5-5", system: "s", user: "u" })).rejects.toMatchObject({
      code: "provider_unavailable",
      retryable: true,
    });
  });
});
