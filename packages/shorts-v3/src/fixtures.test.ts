import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  bannedPhraseGuard,
  claimUseGuard,
  contrastValidator,
  fixtureGuard,
  fixtureLedger,
  loadV3Configs,
  numberGuard,
  repoRootFromConfigModule,
  scriptFor,
  sourceCardGuard,
  validateThemeLayout,
  variationGuard,
  wpmGuard,
  wordingGuard,
  type VariationEntry,
} from "./index.js";
import { FIXTURE_EPISODES } from "./fixtures.js";
import { claimLedgerSha256 } from "./workflow.js";

const repoRoot = path.resolve(repoRootFromConfigModule());

describe("v3 fixture episodes", () => {
  it("covers all three formats and required durations", async () => {
    const configs = await loadV3Configs(repoRoot);
    expect(FIXTURE_EPISODES.map((e) => e.format)).toEqual(["decoder", "job_check", "translator"]);
    for (const episode of FIXTURE_EPISODES) {
      const format = configs.formats.formats[episode.format];
      expect(episode.durationMs).toBeGreaterThanOrEqual(format.minDurationMs);
      expect(episode.durationMs).toBeLessThanOrEqual(format.maxDurationMs);
    }
  });

  it("passes the deterministic script guards", async () => {
    const configs = await loadV3Configs(repoRoot);
    for (const episode of FIXTURE_EPISODES) {
      const ledger = fixtureLedger(episode);
      const script = scriptFor(episode);
      const approval = {
        schemaVersion: "1.0" as const,
        gate: 0 as const,
        claimLedgerSha256: claimLedgerSha256(ledger),
        approvedAt: "2026-12-11T00:00:00.000Z",
        approvedBy: "local-user" as const,
        decisions: episode.decisions,
      };
      const findings = [
        ...numberGuard(script.spokenText, ledger.claims),
        ...claimUseGuard({ scriptClaims: script.claims, ledger, approval, ledgerSha256: claimLedgerSha256(ledger) }),
        ...wordingGuard(script.spokenText),
        ...bannedPhraseGuard(script.spokenText, configs.channel.bannedPhrases),
        ...wpmGuard(script.spokenText, episode.durationMs, configs.formats.formats[episode.format]),
      ];
      expect(findings.filter((f) => f.severity === "error"), episode.id).toEqual([]);
    }
  });

  it("has a source card for every numeric claim", async () => {
    const configs = await loadV3Configs(repoRoot);
    for (const episode of FIXTURE_EPISODES) {
      const ledger = fixtureLedger(episode);
      const script = scriptFor(episode);
      const cards = episode.components.flatMap((c) =>
        c.sourceCard ? [{ claimId: c.sourceCard.claimId, sourceId: c.sourceCard.sourceId, durationMs: c.sourceCard.durationMs }] : [],
      );
      expect(
        sourceCardGuard({
          claims: ledger.claims,
          usedClaimIds: script.claims.map((c) => c.claimId),
          sourceCards: cards,
          minimumMs: configs.channel.disclosure.minimumSourceCardMs,
        }).filter((f) => f.severity === "error"),
        episode.id,
      ).toEqual([]);
    }
  });

  it("keeps theme layout and contrast passing", async () => {
    const configs = await loadV3Configs(repoRoot);
    expect(validateThemeLayout(configs.theme).filter((f) => f.severity === "error")).toEqual([]);
    expect(contrastValidator(configs.theme.contrastPairs, configs.theme.palette).filter((f) => f.severity === "error")).toEqual([]);
  });

  it("rotates formats and hook layouts across A, B, C", async () => {
    const configs = await loadV3Configs(repoRoot);
    const history: VariationEntry[] = [];
    for (const episode of FIXTURE_EPISODES) {
      const candidate: VariationEntry = {
        format: episode.format,
        hookLayout: episode.hookLayout,
        chartType: episode.components.find((c) => c.chart)?.chart?.type,
      };
      expect(variationGuard(history, candidate, configs.channel.variation).filter((f) => f.severity === "error"), episode.id).toEqual([]);
      history.push(candidate);
    }
  });

  it("refuses fixture packaging without the explicit override", () => {
    expect(fixtureGuard({ fixture: true }).allowed).toBe(false);
    expect(fixtureGuard({ fixture: true, allowFixture: true }).allowed).toBe(true);
  });
});
