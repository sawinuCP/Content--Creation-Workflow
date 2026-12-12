# v3 Implementation Plan — Evidence + Office shorts workflow

Status: implemented (WP0–WP10). Source spec: the v3 enhancement brief supplied in conversation on
2026-12-11. The referenced `shorts-workflow-local-v2.md` is **not present** in this checkout
(see `DECISIONS.md`, decision D-001), so the v3 brief plus the repository's existing
`SOCIAL_MEDIA_SHORTS_AUTOMATION_BLUEPRINT.md` are the working source of truth.

## Phase 0 recon (findings)

| Area | Current state | v3 gap |
|---|---|---|
| Workflow states | `IDEA … DELIVERED` (`packages/domain-schemas/src/states.ts`) | No `CLAIMS_DRAFT`, `CLAIMS_VERIFIED`, `PACKAGED` |
| Claim ledger | No claim schema, no gate 0 | Full claim ledger + human fact-check approval |
| Script schema | v1.0 beats + claim stubs | v2.0 format-aware script with claim refs and disclosures |
| Storyboard | v1.0 generic scenes | v2.0 typed theme components, `anchor_word_index`, chart data |
| Channel config | None | `config/channel.json` |
| Theme config | Templates only | `config/theme.json` with palette, safe zones, component variants |
| Format config | One 45–60 s target | `config/formats.json` decoder / job_check / translator |
| Guards | Gate 1 heuristics only | 11 deterministic guards listed in the brief |
| LLM offline mode | Mocks only | `LLM_MODE=replay` record/replay |
| Skills | 6 skills, loose structure | 12 skills, strict structure, references, examples, eval cases, linter |
| Fixtures | Test fixtures only | Publishable-shape fixtures A/B/C + failure fixtures |
| Package | Local `output/` package | `publish-pack.json`, explicit fixture refusal |

## Ordered work packages

### WP0 — Recon and decisions
- Confirm spec file presence. Missing → record D-001.
- Confirm git presence. Not a git repo → record D-002 (no per-package commits).
- Write this plan and `DECISIONS.md`.

### WP1 — Config and schemas
- Add `config/channel.json`, `config/theme.json`, `config/formats.json`,
  `config/pronunciations.json`; extend `config/models.json` routing.
- Add v3 domain types (`packages/domain-schemas/src/v3.ts`) and JSON schemas
  (`claim-ledger.json`, `script-version-v2.json`, `storyboard-version-v2.json`,
  `claim-approval.json`, `risk-report.json`, `publish-pack.json`).
- Add `packages/shorts-v3/src/config.ts`: typed loaders + validating checks (durations,
  required topics, colour syntax, WCAG 4.5:1 pairs).
- Tests: config happy path + invalid fixtures (bad contrast, bad duration, missing format).

### WP2 — Deterministic guards
Pure functions in `packages/shorts-v3/src/guards.ts`:
`numberGuard`, `claimUseGuard`, `wordingGuard`, `bannedPhraseGuard`, `wpmGuard`,
`variationGuard`, `safeZoneValidator`, `contrastValidator`, `sourceCardGuard`,
`disclosureDecision`, `fixtureGuard`.
- Table-driven tests, at least 8 cases per guard (including pass and fail).

### WP3 — Workflow v3
- Add states `CLAIMS_DRAFT`, `CLAIMS_VERIFIED`, `PACKAGED`; v3 forward edges and gate 0.
- Gate 0 requires a fresh, hash-matching claim ledger with every used claim approved and
  sourced. Revision invalidation extends to claims → script → package.
- Fixture warning visible in project metadata and package flow.
- Tests: gate 0 refusal/success, invalidation, legacy transitions unchanged.

### WP4 — LLM replay
- `packages/claude-client/src/replay-transport.ts`: deterministic request hash,
  `record` writes JSON responses, `replay` reads them, missing entry fails closed.
- Wire `LLM_MODE=replay|record` in `apps/local-api/src/runtime-factory.ts`.
- Tests: record → replay round trip; missing replay entry; no network.

### WP5 — Skills and linter
- 12 channel skills under `skills/` with strict `SKILL.md` sections, `references/`,
  `examples/`, `eval-cases.json`.
- `scripts/lint-skills.ts` + `npm run lint:skills`; tests invoke the linter over the repo.

### WP6 — Voice
- Pronunciation overrides from `config/pronunciations.json`.
- WPM check against the selected format; narration plan carries format and target.

### WP7 — Theme components
- Theme tokens, component catalog, safe-zone layout solver, contrast validation.
- Storyboard v2 component mapping with per-format variation constraints.

### WP8 — Media, QC, package
- Source-card duration check, fixture watermark, package refusal for fixtures unless
  `--allow-fixture`.
- `publish-pack.json`, `manifest.json`, `qc-report.json` shape, and package inventory.

### WP9 — Fixtures and e2e
- Fixture episodes A (decoder / AI layoffs), B (job_check / new grads),
  C (translator / rightsizing) and failure fixtures
  (`paralegal-needs-sources`, `personal-advice-script`, `injected-source`).
- Offline `npm run sample:render -- --episode A|B|C` builds the full package.
- E2E test: package contains all required files; fixture packages are blocked by default.

### WP10 — Docs
- Update `README.md`, `docs/user-guide.md`, add `docs/v3-workflow.md` and
  `docs/v3-skills.md`.

## Definition of done

- `npm test` green.
- `npm run lint:skills` green.
- `npm run sample:render -- --episode A` (and B/C) creates:
  `final.mp4`, `final.srt`, `cover.png`, `transcript.txt`, `credits.md`,
  `asset-ledger.json`, `compliance-checklist.md`, `publish-pack.json`, `manifest.json`,
  `qc-report.json`.
- Every fixture package shows `FIXTURE: DO NOT PUBLISH` and is refused without
  `--allow-fixture`.
- No publishing/upload, MCP, cloud storage, auth, or shell construction from model output.

## Implementation status

| WP | Status | Evidence |
|---|---|---|
| WP0 | Done | `PLAN.md`, `DECISIONS.md` (D-001…D-011) |
| WP1 | Done | `config/*.json`; `packages/domain-schemas/src/v3.ts`; `packages/shorts-v3/src/config.ts` |
| WP2 | Done | `packages/shorts-v3/src/guards.ts` + 92 guard tests |
| WP3 | Done | `gate0.ts`, `workflow.ts`, API/CLI claim routes, gate-0 HTTP test |
| WP4 | Done | `packages/claude-client/src/replay-transport.ts` + tests; `LLM_MODE` wiring |
| WP5 | Done | 12 skills, `config/skills.json`, `scripts/lint-skills.ts`, linter test |
| WP6 | Done | `packages/shorts-v3/src/voice.ts` + tests (pronunciations, WPM, duration) |
| WP7 | Done | `packages/shorts-v3/src/theme.ts`, `config/theme.json` + tests |
| WP8 | Done | `packages/shorts-v3/src/package.ts` + package/watermark tests |
| WP9 | Done | fixtures A/B/C render all ten files; failure fixtures test; `sample:render` |
| WP10 | Done | `README.md`, `docs/v3-workflow.md`, `docs/v3-skills.md` |

## Explicitly deferred

- Live Claude calls until the user sets `ANTHROPIC_API_KEY` (replay/mocks are used now).
- AI scene/keyframe image generation.
- AI music generation.
