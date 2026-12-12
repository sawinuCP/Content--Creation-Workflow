import { describe, expect, it } from "vitest";
import type { Claim, ClaimApproval, ClaimLedger } from "@content-workflow/domain-schemas";
import type { FormatConfig } from "./config.js";
import {
  bannedPhraseGuard,
  claimUseGuard,
  contrastValidator,
  disclosureDecision,
  fixtureGuard,
  FIXTURE_WATERMARK,
  hasErrors,
  numberGuard,
  safeZoneValidator,
  sourceCardGuard,
  toRiskReport,
  variationGuard,
  wpmGuard,
  wordingGuard,
  type LayoutBox,
  type VariationEntry,
} from "./guards.js";

const format: FormatConfig = {
  label: "Decoder",
  description: "test",
  minDurationMs: 35000,
  maxDurationMs: 55000,
  targetDurationMs: 45000,
  wpm: { min: 145, max: 180 },
  targetScenes: { min: 5, max: 8 },
  hookMaxWords: 12,
  requiresSourceCard: true,
  chartRequired: true,
};

function words(n: number): string {
  return Array.from({ length: n }, (_, i) => `word${i}`).join(" ");
}

function source(id = "s1") {
  return { sourceId: id, title: "Report", publisher: "BLS", excerpt: "quoted", untrusted: true as const };
}

function claim(overrides: Partial<Claim> = {}): Claim {
  return {
    id: "c1",
    text: "Hiring rose 3.2 percent.",
    kind: "statistic",
    numbers: [3.2],
    sources: [source()],
    status: "supported",
    risk: "low",
    ...overrides,
  };
}

function ledger(claims: Claim[] = [claim()]): ClaimLedger {
  return { schemaVersion: "1.0", episodeId: "e1", title: "Test", fixture: true, createdAt: "2026-01-01T00:00:00.000Z", claims };
}

function approval(ids = ["c1"], sha = "sha"): ClaimApproval {
  return {
    schemaVersion: "1.0",
    gate: 0,
    claimLedgerSha256: sha,
    approvedAt: "2026-01-01T00:00:00.000Z",
    approvedBy: "local-user",
    decisions: ids.map((claimId) => ({ claimId, decision: "approved" as const })),
  };
}

describe("numberGuard", () => {
  const cases: Array<[string, string, Claim[], boolean]> = [
    ["exact statistic", "Hiring rose 3.2 percent.", [claim()], true],
    ["unsourced number", "Hiring rose 9.9 percent.", [claim()], false],
    ["comma number", "About 40,000 jobs were cut.", [claim({ numbers: [40000] })], true],
    ["currency", "Pay is $65,000.", [claim({ numbers: [65000] })], true],
    ["percent sign", "Only 12% saw a raise.", [claim({ numbers: [12] })], true],
    ["year allowed", "In 2026 the rule changed.", [claim({ numbers: [] })], true],
    ["year rejected when disabled", "In 2026 the rule changed.", [claim({ numbers: [] })], false],
    ["empty text", "No digits here.", [claim()], true],
    ["multiple numbers, one missing", "3.2 percent in 2027 and 8 percent.", [claim()], false],
  ];
  it.each(cases)("%s", (_name, text, claims, pass) => {
    const findings = numberGuard(text, claims, { allowYears: _name !== "year rejected when disabled" });
    expect(hasErrors(findings)).toBe(!pass);
  });
});

