import type {
  Claim,
  ClaimApproval,
  ClaimLedger,
  FormatId,
  RiskFinding,
  RiskReport,
} from "@content-workflow/domain-schemas";
import type { FormatConfig, SafeZones, ThemeConfig } from "./config.js";
import { CANVAS } from "./config.js";
import { contrastRatio } from "./color.js";

export const FIXTURE_WATERMARK = "FIXTURE: DO NOT PUBLISH";

export function finding(
  code: string,
  message: string,
  severity: RiskFinding["severity"] = "error",
  extra?: Partial<RiskFinding>,
): RiskFinding {
  return { code, severity, message, ...extra };
}

export function toRiskReport(findings: RiskFinding[]): RiskReport {
  return {
    schemaVersion: "1.0",
    passed: !findings.some((f) => f.severity === "error"),
    findings,
  };
}

export function hasErrors(findings: RiskFinding[]): boolean {
  return findings.some((f) => f.severity === "error");
}

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function normalizeNumberToken(raw: string): number {
  return Number.parseFloat(raw.replace(/[$,%]/g, "").replace(/,/g, ""));
}

/** A number derived from ledger inputs, e.g. 81 from `100-19`. */
export type DerivedNumber = { result: number; expression: string; inputs: number[] };

/**
 * Tiny safe evaluator for constant arithmetic (+ - * / parentheses). No eval.
 * Returns null for anything it cannot parse or a division by zero.
 */
export function evaluateExpression(expression: string): number | null {
  const s = expression.replace(/\s+/g, "");
  let i = 0;
  const peek = () => s[i];
  function expr(): number | null {
    let value = term();
    if (value === null) return null;
    while (peek() === "+" || peek() === "-") {
      const op = s[i];
      i += 1;
      const right = term();
      if (right === null) return null;
      value = op === "+" ? value + right : value - right;
    }
    return value;
  }
  function term(): number | null {
    let value = factor();
    if (value === null) return null;
    while (peek() === "*" || peek() === "/") {
      const op = s[i];
      i += 1;
      const right = factor();
      if (right === null) return null;
      if (op === "/" && right === 0) return null;
      value = op === "*" ? value * right : value / right;
    }
    return value;
  }
  function factor(): number | null {
    if (peek() === "(") {
      i += 1;
      const value = expr();
      if (value === null || peek() !== ")") return null;
      i += 1;
      return value;
    }
    if (peek() === "-") {
      i += 1;
      const value = factor();
      return value === null ? null : -value;
    }
    const match = /^\d+(?:\.\d+)?/.exec(s.slice(i));
    if (!match) return null;
    i += match[0].length;
    return Number(match[0]);
  }
  const value = expr();
  return value !== null && i === s.length ? value : null;
}

function allowedNumber(allowed: Set<number>, value: number): boolean {
  return [...allowed].some((n) => Math.abs(n - value) < 1e-9);
}

/**
 * Validate derived-number declarations: every input must be in the ledger and
 * the stored expression must produce the stated result.
 */
export function derivedNumberGuard(derived: DerivedNumber[], claims: Claim[]): RiskFinding[] {
  const ledgerNumbers = new Set<number>();
  for (const claim of claims) for (const n of claim.numbers ?? []) ledgerNumbers.add(Number(n));
  const findings: RiskFinding[] = [];
  for (const d of derived) {
    const value = evaluateExpression(d.expression);
    if (value === null || Math.abs(value - d.result) > 1e-9) {
      findings.push(
        finding("DERIVED_FORMULA", `Derived number ${d.result} does not match expression "${d.expression}".`, "error"),
      );
    }
    for (const input of d.inputs) {
      if (!allowedNumber(ledgerNumbers, input)) {
        findings.push(
          finding("DERIVED_INPUT", `Derived number ${d.result} uses input ${input} that is not in the claim ledger.`, "error"),
        );
      }
    }
  }
  return findings;
}

/**
 * Every number spoken in the script must exist in the approved claim ledger.
 * Years are allowed by default because they are labels, not statistics.
 */
