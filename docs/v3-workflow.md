# v3 workflow — Evidence + Office

This is the channel-specific layer on top of the existing local shorts pipeline. It is
designed for a US audience and work/paycheck topics: AI, layoffs, the economy, jobs, and
paychecks. Tone is plain-spoken and dry, roughly 80% useful and 20% funny, and
non-partisan. It does not give personalized financial, legal, or career advice.

Nothing in this workflow publishes or uploads. It ends at a local folder.

## States

The legacy states remain valid. v3 adds:

```text
IDEA → CLAIMS_DRAFT → CLAIMS_VERIFIED → SCRIPT_DRAFT → … → QC_PASSED → PACKAGED
```

Already-existing projects can enter the claim phase from `BRIEF_DRAFT`.

- `CLAIMS_DRAFT`: a claim ledger is being written and checked.
- `CLAIMS_VERIFIED`: a human approved gate 0 and the ledger hash is pinned.
- `PACKAGED`: the local delivery package is complete.

## Gate 0 (human fact-check)

Gate 0 runs before any script is written.

1. Write `claims/claim-ledger.json`. Each claim carries a kind, numbers, sources,
   risk, and status (`supported`, `contested`, `unverified`, `removed`).
2. Every statistic needs at least one source. High-risk claims need a source.
3. A human records a decision for every claim: `approved`, `rephrased`, or `removed`.
4. The approval stores a SHA-256 hash of the ledger. Editing the ledger afterwards
   invalidates the gate and blocks scripting.

CLI:

```bash
npm run cli -- project claims-save    --id <project> --file claim-ledger.json
npm run cli -- project claims-status  --id <project>
npm run cli -- project claims-approve --id <project> --file decisions.json
```

HTTP (loopback only):

```text
GET  /api/projects/:id/claims
POST /api/projects/:id/claims
POST /api/projects/:id/claims/approve
```

The fixture warning is returned as `fixtureWarning` on project and claim responses.

## Formats

`config/formats.json` defines three formats:

| Format | Duration | Use |
|---|---|---|
| `decoder` | 35–55 s | Explain what a change means for work and pay |
| `job_check` | 35–55 s | Test a job or career claim against evidence |
| `translator` | 15–30 s | Translate one piece of jargon |

`chooseFormat` picks the next format deterministically and never lets the same format
run three times in a row. `variationGuard` also limits repeated hook layouts and chart
types.

## Deterministic guards

All guards live in `packages/shorts-v3/src/guards.ts` and return structured findings.
The model cannot overrule them.

| Guard | Checks |
|---|---|
| `numberGuard` | Every number appears in the approved ledger (years 1900–2099 allowed) |
| `claimUseGuard` | Used claims are approved and the ledger hash matches gate 0 |
| `wordingGuard` | Personal advice, unsourced attribution, absolutes, partisan framing, clickbait |
| `bannedPhraseGuard` | Channel banned phrases |
| `wpmGuard` | Words-per-minute and format duration |
| `variationGuard` | Format, hook layout, and chart rotation |
| `safeZoneValidator` | Text boxes stay out of platform UI areas |
| `contrastValidator` | Every configured color pair meets 4.5:1 |
| `sourceCardGuard` | Numeric claims get a source card of at least 3 s |
| `disclosureDecision` | AI, synthetic-voice, and sponsorship labels |
| `fixtureGuard` | Fixture watermark plus opt-in override |

Any `error` finding blocks packaging. Warnings stay visible in `qc-report.json` and the
compliance checklist.

## Theme

`config/theme.json` defines the fixed Evidence + Office identity: palette, Inter,
caption rules, source card, sting, component variants, safe zones, and contrast pairs.
The hook layout, chart type, and artifact type may vary; the palette, type, and source
card do not.

## Fixtures and offline rendering

Fixtures A, B, and C are illustrative samples, not real reporting:

- **A** decoder — the layoff memo vs. the filing.
- **B** job_check — recent graduates and underemployment.
- **C** translator — "right-sizing".

```bash
npm run sample:render -- --episode A
npm run sample:render -- --episode B
npm run sample:render -- --episode C
npm run sample:render -- --episode all
```

Each run writes `final.mp4`, `final.srt`, `cover.png`, `transcript.txt`, `credits.md`,
`asset-ledger.json`, `compliance-checklist.md`, `publish-pack.json`, `manifest.json`,
and `qc-report.json` under `ContentWorkflow/projects/<fixture>/output/`.

Fixtures carry `FIXTURE: DO NOT PUBLISH` in metadata and the package, without a visible video overlay. They
are refused by default; pass `--allow-fixture` (the default for `sample:render`) to
build the QA package. Use `--no-allow-fixture` to verify the refusal path.

`npm run sample:render` is offline. It uses host FFmpeg, not Remotion, and never calls a
model.

## LLM replay

Tests and offline runs never need the network:

- `LLM_MODE=replay` reads recorded responses from `tests/fixtures/llm-replay`
  (override with `LLM_REPLAY_DIR`). A missing recording fails closed.
- `LLM_MODE=record` calls Claude once and saves the response; it requires
  `ANTHROPIC_API_KEY`.

Live generation remains opt-in until the key is set.
