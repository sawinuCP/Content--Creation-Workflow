import { ClaudeError } from "./errors.js";
import type { ClaudeRequest, ClaudeResponse, ClaudeTransport, CountTokensResult } from "./types.js";
import { heuristicInputTokens } from "./pricing.js";

export type MockHandler = (req: ClaudeRequest) => Promise<ClaudeResponse> | ClaudeResponse;

export function createMockTransport(handler: MockHandler): ClaudeTransport {
  return {
    async messages(req: ClaudeRequest): Promise<ClaudeResponse> {
      if (req.signal?.aborted) {
        throw new ClaudeError("cancelled", "Claude request was cancelled", false);
      }
      return handler(req);
    },
    async countTokens(req): Promise<CountTokensResult> {
      return { inputTokens: heuristicInputTokens(`${req.system}\n${req.user}`) };
    },
  };
}

export function jsonResponse(model: string, payload: unknown, extra?: Partial<ClaudeResponse>): ClaudeResponse {
  const text = JSON.stringify(payload);
  return {
    id: extra?.id ?? "msg_mock",
    model,
    text,
    stopReason: extra?.stopReason ?? "end_turn",
    usage: extra?.usage ?? { inputTokens: 200, outputTokens: 100, cacheReadTokens: 0 },
    toolCalls: extra?.toolCalls ?? [],
    cached: extra?.cached ?? false,
  };
}
