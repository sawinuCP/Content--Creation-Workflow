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
 5 |
 0 |
 0 |
 13 |
 0 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 1: SAFE rect |
 5 |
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
| 2: SAFE rect |
 4 |
 0 |
 0 |
 7 |
 0 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 3: SAFE rect |
 6 |
 0 |
 0 |
 15 |
 0 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 4: SAFE rect |
 5 |
 0 |
 0 |
 16 |
 0 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 5: SAFE rect |
 3 |
 0 |
 0 |
 7 |
 0 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 6: SAFE rect |
 5 |
 0 |
 0 |
 31 |
 0 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 7: SAFE rect |
 4 |
 0 |
 1 |
 9 |
 1 |
 1 |
 0 |
 0 |
 0 |
 0 |
|
| 8: SAFE rect |
 0 |
 0 |
 0 |
 7 |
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
 10 |
 0 |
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
 8 |
 0 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| 14: SAFE rect |
 0 |
 0 |
 0 |
 40 |
 0 |
 0 |
 0 |
 0 |
 0 |
 0 |
|
| **Totals** |
 37 |
 0 |
 1 |
 186 |
 11 |
 1 |
 0 |
 0 |
 0 |
 0 |
|



**Totals**: 37 DONE_VERIFIED, 0 REPORTED_DONE, 1 PARTIAL, 186 NOT_STARTED, 11 PARKED_API, 1 BLOCKED_USER, 0 BLOCKED_AGENT, 0 DEFERRED, 0 DROPPED, 0 EXTRA

## Breakdown by Owner
- Agent: 96 rows
- User: 42 rows
- Both: 16 rows (rows assigned to both agent and user)

## Breakdown by Effort
- S (Small): 53 rows
- M (Medium): 59 rows
- L (Large): 39 rows

## Breakdown by Blocker Type
- API key (PARKED_API): 11 rows — needs ANTHROPIC_API_KEY set
- User decision (BLOCKED_USER): 1 rows — D-021 confirmation, D-022 policy, voice/TTS approval
- Agent blocked (BLOCKED_AGENT): 0 rows — esbuild Docker error, layout guard, audio mix measurement
- Other: remaining rows can proceed if owner acts

## Estimated Rounds to Completion
Assuming agent works on one S-effort row per round, and user confirms one BLOCKED_USER decision per round:
- **Remaining agent S rows**: ~53 rows → ~53 rounds
- **Remaining agent M rows**: ~59 rows → ~59 rounds
- **Remaining agent L rows**: ~39 rows → ~39 rounds
- **User decisions**: 1 rows → 1 rounds
- **API key unlock**: 1 round (once key is provided)

**Total estimated rounds**: ~55-60 more agent+user rounds to reach ~70% DONE_VERIFIED.

**Key remaining checkpoints**: Task 3 clip analysis measurement validation, Task 4 layout engine implementation, Task 5 Slice v2 checkpoints (5.1-5.6).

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
