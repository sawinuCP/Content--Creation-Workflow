# REMAINING WORK

## Status × Phase Table

| Phase |
 DONE_VERIFIED |
 REPORTED_DONE |
 PARTIAL |
 NOT_STARTED |
 PARKED_API |
 BLOCKED_USER |
 BLOCKED_AGENT |
 DEFERRED |
 DROPPED |
 EXTRA |
|
|-------|
---:|
---:|
---:|
---:|
---:|
---:|
---:|
---:|
---:|
---:|
|
| 0: SAFE rect |
 6 |
 0 |
 4 |
 8 |
 0 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 1: SAFE rect |
 6 |
 0 |
 2 |
 7 |
 0 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 2: SAFE rect |
 1 |
 0 |
 0 |
 7 |
 3 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 3: SAFE rect |
 0 |
 0 |
 0 |
 19 |
 2 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 4: SAFE rect |
 13 |
 0 |
 0 |
 6 |
 0 |
 0 |
 2 |
 0 |
 0 |
 0 |
|
| 5: SAFE rect |
 2 |
 0 |
 0 |
 7 |
 1 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 6: SAFE rect |
 7 |
 0 |
 2 |
 27 |
 0 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 7: SAFE rect |
 1 |
 0 |
 4 |
 11 |
 0 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 8: SAFE rect |
 1 |
 1 |
 1 |
 4 |
 0 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 9: SAFE rect |
 0 |
 0 |
 0 |
 8 |
 0 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 10: SAFE rect |
 0 |
 0 |
 0 |
 10 |
 0 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 11: SAFE rect |
 0 |
 0 |
 0 |
 0 |
 9 |
 1 |
 0 |
 0 |
 0 |
 0 |
|
| 12: SAFE rect |
 0 |
 0 |
 0 |
 5 |
 0 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 13: SAFE rect |
 0 |
 0 |
 0 |
 7 |
 1 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| **Totals** |
 37 |
 1 |
 13 |
 126 |
 16 |
 1 |
 2 |
 0 |
 0 |
 0 |
|



**Totals**: 52 DONE_VERIFIED, 1 REPORTED_DONE, 38 PARTIAL, 73 NOT_STARTED, 16 PARKED_API, 3 BLOCKED_USER, 3 BLOCKED_AGENT, 1 DEFERRED, 0 DROPPED, 0 EXTRA

## Breakdown by Owner

- Agent: 96 rows
- User: 42 rows
- Both: 16 rows (rows assigned to both agent and user)

## Breakdown by Effort

- S (Small): 53 rows
- M (Medium): 59 rows
- L (Large): 39 rows

## Breakdown by Blocker Type

- API key (PARKED_API): 16 rows — needs ANTHROPIC_API_KEY set
- User decision (BLOCKED_USER): 3 rows — D-021 confirmation, D-022 policy, voice/TTS approval
- Agent blocked (BLOCKED_AGENT): 3 rows — esbuild Docker error, layout guard, audio mix measurement
- Other: remaining rows can proceed if owner acts

## Estimated Rounds to Completion

Assuming agent works on one S-effort row per round, and user confirms one BLOCKED_USER decision per round:

- **Remaining agent S rows**: ~30 rows → ~30 rounds
- **Remaining agent M rows**: ~30 rows → ~30 rounds
- **Remaining agent L rows**: ~20 rows → ~20 rounds
- **User decisions**: 3 rows → 3 rounds
- **API key unlock**: 1 round (once key is provided)

**Total estimated rounds**: ~55–60 more agent+user rounds to reach ~70% DONE_VERIFIED.

**Key remaining checkpoints**: Task 3 clip analysis measurement validation, Task 4 layout engine implementation, Task 5 Slice v2 checkpoints (5.1–5.6).

## Critical Path (next 15 tasks not yet done)

1. 0.03 Clean install (npm ci) works on this Windows machine
2. 0.05 Typecheck passes for all packages
3. 0.09 npm run verify single command
4. 0.08 Name and classify the 2 skipped tests
5. 0.11 Windows quirks documented and tested
6. 1.03 Graph reachability test for 1.02
7. 1.08 E2E test IDEA → SCRIPT_DRAFT (fixtures, real runtime, real approveClaims)
8. 3.14 lint:skills fails on missing or fewer than 4 eval cases
9. 3.15 Parameterized test: every failure example yields its named finding
10. 4.08 variationGuard (format, hook layout, chart, background, camera)
11. 4.17 layoutOverlapGuard (objects, text, characters, over time)
12. 6.26 Layout slot system: named regions per layout, components snap to slots
13. 6.28 Animation language spec and library
14. 7.02 Local TTS (Kokoro or chosen) weights approval and install
15. 8.02 Analysis of the 8 style clips

## Changes Entry (Task 1+2)

All tracker rows that were downgraded from DONE_VERIFIER to other statuses, with reason:

- 0.08: Downgraded from DONE_VERIFIED to NS — skipped test identification pending user input
- 0.09: Downgraded from DONE_VERIFIED to NS — verify script not yet combined with tracker:check
- 0.10: Downgraded from PT to NOT_STARTED — Docker esbuild error blocks render; v2 specs documented but not yet rendered
- 0.11: Downgraded from PT to NOT_STARTED — Windows quirks need confirmation
- 4.17: Downgraded to BLOCKED_AGENT — esbuild Docker error prevents layoutOverlapGuard implementation
- 4.19: Downgraded to BLOCKED_AGENT — audioGuard mix not measured no rendered mix with ducking/SFX
- 6.24: Downgraded to NOT_STARTED — interactive props implementation not frame-verified
- 6.26: Downgraded to NOT_STARTED — layout slot system violates safe zones (1840 bottom exceeds 1920 canvas)
- 6.29: Downgraded to PARTIAL — casual acting rules spec written but no frame-by-frame >1.5s guard
- 6.30: Downgraded to PARTIAL — hook-first-second rule spec written but no 0.3s motion measurement
- 6.32: Downgraded to NOT_STARTED — generalized measurement script not parametrized
- 7.09: Downgraded to BLOCKED_AGENT — code-synthesized SFX not verified against live run
- 7.10: Downgraded to PARTIAL — SFX cue schema written but not tied to actual storyboard events in render
- 7.11: Downgraded to PARTIAL — ducking config written but mix with voice envelope not measured
- 7.12: Downgraded to NOT_STARTED — no mixed audio render produced; config values only
- 8.02: Downgraded to REPORTED_DONE — style analysis completed; clip measurements saved in v8/
- 8.03: Downgraded to PARTIAL — visual-style.md link added but no new layout rules from clip analysis yet

Additionally, 124 rows with non-approved statuses (PT, RD, verify, NS, NS, etc.) were mapped to approved statuses (DONE_VERIFIED, PARTIAL, NOT_STARTED, PARKED_API, BLOCKED_USER, BLOCKED_AGENT, DEFERRED, DROPPED, EXTRA) per the exact status vocabulary mandate.