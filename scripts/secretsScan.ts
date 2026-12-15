export interface SecretFinding {
  rule: string;
  line: number;
  excerpt: string;
}

const RULES: Array<{ rule: string; re: RegExp }> = [
  { rule: "anthropic-key", re: /sk-ant-[A-Za-z0-9_-]{20,}/ },
  { rule: "openai-style-key", re: /\bsk-[A-Za-z0-9]{32,}\b/ },
  { rule: "aws-access-key", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { rule: "private-key-block", re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/ },
  { rule: "github-token", re: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/ },
  { rule: "hardcoded-api-key", re: /api[_-]?key["']?\s*[:=]\s*["'][A-Za-z0-9_-]{24,}["']/i },
];

/** Scan one text for secret-looking strings. Excerpts are masked so the report never leaks the value. */
export function scanText(text: string): SecretFinding[] {
  const out: SecretFinding[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    for (const { rule, re } of RULES) {
      const m = re.exec(line);
      if (m) out.push({ rule, line: i + 1, excerpt: `${m[0].slice(0, 6)}…(${m[0].length} chars)` });
    }
  });
  return out;
}