export function numberGuard(
  spokenText: string,
  claims: Claim[],
  opts: { allowYears?: boolean; allowClaimTextNumbers?: boolean; derived?: DerivedNumber[] } = {},
): RiskFinding[] {
  const allowYears = opts.allowYears ?? true;
  const allowed = new Set<number>();
  for (const claim of claims) {
    for (const n of claim.numbers ?? []) allowed.add(Number(n));
  }
  if (opts.allowClaimTextNumbers) {
    for (const claim of claims) {
      for (const match of claim.text.matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
        allowed.add(normalizeNumberToken(match[0]));
      }
    }
  }
  const findings: RiskFinding[] = [];
  const tokens = spokenText.match(/(?:\$)?\d[\d,]*(?:\.\d+)?%?/g) ?? [];
  for (const token of tokens) {
    const value = normalizeNumberToken(token);
    if (!Number.isFinite(value)) continue;
    if (allowYears && Number.isInteger(value) && value >= 1900 && value <= 2099) continue;
    const matched = allowedNumber(allowed, value);
    // A derived number is allowed only when every input is in the ledger and
    // the stored formula evaluates to the spoken number (e.g. 81 = 100-19).
    const viaDerived = (opts.derived ?? []).some((d) => {
      const evaluated = evaluateExpression(d.expression);
      return (
        Math.abs(d.result - value) < 1e-9 &&
        d.inputs.every((input) => allowedNumber(allowed, input)) &&
        evaluated !== null &&
        Math.abs(evaluated - d.result) < 1e-9
      );
    });
    if (!matched && !viaDerived) {
      findings.push(
        finding(
          "NUMBER_UNSOURCED",
          `Number "${token}" does not appear in the approved claim ledger.`,
          "error",
        ),
      );
    }
  }
  return findings;
}

export function claimUseGuard(opts: {
  scriptClaims: Array<{ claimId: string; text: string }>;
  ledger: ClaimLedger;
  approval: ClaimApproval | null;
  ledgerSha256?: string;
}): RiskFinding[] {
  const { scriptClaims, ledger, approval, ledgerSha256 } = opts;
  const findings: RiskFinding[] = [];
  const byId = new Map(ledger.claims.map((c) => [c.id, c]));
  const decided = new Map((approval?.decisions ?? []).map((d) => [d.claimId, d]));

  if (!approval) {
    findings.push(finding("CLAIM_NOT_APPROVED", "Gate 0 approval is missing; claims are not verified.", "error"));
  } else {
    if (ledgerSha256 && approval.claimLedgerSha256 !== ledgerSha256) {
      findings.push(
        finding("CLAIM_APPROVAL_HASH", "Claim ledger changed after gate 0 approval; re-approve the ledger.", "error"),
      );
    }
    if (approval.decisions.length === 0) {
      findings.push(finding("CLAIM_APPROVAL_EMPTY", "Gate 0 approval has no per-claim decisions.", "error"));
    }
  }

  for (const use of scriptClaims) {
    const claim = byId.get(use.claimId);
    if (!claim) {
      findings.push(
        finding("CLAIM_UNKNOWN", `Script references unknown claim "${use.claimId}".`, "error", { claimId: use.claimId }),
      );
      continue;
    }
    const decision = decided.get(claim.id);
    if (approval && !decision) {
      findings.push(
        finding("CLAIM_UNDECIDED", `Claim "${claim.id}" has no gate 0 decision.`, "error", { claimId: claim.id }),
      );
    }
    if (decision?.decision === "removed" || claim.status === "removed") {
      findings.push(
        finding("CLAIM_REMOVED", `Claim "${claim.id}" was removed but the script still uses it.`, "error", {
          claimId: claim.id,
        }),
      );
    }
    if (claim.status === "unverified") {
      findings.push(
        finding("CLAIM_UNVERIFIED", `Claim "${claim.id}" is still unverified.`, "error", { claimId: claim.id }),
      );
    }
    if ((claim.kind === "statistic" || claim.kind === "causal" || claim.kind === "prediction") && claim.sources.length === 0) {
      findings.push(
        finding("CLAIM_UNSOURCED", `Claim "${claim.id}" needs at least one source.`, "error", { claimId: claim.id }),
      );
    }
    if (claim.numbers.length > 0 && claim.sources.length === 0) {
      findings.push(
        finding("CLAIM_NUMBER_UNSOURCED", `Claim "${claim.id}" contains numbers but has no source.`, "error", {
          claimId: claim.id,
        }),
      );
    }
  }

  const usedIds = new Set(scriptClaims.map((c) => c.claimId));
  for (const claim of ledger.claims) {
    if (claim.status === "supported" && claim.numbers.length > 0 && !usedIds.has(claim.id) && claim.usedInScript) {
      findings.push(
        finding("CLAIM_MARKED_UNUSED", `Claim "${claim.id}" is marked used but absent from the script.`, "warning", {
          claimId: claim.id,
        }),
      );
    }
    if (claim.status === "contested") {
      findings.push(
        finding("CLAIM_CONTESTED", `Claim "${claim.id}" is contested; label it or remove it.`, "warning", {
          claimId: claim.id,
        }),
      );
    }
    if (claim.risk === "high" && !decided.has(claim.id)) {
      findings.push(
        finding("CLAIM_HIGH_RISK", `High-risk claim "${claim.id}" needs an explicit gate 0 decision.`, "error", {
          claimId: claim.id,
        }),
      );
    }
  }
  return findings;
}

