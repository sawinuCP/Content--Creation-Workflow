const KEY_LINE = /(?:ANTHROPIC_API_KEY|api[_-]?key|authorization)\s*[=:]\s*\S+/gi;
const SK_ANT = /sk-ant-[a-zA-Z0-9_-]+/g;
const BEARER = /Bearer\s+[a-zA-Z0-9._-]+/gi;

export function redactSecrets(text: string): string {
  return text.replace(KEY_LINE, "[REDACTED_SECRET]").replace(SK_ANT, "sk-ant-[REDACTED]").replace(BEARER, "Bearer [REDACTED]");
}

export function containsSecret(text: string): boolean {
  return /sk-ant-(?!\[REDACTED\])[a-zA-Z0-9_-]+/i.test(text) || /ANTHROPIC_API_KEY\s*[=:]\s*(?!\[REDACTED\])\S+/i.test(text);
}