describe("claimUseGuard", () => {
  const base = { scriptClaims: [{ claimId: "c1", text: "Hiring rose 3.2 percent." }], ledger: ledger(), approval: approval(), ledgerSha256: "sha" };
  it("passes a verified, approved, sourced claim", () => {
    expect(claimUseGuard(base)).toEqual([]);
  });
  it("fails when gate 0 approval is missing", () => {
    expect(claimUseGuard({ ...base, approval: null }).map((f) => f.code)).toContain("CLAIM_NOT_APPROVED");
  });
  it("fails for an unknown claim id", () => {
    expect(claimUseGuard({ ...base, scriptClaims: [{ claimId: "zzz", text: "x" }] }).map((f) => f.code)).toContain("CLAIM_UNKNOWN");
  });
  it("fails for an unverified claim", () => {
    expect(claimUseGuard({ ...base, ledger: ledger([claim({ status: "unverified" })]) }).map((f) => f.code)).toContain(
      "CLAIM_UNVERIFIED",
    );
  });
  it("fails for a statistic with no source", () => {
    expect(claimUseGuard({ ...base, ledger: ledger([claim({ sources: [] })]) }).map((f) => f.code)).toContain(
      "CLAIM_UNSOURCED",
    );
  });
  it("fails when a removed claim is still used", () => {
    expect(claimUseGuard({ ...base, ledger: ledger([claim({ status: "removed" })]) }).map((f) => f.code)).toContain(
      "CLAIM_REMOVED",
    );
  });
  it("fails when the ledger changed after approval", () => {
    expect(claimUseGuard({ ...base, ledgerSha256: "different" }).map((f) => f.code)).toContain("CLAIM_APPROVAL_HASH");
  });
  it("fails when a claim has no human decision", () => {
    expect(claimUseGuard({ ...base, approval: approval([]) }).map((f) => f.code)).toContain("CLAIM_UNDECIDED");
  });
  it("requires an explicit decision for high-risk claims", () => {
    const high = ledger([claim({ risk: "high" })]);
    expect(
      claimUseGuard({ ...base, ledger: high, approval: approval([]) }).map((f) => f.code),
    ).toEqual(expect.arrayContaining(["CLAIM_UNDECIDED", "CLAIM_HIGH_RISK"]));
  });
  it("warns on contested claims", () => {
    expect(claimUseGuard({ ...base, ledger: ledger([claim({ status: "contested" })]) }).some((f) => f.code === "CLAIM_CONTESTED")).toBe(
      true,
    );
  });
});

describe("wordingGuard", () => {
  const cases: Array<[string, string, boolean]> = [
    ["clean explainer", "The company cut 400 jobs and cited automation.", true],
    ["guarantee", "This is a guaranteed path to a raise.", false],
    ["unsourced attribution", "Experts say the economy is fine.", false],
    ["financial advice", "You should buy stocks before the next earnings call.", false],
    ["legal advice", "You should sue your employer.", false],
    ["career advice", "You should quit your job tomorrow.", false],
    ["partisan frame", "The radical left wants this.", false],
    ["clickbait is a warning only", "You won't believe what happened next.", true],
    ["professional referral allowed", "You should check with a licensed advisor.", true],
  ];
  it.each(cases)("%s", (_name, text, passesErrors) => {
    expect(hasErrors(wordingGuard(text))).toBe(!passesErrors);
  });
});

describe("bannedPhraseGuard", () => {
  const phrases = ["in today's video", "game-changer", "let's dive in"];
  const cases: Array<[string, string, boolean]> = [
    ["no phrase", "The report is about pay.", true],
    ["exact", "in today's video we look at pay", false],
    ["case-insensitive", "This is a GAME-CHANGER.", false],
    ["extra whitespace", "let's   dive   in", false],
    ["partial word is fine", "The game changed.", true],
    ["multiple hits", "game-changer and let's dive in", false],
    ["empty phrase is ignored", "safe text", true],
    ["apostrophe variant", "in today’s video", false],
  ];
  it.each(cases)("%s", (_name, text, pass) => {
    expect(bannedPhraseGuard(text, _name === "empty phrase is ignored" ? [...phrases, ""] : phrases).length === 0).toBe(pass);
  });
});

describe("wpmGuard", () => {
  const cases: Array<[string, number, number, boolean]> = [
    ["target pace", 113, 45000, true],
    ["too slow", 100, 45000, false],
    ["too fast", 200, 45000, false],
    ["too short", 113, 30000, false],
    ["too long", 113, 60000, false],
    ["empty script", 0, 45000, false],
    ["zero duration", 113, 0, false],
    ["boundary max wpm", 135, 45000, true],
  ];
  it.each(cases)("%s", (_name, n, ms, pass) => {
    expect(hasErrors(wpmGuard(words(n), ms, format))).toBe(!pass);
  });
});

describe("variationGuard", () => {
  const limits = { maxSameFormatInARow: 2, maxSameHookLayoutInARow: 1, maxSameChartTypeInARow: 2 };
  const entry = (format: VariationEntry["format"], hookLayout = "statement", chartType?: string): VariationEntry => ({
    format,
    hookLayout,
    chartType,
  });
  const cases: Array<[string, VariationEntry[], VariationEntry, boolean]> = [
    ["first entry", [], entry("decoder"), true],
    ["one repeat allowed", [entry("decoder")], entry("decoder", "question"), true],
    ["third repeat blocked", [entry("decoder"), entry("decoder")], entry("decoder", "number"), false],
    ["different format", [entry("decoder"), entry("decoder")], entry("job_check", "number"), true],
    ["same hook blocked", [entry("decoder", "question")], entry("job_check", "question"), false],
    ["different hook", [entry("decoder", "question")], entry("job_check", "number"), true],
    ["third chart blocked", [entry("decoder", "a", "bar"), entry("job_check", "b", "bar")], entry("translator", "c", "bar"), false],
    ["different chart", [entry("decoder", "a", "bar")], entry("job_check", "b", "line"), true],
  ];
  it.each(cases)("%s", (_name, history, candidate, pass) => {
    expect(hasErrors(variationGuard(history, candidate, limits))).toBe(!pass);
  });
});

