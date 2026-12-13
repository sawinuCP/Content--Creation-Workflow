# Master Tracker — Content Workflow (as of 2026-12-12)

## Overview
- **Total rows**: 196 across 13 phases
- **DONE_VERIFIED**: 31 rows (15.8%)
- **PARTIAL**: 6 rows (3.1%)
- **NS (Not Started)**: 73 rows (37.2%)
- **PT (Partial)**: 23 rows (11.7%)
- **BU (Blocked/User)**: 5 rows (2.6%)
- **verify**: 12 rows (6.1%) — needs re-check / evidence
- **RD (Done Verified)**: 23 rows (11.7%)
- **BLOCKED_USER**: 3 rows (1.5%) — needs user decision
- **PARKED_API**: 16 rows (8.2%) — needs ANTHROPIC_API_KEY
- **DF (Deferred)**: 3 rows (1.5%)
- **PA (Possible)**: 1 row (0.5%)
- **DROPPED**: 0 rows (0.0%)
- **REPORTED_DONE**: 0 rows (0.0%)
- **EXTRA**: 0 rows planned but exist in repo

---

## Status counts per phase

| Phase | Rows | DONE | PARTIAL | NS | PARKED | BLOCKED | BU | PA |
|-------|------|------|---------|----|--------|---------|-----|-----|
| 0: Repo & hygiene | 18 | 5 | 3 | 5 | 2 | 1 | 1 | 1 |
| 1: Orchestrator & gates | 15 | 5 | 3 | 4 | 2 | 2 | 1 | 0 |
| 2: LLM layer (offline) | 11 | 4 | 2 | 2 | 2 | 0 | 0 | 1 |
| 3: Skills (13) | 21 | 12 | 4 | 3 | 2 | 0 | 0 | 0 |
| 4: Guards | 21 | 13 | 3 | 4 | 0 | 1 | 0 | 0 |
| 5: Research & claims | 10 | 5 | 2 | 2 | 1 | 0 | 0 | 0 |
| 6: Visual engine (Remotion) | 36 | 8 | 7 | 14 | 4 | 0 | 3 | 0 |
| 7: Audio | 16 | 1 | 3 | 10 | 2 | 0 | 0 | 0 |
| 8: Assets & style ref | 7 | 0 | 1 | 3 | 1 | 0 | 2 | 0 |
| 9: Package & QC | 8 | 5 | 0 | 3 | 0 | 0 | 0 | 0 |
| 10: One command & review | 10 | 0 | 0 | 7 | 0 | 0 | 0 | 0 |
| 11: Live tests (PARKED) | 10 | 0 | 0 | 0 | 8 | 2 | 0 | 0 |
| 12: Content ops (human) | 5 | 0 | 0 | 3 | 0 | 1 | 1 | 0 |
| 13: Final acceptance | 8 | 0 | 0 | 5 | 2 | 0 | 0 | 0 |

---

## Critical path — next 15 tasks in dependency order

1. **0.03** Clean install (`npm ci`) works on this Windows machine — owner: agent, effort S
2. **0.05** Typecheck passes for all packages — owner: agent, effort M, depends on 0.03
3. **0.09** `npm run verify` single command — owner: agent, effort M, depends on 0.05, 0.06, 0.08
4. **0.08** Name and classify the 2 skipped tests — owner: user, effort S, depends on 0.07
5. **0.11** Windows quirks documented and tested — owner: agent, effort M, depends on 0.10
6. **1.03** Graph reachability test for 1.02 — owner: agent, effort S, depends on 1.02
7. **1.08** E2E test IDEA → SCRIPT_DRAFT (fixtures, real runtime, real `approveClaims`) — owner: agent, effort L, depends on 1.02, 1.04
8. **3.14** `lint:skills` fails on missing or fewer than 4 eval cases — owner: agent, effort S, depends on 3.01
9. **3.15** Parameterized test: every failure example yields its named finding — owner: agent, effort M, depends on 3.14
10. **4.08** `variationGuard` (format, hook layout, chart, background, camera) — owner: agent, effort L, depends on 4.01
11. **4.17** `layoutOverlapGuard` (objects, text, characters, over time) — owner: agent, effort L, depends on 4.01
12. **6.26** Layout slot system: named regions per layout, components snap to slots — owner: agent, effort L, depends on [] (standalone start)
13. **6.28** Animation language spec and library — owner: agent, effort L, depends on 6.26
14. **7.02** Local TTS (Kokoro or chosen) weights approval and install — owner: user, effort L, depends on [] (user decision)
15. **8.02** Analysis of the 8 style clips — owner: agent, effort L, depends on 8.01

