import { readFile } from "node:fs/promises";
import path from "node:path";
import { ClaudeError, errorFromAbort } from "./errors.js";
import { budgetExceeded, estimateCostUsd, heuristicInputTokens } from "./pricing.js";
import { createFetchTransport } from "./fetch-transport.js";
import type { ClaudeEndpointConfig, ClaudeRequest, ClaudeResponse, ClaudeTransport, ProviderCapabilities } from "./types.js";

const DEFAULT_CAPABILITIES: ProviderCapabilities = {
  structuredOutputs: true,
  strictTools: true,
  tokenCounting: true,
};

const MAX_RETRIES = 3;

export type ClaudeClient = {
  config: ClaudeEndpointConfig;
  complete(req: ClaudeRequest, opts?: { spentUsd?: number; budgetUsd?: number }): Promise<ClaudeResponse>;
  preflightTokens(req: Pick<ClaudeRequest, "model" | "system" | "user" | "tools">): Promise<number>;
};

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export function assertCapabilities(caps: ProviderCapabilities): void {
  if (!caps.structuredOutputs) {
    throw new ClaudeError(
      "capability_missing",
      "Provider does not support JSON-schema structured outputs. Refusing to run with unconstrained model text.",
      false,
    );
  }
}

export async function loadEndpointConfig(repoRoot: string): Promise<ClaudeEndpointConfig> {
  const raw = JSON.parse(await readFile(path.join(repoRoot, "config", "models.json"), "utf8")) as ClaudeEndpointConfig;
  return {
    ...raw,
    capabilities: raw.capabilities ?? DEFAULT_CAPABILITIES,
  };
}

export function createClaudeClient(
  config: ClaudeEndpointConfig,
  transport?: ClaudeTransport,
): ClaudeClient {
  const caps = config.capabilities ?? DEFAULT_CAPABILITIES;
  assertCapabilities(caps);
  const tx = transport ?? createFetchTransport(config);

  return {
    config,
    async preflightTokens(req) {
      if (tx.countTokens && caps.tokenCounting) {
        const counted = await tx.countTokens(req);
        return counted.inputTokens;
      }
      return heuristicInputTokens(`${req.system}\n${req.user}`);
    },
    async complete(req, opts) {
      assertCapabilities(caps);
      if (req.outputSchema && !caps.structuredOutputs) {
        throw new ClaudeError("capability_missing", "Structured output requested but provider lacks support", false);
      }
      const spent = opts?.spentUsd ?? 0;
      const cap = opts?.budgetUsd;
      if (cap !== undefined) {
        const inputTokens = await this.preflightTokens(req);
        const estimated = estimateCostUsd(req.model, { inputTokens, outputTokens: req.maxTokens ?? 1024 });
        if (spent + estimated > cap) {
          throw budgetExceeded(spent, estimated, cap);
        }
      }
      const enableCache = req.enablePromptCache ?? heuristicInputTokens(req.system) >= 1024;
      const payload: ClaudeRequest = { ...req, enablePromptCache: enableCache };

      let last: unknown;
      for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        try {
          const response = await tx.messages(payload);
          if (req.outputSchema && response.toolCalls.length === 0) {
            try {
              JSON.parse(response.text);
            } catch {
              throw new ClaudeError("invalid_structured_output", "Model returned non-JSON content", false, undefined, response.id);
            }
          }
          return response;
        } catch (err) {
          const mapped = err instanceof ClaudeError ? err : errorFromAbort(err);
          last = mapped;
          if (mapped.retryable && attempt < MAX_RETRIES) {
            await sleep(50 * 2 ** attempt);
            continue;
          }
          throw mapped;
        }
      }
      throw last;
    },
  };
}