describe("safeZoneValidator", () => {
  const zones = { topPx: 220, bottomPx: 360, leftPx: 72, rightPx: 72, titleSafePx: 48 };
  const inside: LayoutBox = { id: "body", x: 72, y: 220, width: 936, height: 1000 };
  const cases: Array<[string, LayoutBox, boolean]> = [
    ["inside", inside, true],
    ["left", { ...inside, x: 0 }, false],
    ["right", { ...inside, width: 1200 }, false],
    ["top", { ...inside, y: 0 }, false],
    ["bottom", { ...inside, height: 2000 }, false],
    ["zero area", { ...inside, width: 0 }, false],
    ["caption in action bar", { id: "cap", x: 72, y: 1500, width: 936, height: 100, role: "caption" }, false],
    ["caption above bar", { id: "cap", x: 72, y: 1300, width: 936, height: 100, role: "caption" }, true],
  ];
  it.each(cases)("%s", (_name, box, pass) => {
    expect(hasErrors(safeZoneValidator([box], zones))).toBe(!pass);
  });
});

describe("contrastValidator", () => {
  const cases: Array<[string, Array<{ id: string; fg: string; bg: string; min?: number }>, boolean]> = [
    ["ink on paper", [{ id: "a", fg: "#121212", bg: "#F5F1E8" }], true],
    ["white on white", [{ id: "a", fg: "#FFFFFF", bg: "#FFFFFF" }], false],
    ["default 4.5", [{ id: "a", fg: "#8A8A8A", bg: "#FFFFFF", min: 4.5 }], false],
    ["palette key", [{ id: "a", fg: "accent", bg: "paper" }], true],
    ["unknown key", [{ id: "a", fg: "nope", bg: "paper" }], false],
    ["invalid hex", [{ id: "a", fg: "red", bg: "paper" }], false],
    ["custom min below 4.5", [{ id: "a", fg: "#121212", bg: "#F5F1E8", min: 4.5 }], true],
    ["empty list", [], true],
  ];
  it.each(cases)("%s", (_name, pairs, pass) => {
    expect(hasErrors(contrastValidator(pairs, { paper: "#F5F1E8", accent: "#A9321B" }))).toBe(!pass);
  });
});

describe("sourceCardGuard", () => {
  const base = { claims: [claim()], usedClaimIds: ["c1"], minimumMs: 3000 };
  it("passes when a number claim has a long enough matching card", () => {
    expect(sourceCardGuard({ ...base, sourceCards: [{ claimId: "c1", sourceId: "s1", durationMs: 3000 }] })).toEqual([]);
  });
  it("fails when the card is missing", () => {
    expect(sourceCardGuard({ ...base, sourceCards: [] }).map((f) => f.code)).toContain("SOURCE_CARD_MISSING");
  });
  it("fails when the card cites the wrong source", () => {
    expect(sourceCardGuard({ ...base, sourceCards: [{ claimId: "c1", sourceId: "s9", durationMs: 3000 }] }).map((f) => f.code)).toContain(
      "SOURCE_CARD_SOURCE",
    );
  });
  it("fails when the card is too short", () => {
    expect(sourceCardGuard({ ...base, sourceCards: [{ claimId: "c1", sourceId: "s1", durationMs: 2999 }] }).map((f) => f.code)).toContain(
      "SOURCE_CARD_DURATION",
    );
  });
  it("fails for an unknown claim", () => {
    expect(sourceCardGuard({ ...base, usedClaimIds: ["zzz"], sourceCards: [] }).map((f) => f.code)).toContain(
      "SOURCE_CARD_UNKNOWN_CLAIM",
    );
  });
  it("does not require a card for a claim without numbers", () => {
    expect(sourceCardGuard({ ...base, claims: [claim({ numbers: [], kind: "definition" })], sourceCards: [] })).toEqual([]);
  });
  it("checks each card when there are several", () => {
    expect(
      sourceCardGuard({
        ...base,
        sourceCards: [
          { claimId: "c1", sourceId: "s1", durationMs: 3000 },
          { claimId: "c1", sourceId: "s1", durationMs: 1000 },
        ],
      }).map((f) => f.code),
    ).toContain("SOURCE_CARD_DURATION");
  });
  it("treats statistic kind as needing a card", () => {
    expect(
      sourceCardGuard({ ...base, claims: [claim({ numbers: [], kind: "statistic" })], sourceCards: [] }).map((f) => f.code),
    ).toContain("SOURCE_CARD_MISSING");
  });
});

