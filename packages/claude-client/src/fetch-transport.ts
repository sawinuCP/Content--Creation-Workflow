import { ClaudeError, errorFromAbort, errorFromHttpStatus } from "./errors.js";
import type { ClaudeEndpointConfig, ClaudeRequest, ClaudeResponse, ClaudeTransport, CountTokensResult } from "./types.js";

function apiKey(cfg: ClaudeEndpointConfig): string {
  const key = process.env[cfg.apiKeyEnv];
  if (!key) {
    throw new ClaudeError("configuration", `${cfg.apiKeyEnv} is not set. No inference was attempted and no project files were mutated.`, false);
  }
  return key;
}

function withTimeout(signal: AbortSignal | undefined, timeoutMs: number): { signal: AbortSignal; cancelTimer: () => void } {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new Error("timeout")), timeoutMs);
  const onAbort = () => ctrl.abort(signal?.reason);
  signal?.addEventListener("abort", onAbort);
  return {
    signal: ctrl.signal,
    cancelTimer: () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    },
  };
}

function extractText(content: unknown): { text: string; toolCalls: ClaudeResponse["toolCalls"]; stopRefusal: boolean } {
  if (!Array.isArray(content)) {
    return { text: typeof content === "string" ? content : "", toolCalls: [], stopRefusal: false };
  }
  const toolCalls: ClaudeResponse["toolCalls"] = [];
  const texts: string[] = [];
  let stopRefusal = false;
  for (const block of content) {
    if (!block || typeof block !== "object") continue;
    const b = block as Record<string, unknown>;
    if (b.type === "text" && typeof b.text === "string") texts.push(b.text);
    if (b.type === "tool_use") {
      toolCalls.push({
        name: String(b.name),
        arguments: (b.input as Record<string, unknown>) ?? {},
        id: typeof b.id === "string" ? b.id : undefined,
      });
    }
    if (b.type === "refusal") stopRefusal = true;
  }
  return { text: texts.join("\n"), toolCalls, stopRefusal };
}

export function createFetchTransport(cfg: ClaudeEndpointConfig, fetchImpl: typeof fetch = fetch): ClaudeTransport {
  async function post(path: string, body: unknown, signal: AbortSignal): Promise<{ json: Record<string, unknown>; requestId?: string }> {
    let res: Response;
    try {
      res = await fetchImpl(`${cfg.baseUrl.replace(/\/$/, "")}${path}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey(cfg),
          "anthropic-version": cfg.anthropicVersion,
        },
        body: JSON.stringify(body),
        signal,
      });
    } catch (err) {
      if (err instanceof ClaudeError) throw err;
      throw errorFromAbort(err);
    }
    const requestId = res.headers.get("request-id") ?? undefined;
    const raw = await res.text();
    if (!res.ok) {
      throw errorFromHttpStatus(res.status, raw.slice(0, 500), requestId);
    }
    return { json: JSON.parse(raw) as Record<string, unknown>, requestId };
  }

  return {
    async messages(req: ClaudeRequest): Promise<ClaudeResponse> {
      const { signal, cancelTimer } = withTimeout(req.signal, cfg.timeoutMs);
      try {
        const systemBlock: Record<string, unknown> = { type: "text", text: req.system };
        if (req.enablePromptCache) {
          systemBlock.cache_control = { type: "ephemeral" };
        }
        const body: Record<string, unknown> = {
          model: req.model,
          max_tokens: req.maxTokens ?? 4096,
          system: [systemBlock],
          messages: [{ role: "user", content: req.user }],
        };
        if (req.outputSchema) {
          body.output_config = {
            format: {
              type: "json_schema",
              schema: req.outputSchema,
            },
          };
        }
        if (req.tools?.length) {
          body.tools = req.tools.map((t) => ({ ...t, strict: t.strict ?? true }));
        }
        const { json, requestId } = await post("/v1/messages", body, signal);
        const parsed = extractText(json.content);
        if (parsed.stopRefusal || json.stop_reason === "refusal") {
          throw new ClaudeError("refusal", "Claude refused the request", false, undefined, requestId);
        }
        const usageRaw = (json.usage ?? {}) as Record<string, number>;
        return {
          id: String(json.id ?? requestId ?? "unknown"),
          model: String(json.model ?? req.model),
          text: parsed.text,
          stopReason: String(json.stop_reason ?? "end_turn"),
          usage: {
            inputTokens: usageRaw.input_tokens ?? 0,
            outputTokens: usageRaw.output_tokens ?? 0,
            cacheReadTokens: usageRaw.cache_read_input_tokens ?? 0,
            cacheCreationTokens: usageRaw.cache_creation_input_tokens ?? 0,
          },
          toolCalls: parsed.toolCalls,
          cached: (usageRaw.cache_read_input_tokens ?? 0) > 0,
        };
      } finally {
        cancelTimer();
      }
    },

    async countTokens(req): Promise<CountTokensResult> {
      const { signal, cancelTimer } = withTimeout(undefined, cfg.timeoutMs);
      try {
        const { json } = await post(
          "/v1/messages/count_tokens",
          {
            model: req.model,
            system: req.system,
            messages: [{ role: "user", content: req.user }],
            tools: req.tools,
          },
          signal,
        );
        return { inputTokens: Number(json.input_tokens ?? 0) };
      } finally {
        cancelTimer();
      }
    },
  };
}
