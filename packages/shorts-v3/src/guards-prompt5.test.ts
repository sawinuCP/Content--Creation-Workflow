import { describe, expect, it } from "vitest";
import type { Claim } from "@content-workflow/domain-schemas";
import { derivedNumberGuard, evaluateExpression, humourGuard, numberGuard, wordingLadder } from "./guards.js";

function claim(id: string, numbers: number[], text = "Fixture claim"): Claim {
  return {
    id,
    text,
    kind: "statistic",
    numbers,
    sources: [{ sourceId: "s1", title: "Fixture", publisher: "Local", excerpt: "x", untrusted: true }],
    status: "supported",
    risk: "low",
  };
}

function words(n: number): string {
  return Array.from({ length: n }, (_, i) => `word${i}`).join(" ");
}

describe("humour guard (Prompt 5 item 4)", () => {
  it("passes at 12% and fails at 30% of spoken words", () => {
    const spoken = words(100);
    expect(humourGuard(spoken, [{ id: "j1", text: words(12) }])).toEqual([]);
    const findings = humourGuard(spoken, [{ id: "j1", text: words(30) }]);
    expect(findings.map((f) => f.code)).toContain("HUMOUR_RATIO");
  });
});

describe("derived numbers (Prompt 5 item 5)", () => {
  const expression = "100-19";
  it("allows 81 = 100-19 when every input is in the ledger and the formula is stored", () => {
    expect(evaluateExpression(expression)).toBe(81);
    const claims = [claim("c1", [100, 19])];
    const derived = [{ result: 81, expression, inputs: [100, 19] }];
    expect(numberGuard("That is 81 jobs.", claims, { derived })).toEqual([]);
    expect(derivedNumberGuard(derived, claims)).toEqual([]);
  });

  it("fails when an input is missing from the ledger", () => {
    const claims = [claim("c1", [100])];
    const derived = [{ result: 81, expression, inputs: [100, 19] }];
    expect(numberGuard("That is 81 jobs.", claims, { derived }).map((f) => f.code)).toContain("NUMBER_UNSOURCED");
    expect(derivedNumberGuard(derived, claims).map((f) => f.code)).toContain("DERIVED_INPUT");
  });

  it("fails when the stored formula does not produce the spoken number", () => {
    const claims = [claim("c1", [100, 19])];
    const bad = [{ result: 81, expression: "100-20", inputs: [100, 19] }];
    expect(numberGuard("That is 81 jobs.", claims, { derived: bad }).map((f) => f.code)).toContain("NUMBER_UNSOURCED");
    expect(derivedNumberGuard(bad, claims).map((f) => f.code)).toContain("DERIVED_FORMULA");
  });
});

describe("wording ladder (Prompt 5 item 6)", () => {
  it('flags "AI caused" on the script, captions, and on-screen text; allows "employers attributed"', () => {
    const badScript = wordingLadder({ script: "AI caused the layoffs." });
    const badCaption = wordingLadder({ captions: ["AI caused the layoffs."] });
    const badOnScreen = wordingLadder({ onScreen: ["AI caused the layoffs."] });
    for (const findings of [badScript, badCaption, badOnScreen]) {
      expect(findings.map((f) => f.code)).toContain("WORDING_CAUSAL_OVERREACH");
    }
    expect(wordingLadder({ script: "Employers attributed the layoffs to restructuring." })).toEqual([]);
  });
});