describe("disclosureDecision", () => {
  const labels = { aiAssistance: "AI assisted", syntheticVoice: "Synthetic voice", sponsorship: "Paid" };
  it("returns no labels for plain text", () => {
    expect(disclosureDecision({ text: "Pay grew slowly.", hasNumbers: false, syntheticVoice: false, aiAssisted: false, sponsored: false, labels })).toEqual({
      labels: [],
      blocked: false,
      findings: [],
    });
  });
  it("adds the AI label", () => {
    expect(disclosureDecision({ text: "Pay grew.", hasNumbers: false, syntheticVoice: false, aiAssisted: true, sponsored: false, labels }).labels).toEqual([
      "AI assisted",
    ]);
  });
  it("adds the synthetic voice label", () => {
    expect(disclosureDecision({ text: "Pay grew.", hasNumbers: false, syntheticVoice: true, aiAssisted: false, sponsored: false, labels }).labels).toEqual([
      "Synthetic voice",
    ]);
  });
  it("adds the sponsorship label", () => {
    expect(disclosureDecision({ text: "Pay grew.", hasNumbers: false, syntheticVoice: false, aiAssisted: false, sponsored: true, labels }).labels).toEqual([
      "Paid",
    ]);
  });
  it("adds a source note when numbers appear", () => {
    expect(disclosureDecision({ text: "Pay grew.", hasNumbers: true, syntheticVoice: false, aiAssisted: false, sponsored: false, labels }).labels).toContain(
      "Sources on screen.",
    );
  });
  it("deduplicates labels", () => {
    expect(
      disclosureDecision({ text: "Pay grew.", hasNumbers: true, syntheticVoice: true, aiAssisted: true, sponsored: true, labels }).labels,
    ).toHaveLength(4);
  });
  it("blocks personal advice", () => {
    const decision = disclosureDecision({
      text: "You should buy stocks now.",
      hasNumbers: false,
      syntheticVoice: false,
      aiAssisted: false,
      sponsored: false,
      labels,
    });
    expect(decision.blocked).toBe(true);
    expect(decision.findings.map((f) => f.code)).toContain("ADVICE_FINANCIAL");
  });
  it("does not block a professional referral", () => {
    expect(
      disclosureDecision({
        text: "You should ask a licensed advisor about your situation.",
        hasNumbers: false,
        syntheticVoice: false,
        aiAssisted: false,
        sponsored: false,
        labels,
      }).blocked,
    ).toBe(false);
  });
});

describe("fixtureGuard", () => {
  it("allows a non-fixture project with no watermark", () => {
    expect(fixtureGuard({ fixture: false })).toEqual({ allowed: true, watermark: null, findings: [] });
  });
  it("blocks a fixture package by default", () => {
    const result = fixtureGuard({ fixture: true });
    expect(result.allowed).toBe(false);
    expect(result.findings.map((f) => f.code)).toContain("FIXTURE_PACKAGE_BLOCKED");
  });
  it("allows a fixture only with the explicit override", () => {
    const result = fixtureGuard({ fixture: true, allowFixture: true });
    expect(result.allowed).toBe(true);
    expect(result.findings.map((f) => f.code)).toContain("FIXTURE_PACKAGE_ALLOWED");
  });
  it("flags an artifact missing the watermark", () => {
    expect(fixtureGuard({ fixture: true, allowFixture: true, artifacts: ["final.md without a mark"] }).findings.map((f) => f.code)).toContain(
      "FIXTURE_WATERMARK_MISSING",
    );
  });
  it("accepts a watermarked artifact", () => {
    expect(fixtureGuard({ fixture: true, allowFixture: true, artifacts: [`${FIXTURE_WATERMARK} ok`] }).findings).toHaveLength(1);
  });
  it("checks every artifact", () => {
    expect(
      fixtureGuard({ fixture: true, allowFixture: true, artifacts: [`${FIXTURE_WATERMARK} ok`, "bad"] }).findings.map((f) => f.code),
    ).toContain("FIXTURE_WATERMARK_MISSING");
  });
  it("returns the watermark constant", () => {
    expect(FIXTURE_WATERMARK).toBe("FIXTURE: DO NOT PUBLISH");
  });
  it("reports a passing risk report for warnings only", () => {
    expect(toRiskReport([{ code: "W", severity: "warning", message: "warn" }]).passed).toBe(true);
  });
});
