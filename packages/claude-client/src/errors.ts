export type ClaudeErrorCode =
  | "authentication"
  | "rate_limit"
  | "timeout"
  | "provider_unavailable"
  | "refusal"
  | "invalid_structured_output"
  | "semantic_validation"
  | "budget_exceeded"
  | "cancelled"
  | "capability_missing"
  | "tool_not_allowed"
  | "replay_missing"
  | "replay_invalid"
  | "configuration";

export class ClaudeError extends Error {
  constructor(
    public readonly code: ClaudeErrorCode,
    message: string,
    public readonly retryable = false,
    public readonly status?: number,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = "ClaudeError";
  }
}

export function errorFromHttpStatus(status: number, body: string, requestId?: string): ClaudeError {
  if (status === 401 || status === 403) {
    return new ClaudeError("authentication", `Claude authentication failed (${status}). ${body}`, false, status, requestId);
  }
  if (status === 429) {
    return new ClaudeError("rate_limit", `Claude rate limited. ${body}`, true, status, requestId);
  }
  if (status === 408) {
    return new ClaudeError("timeout", `Claude request timed out. ${body}`, true, status, requestId);
  }
  if (status >= 500) {
    return new ClaudeError("provider_unavailable", `Claude provider unavailable (${status}). ${body}`, true, status, requestId);
  }
  return new ClaudeError("provider_unavailable", `Claude HTTP ${status}. ${body}`, false, status, requestId);
}

export function errorFromAbort(err: unknown): ClaudeError {
  if (err instanceof Error && err.name === "AbortError") {
    const reason = String((err as Error & { cause?: { name?: string } }).cause ?? err.message);
    if (reason.toLowerCase().includes("timeout")) {
      return new ClaudeError("timeout", "Claude request exceeded timeoutMs", true);
    }
    return new ClaudeError("cancelled", "Claude request was cancelled. No further local execution.", false);
  }
  return new ClaudeError("provider_unavailable", err instanceof Error ? err.message : String(err), true);
}