const PERSONAL_ADVICE: Array<{ code: string; re: RegExp; label: string }> = [
  {
    code: "ADVICE_FINANCIAL",
    label: "personalized financial advice",
    re: /\b(you should|you need to|you must|i recommend|my advice is|i'd suggest|you'd better)\b[^.!?]{0,80}\b(buy|sell|invest|short|leverage|borrow|refinance|put your (money|savings)|take out a loan|buy bitcoin|buy stocks)\b/i,
  },
  {
    code: "ADVICE_LEGAL",
    label: "personalized legal advice",
    re: /\b(you should|you need to|you must|i recommend|my advice is|you'd better)\b[^.!?]{0,80}\b(sue|file a lawsuit|take legal action|you have a case)\b/i,
  },
  {
    code: "ADVICE_CAREER",
    label: "personalized career advice",
    re: /\b(you should|you need to|you must|i recommend|my advice is|you'd better)\b[^.!?]{0,80}\b(quit your job|leave your job|ask for a raise|demand a promotion|resign tomorrow)\b/i,
  },
];

const UNSOURCED_ATTRIBUTION =
  /\b(experts say|studies show|research shows|scientists say|the data proves|data proves|everyone knows|it is obvious)\b/i;

const ABSOLUTE_CERTAINTY =
  /\b(guaranteed|guarantee|risk-free|can't lose|cannot lose|never fails|100% safe|no downside)\b/i;

const POLITICAL_FRAME =
  /\b(radical left|radical right|the left wants|the right wants|vote for|election was stolen|traitor|enemy of the people)\b/i;

const CLICKBAIT =
  /\b(you won't believe|shocking|they don't want you to know|what happened next|gone wrong)\b/i;

const CAUSAL_OVERREACH = /\bAI\s+(caused|is responsible for|destroyed|killed|took)\b/i;

export function wordingGuard(text: string): RiskFinding[] {
  const findings: RiskFinding[] = [];
  for (const rule of PERSONAL_ADVICE) {
    if (rule.re.test(text)) {
      findings.push(
        finding(rule.code, `Looks like ${rule.label}; the channel explains tradeoffs, not personal instructions.`),
      );
    }
  }
  if (UNSOURCED_ATTRIBUTION.test(text)) {
    findings.push(
      finding("WORDING_UNSOURCED_ATTRIBUTION", "Attribution without a named source. Name the source or remove the claim."),
    );
  }
  if (ABSOLUTE_CERTAINTY.test(text)) {
    findings.push(finding("WORDING_ABSOLUTE", "Absolute certainty language is not supportable.", "error"));
  }
  if (POLITICAL_FRAME.test(text)) {
    findings.push(finding("WORDING_PARTISAN", "Partisan framing is outside the channel brief.", "error"));
  }
  if (CLICKBAIT.test(text)) {
    findings.push(finding("WORDING_CLICKBAIT", "Clickbait phrasing is outside the channel voice.", "warning"));
  }
  if (CAUSAL_OVERREACH.test(text)) {
    findings.push(
      finding(
        "WORDING_CAUSAL_OVERREACH",
        'Say the employer attributed the outcome; do not state "AI caused" it.',
      ),
    );
  }
  return findings;
}

export type JokeLine = { id: string; text: string };

/** Humour must stay at or below maxRatio (default 20%) of spoken words. */
export function humourGuard(spokenText: string, jokes: JokeLine[] = [], maxRatio = 0.2): RiskFinding[] {
  const spoken = wordCount(spokenText);
  const jokeWords = jokes.reduce((sum, joke) => sum + wordCount(joke.text), 0);
  if (spoken === 0) {
    return jokes.length > 0 ? [finding("HUMOUR_RATIO", "Cannot measure the joke ratio with empty spoken text.")] : [];
  }
  const ratio = jokeWords / spoken;
  if (ratio > maxRatio + 1e-9) {
    return [
      finding(
        "HUMOUR_RATIO",
        `Jokes are ${Math.round(ratio * 100)}% of spoken words; the maximum is ${Math.round(maxRatio * 100)}%.`,
      ),
    ];
  }
  return [];
}

export type WordingSurfaces = { script?: string; captions?: string[]; onScreen?: string[] };

/** The same wording rules apply to the script, captions, and on-screen text. */
export function wordingLadder(surfaces: WordingSurfaces): RiskFinding[] {
  const findings: RiskFinding[] = [];
  if (surfaces.script) findings.push(...wordingGuard(surfaces.script));
  for (const caption of surfaces.captions ?? []) findings.push(...wordingGuard(caption));
  for (const onScreen of surfaces.onScreen ?? []) findings.push(...wordingGuard(onScreen));
  return findings;
}

export function bannedPhraseGuard(text: string, bannedPhrases: string[]): RiskFinding[] {
  const haystack = text.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ");
  const findings: RiskFinding[] = [];
  for (const phrase of bannedPhrases) {
    const needle = phrase.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
    if (!needle) continue;
    if (haystack.includes(needle)) {
      findings.push(finding("BANNED_PHRASE", `Banned phrase: "${phrase}".`, "error"));
    }
  }
  return findings;
}

/**
 * Speed check. `durationMs` should be the measured narration when available,
 * otherwise the planned duration. Both WPM and format duration are checked.
 */
export function wpmGuard(
  spokenText: string,
  durationMs: number,
  format: FormatConfig,
): RiskFinding[] {
  const words = wordCount(spokenText);
  const findings: RiskFinding[] = [];
  if (words === 0) return [finding("WPM_EMPTY", "Script has no spoken words.")];
  if (!(durationMs > 0)) return [finding("WPM_DURATION", "Duration must be positive.")];
  const wpm = words / (durationMs / 60_000);
  if (wpm < format.wpm.min || wpm > format.wpm.max) {
    findings.push(
      finding(
        "WPM_OUT_OF_RANGE",
        `Narration runs at ${wpm.toFixed(1)} wpm; ${format.label} allows ${format.wpm.min}-${format.wpm.max}.`,
      ),
    );
  }
  if (durationMs < format.minDurationMs || durationMs > format.maxDurationMs) {
    findings.push(
      finding(
        "DURATION_OUT_OF_RANGE",
        `${(durationMs / 1000).toFixed(1)}s is outside ${format.label} ${(format.minDurationMs / 1000).toFixed(0)}-${(format.maxDurationMs / 1000).toFixed(0)}s.`,
      ),
    );
  }
  return findings;
}

export type VariationEntry = {
  format: FormatId;
  hookLayout: string;
  chartType?: string;
};

function trailingCount<T>(items: T[], predicate: (item: T) => boolean): number {
  let count = 0;
  for (let i = items.length - 1; i >= 0; i--) {
    if (!predicate(items[i])) break;
    count++;
  }
  return count;
}

export function variationGuard(
  history: VariationEntry[],
  candidate: VariationEntry,
  limits: { maxSameFormatInARow: number; maxSameHookLayoutInARow: number; maxSameChartTypeInARow: number },
): RiskFinding[] {
  const findings: RiskFinding[] = [];
  const sameFormat = trailingCount(history, (e) => e.format === candidate.format);
  if (sameFormat >= limits.maxSameFormatInARow) {
    findings.push(
      finding(
        "VARIATION_FORMAT",
        `${candidate.format} would appear ${sameFormat + 1} times in a row; limit is ${limits.maxSameFormatInARow}.`,
      ),
    );
  }
  const sameHook = trailingCount(history, (e) => e.hookLayout === candidate.hookLayout);
  if (sameHook >= limits.maxSameHookLayoutInARow) {
    findings.push(
      finding("VARIATION_HOOK", `Hook layout "${candidate.hookLayout}" repeats too often.`, "error"),
    );
  }
  if (candidate.chartType) {
    const sameChart = trailingCount(history, (e) => e.chartType === candidate.chartType);
    if (sameChart >= limits.maxSameChartTypeInARow) {
      findings.push(
        finding("VARIATION_CHART", `Chart type "${candidate.chartType}" repeats too often.`, "error"),
      );
    }
  }
  return findings;
}

export type LayoutBox = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  role?: "hook" | "body" | "caption" | "source" | "safe-area";
};

export type { SafeZones };

export function contentBox(zones: SafeZones, canvas = CANVAS): LayoutBox {
  return {
    id: "content",
    x: zones.leftPx,
    y: zones.topPx,
    width: canvas.width - zones.leftPx - zones.rightPx,
    height: canvas.height - zones.topPx - zones.bottomPx,
    role: "safe-area",
  };
}

export function safeZoneValidator(
  boxes: LayoutBox[],
  zones: SafeZones,
  canvas = CANVAS,
): RiskFinding[] {
  const content = contentBox(zones, canvas);
  const findings: RiskFinding[] = [];
  for (const box of boxes) {
    if (box.width <= 0 || box.height <= 0) {
      findings.push(finding("SAFE_ZONE_SIZE", `Box "${box.id}" has no area.`, "error", { artifact: box.id }));
    }
    const right = box.x + box.width;
    const bottom = box.y + box.height;
    if (box.x < content.x || box.y < content.y || right > content.x + content.width || bottom > content.y + content.height) {
      findings.push(
        finding(
          "SAFE_ZONE_VIOLATION",
          `Box "${box.id}" leaves the safe area (${content.x},${content.y} → ${content.x + content.width},${content.y + content.height}).`,
          "error",
          { artifact: box.id },
        ),
      );
    }
    if (box.role === "caption" && bottom > canvas.height - zones.bottomPx) {
      findings.push(finding("SAFE_ZONE_CAPTION", `Caption "${box.id}" sits in the platform action bar.`, "error", { artifact: box.id }));
    }
  }
  return findings;
}

export type ContrastPair = { id: string; fg: string; bg: string; min?: number };

export function contrastValidator(
  pairs: ContrastPair[],
  palette: Record<string, string> = {},
): RiskFinding[] {
  const findings: RiskFinding[] = [];
  for (const pair of pairs) {
    const fg = palette[pair.fg] ?? pair.fg;
    const bg = palette[pair.bg] ?? pair.bg;
    let ratio: number;
    try {
      ratio = contrastRatio(fg, bg);
    } catch {
      findings.push(finding("CONTRAST_COLOR", `Pair "${pair.id}" has an invalid colour.`, "error", { artifact: pair.id }));
      continue;
    }
    const min = pair.min ?? 4.5;
    if (ratio < min) {
      findings.push(
        finding(
          "CONTRAST_LOW",
          `Pair "${pair.id}" is ${ratio}:1, below ${min}:1.`,
          "error",
          { artifact: pair.id },
        ),
      );
    }
  }
  return findings;
}

export type SourceCardUse = { claimId: string; sourceId: string; durationMs: number };

export function sourceCardGuard(opts: {
  claims: Claim[];
  usedClaimIds: string[];
  sourceCards: SourceCardUse[];
  minimumMs: number;
}): RiskFinding[] {
  const { claims, usedClaimIds, sourceCards, minimumMs } = opts;
  const findings: RiskFinding[] = [];
  const byId = new Map(claims.map((c) => [c.id, c]));
  for (const id of usedClaimIds) {
    const claim = byId.get(id);
    if (!claim) {
      findings.push(finding("SOURCE_CARD_UNKNOWN_CLAIM", `Source card refers to unknown claim "${id}".`, "error", { claimId: id }));
      continue;
    }
    const needsCard = claim.numbers.length > 0 || claim.kind === "statistic";
    if (!needsCard) continue;
    const cards = sourceCards.filter((c) => c.claimId === id);
    if (cards.length === 0) {
      findings.push(
        finding("SOURCE_CARD_MISSING", `Number claim "${id}" needs an on-screen source card.`, "error", { claimId: id }),
      );
      continue;
    }
    for (const card of cards) {
      const sourceIds = new Set(claim.sources.map((s) => s.sourceId));
      if (!sourceIds.has(card.sourceId)) {
        findings.push(
          finding("SOURCE_CARD_SOURCE", `Source card for "${id}" cites "${card.sourceId}", not in the claim sources.`, "error", {
            claimId: id,
          }),
        );
      }
      if (card.durationMs < minimumMs) {
        findings.push(
          finding(
            "SOURCE_CARD_DURATION",
            `Source card for "${id}" shows ${card.durationMs}ms; minimum is ${minimumMs}ms.`,
            "error",
            { claimId: id },
          ),
        );
      }
    }
  }
  return findings;
}

export type DisclosureDecision = {
  labels: string[];
  blocked: boolean;
  findings: RiskFinding[];
};

export function disclosureDecision(opts: {
  text: string;
  hasNumbers: boolean;
  syntheticVoice: boolean;
  aiAssisted: boolean;
  sponsored: boolean;
  labels: { aiAssistance: string; syntheticVoice: string; sponsorship: string };
}): DisclosureDecision {
  const findings = wordingGuard(opts.text).filter((f) => f.code.startsWith("ADVICE_"));
  const labels: string[] = [];
  if (opts.aiAssisted) labels.push(opts.labels.aiAssistance);
  if (opts.syntheticVoice) labels.push(opts.labels.syntheticVoice);
  if (opts.sponsored) labels.push(opts.labels.sponsorship);
  if (opts.hasNumbers) labels.push("Sources on screen.");
  return { labels: [...new Set(labels)], blocked: findings.some((f) => f.severity === "error"), findings };
}

export type FixtureGuardResult = {
  allowed: boolean;
  watermark: string | null;
  findings: RiskFinding[];
};

export function fixtureGuard(opts: {
  fixture: boolean;
  allowFixture?: boolean;
  artifacts?: string[];
}): FixtureGuardResult {
  if (!opts.fixture) return { allowed: true, watermark: null, findings: [] };
  const findings: RiskFinding[] = [];
  if (!opts.allowFixture) {
    findings.push(
      finding(
        "FIXTURE_PACKAGE_BLOCKED",
        `Fixture projects cannot be packaged without --allow-fixture. ${FIXTURE_WATERMARK}`,
        "error",
      ),
    );
  } else {
    findings.push(
      finding("FIXTURE_PACKAGE_ALLOWED", `Fixture package allowed by explicit override. ${FIXTURE_WATERMARK}`, "warning"),
    );
  }
  for (const artifact of opts.artifacts ?? []) {
    if (!artifact.includes(FIXTURE_WATERMARK)) {
      findings.push(
        finding("FIXTURE_WATERMARK_MISSING", `Fixture artifact is missing the visible watermark: ${artifact}`, "error"),
      );
    }
  }
  return { allowed: opts.allowFixture === true, watermark: FIXTURE_WATERMARK, findings };
}

/** Convenience: run all script-level guards with one call. */
export function runTextGuards(opts: {
  text: string;
  claims: Claim[];
  scriptClaims: ScriptClaimRef[];
  ledger: ClaimLedger;
  approval: ClaimApproval | null;
  format: FormatConfig;
  bannedPhrases: string[];
  durationMs: number;
  ledgerSha256?: string;
}): RiskFinding[] {
  return [
    ...numberGuard(opts.text, opts.claims),
    ...claimUseGuard({
      scriptClaims: opts.scriptClaims,
      ledger: opts.ledger,
      approval: opts.approval,
      ledgerSha256: opts.ledgerSha256,
    }),
    ...wordingGuard(opts.text),
    ...bannedPhraseGuard(opts.text, opts.bannedPhrases),
    ...wpmGuard(opts.text, opts.durationMs, opts.format),
  ];
}

export type ScriptClaimRef = { claimId: string; text: string };