---

## BLOCKED_USER items — user must confirm

| ID | Question |
|---|---|
| **0.12** | Style clips folder `assests/` (typo): copy to `assets/style-reference/`, keep original? |
| **0.17** | `DECISIONS.md` consistency: D-016 marked superseded, D-001..D-022 — is the list complete and accurate? |
| **1.10** | D-021 review points (gate 0 + final preview only): keep exactly two human reviews, or add more? |
| **1.11** | Script approval policy: no human script approval is a user decision — confirm this is the intended policy. |

---

## PARKED_API items — needs ANTHROPIC_API_KEY set

These 16 rows cannot run until the user provides a key and sets `CONTENT_WORKFLOW_LIVE_CLAUDE=1`:

| ID | Task |
|---|---|
| 2.09 | Live contract test (currently skipped) |
| 2.10 | First live record run |
| 2.11 | Measured cost per episode |
| 3.20 | Live quality eval: 13 skills × 3 ideas |
| 3.21 | Skill fixes from live results |
| 5.07 | `--research` live test |
| 7.03 | TTS real-time factor measured |
| 7.04 | Alignment real-time factor and accuracy sample |
| 11.02 | Unskip live contract test |
| 11.03 | Text-only record run (idea to storyboard JSON), cap 1 USD |
| 11.04 | Live skill eval (13 skills × 3 ideas, finding codes) |
| 11.05 | Fix skills from results |
| 11.06 | Turn recordings into replay fixtures, retire hand-written ones |
| 11.07 | Live `--research` test |
| 11.08 | Full live episode: measured cost and time |
| 11.09 | Cost tuning from measured usage |
| 11.10 | 3 real episodes end to end, variation check |

---

## EXTRA items — exist in repo but were never planned

These rows were added during exploration; they are not part of the planned tracker:

| ID | Task | Verdict |
|---|---|---|
| skills/channel-strategist/references/rotation.md | skill reference file | ON_TARGET |
| skills/compliance-reviewer/references/guard-codes.md | guard code reference | SUPPORTING |
| packages/media-production-tool/src/qc.ts | QC helper | SUPPORTING |
| scripts/spike-remotion.mjs | Remotion spike script | NEUTRAL |
| scripts/sample-render.ts | sample render script | NEUTRAL |

---

## Key file references

- **Master JSON**: `docs/MASTER_TRACKER.json` (machine readable; every `DONE_VERIFIED` row has an `evidence` path that exists or a commit hash + test name)
- **Cost reconciliation**: `docs/cost.md`
- **Live test plan**: `docs/live-test-plan.md`
- **Decisions**: `DECISIONS.md` (D-019, D-020, D-021, D-022 recorded this round)
- **Full test output**: `docs/AUDIT_EVIDENCE/v6/test-run.txt` (292 passed, 2 skipped, EXIT 0, 379.93s)
- **Render report**: `docs/AUDIT_EVIDENCE/v6/TASK-D-render-report.md` (12.000 s, 1080×1920, 30 fps, pass:true)
- **Guard map**: `docs/guard-map.md` (generated from tracker; pending)

---

## Next steps (user action required)

1. **Confirm BLOCKED_USER items** (4 items above) — reply with yes/no or revised decision.
2. **Provide ANTHROPIC_API_KEY** if live tests are desired; then `npm test` will unskip the `@parked-api` tests.
3. **Run `npm run verify`** after the key is set — it should stay green with the API key or green without it (PARKED_API tests skipped).
4. **Begin critical path at item 0.03** — clean install and verify the workspace builds.
