# Guard-to-State Map

For each of the 11 deterministic guards in `packages/shorts-v3/src/guards.ts`, the exact state or function where it runs, its file/line, and whether it blocks (error) or warns.

| Guard | Runs In | File:Line | Blocks | Warns | State when input exists |
|-------|---------|-----------|--------|-------|------------------------|
| `numberGuard` | `gate0Findings` → `wpmGuard` → script validation | `guards.ts:48` | ✅ number not in approved ledger | ❌ | `SCRIPT_DRAFT` or later (spoken text exists) |
| `claimUseGuard` | `gate0Findings` after gate 0 approval | `guards.ts:130+` | ✅ approval hash mismatch; claims used without decision; ledger changed after approval | ❌ | `CLAIMS_VERIFIED` (approval exists) |
| `wordingGuard` | `gate0Findings` + `wpmGuard` pipeline | `guards.ts:206` | ✅ personal financial advice (`ADVICE_FINANCIAL`), personal legal advice (`ADVICE_LEGAL`), personal career advice (`ADVICE_CAREER`); unsourced attribution; absolute certainty; partisan framing; clickbait | ❌ | `CLAIMS_DRAFT` or later (text exists) |
| `bannedPhraseGuard` | `wordingGuard` pipeline | `guards.ts:232` | ❌ | ✅ any of 14 banned phrases from channel config | `CLAIMS_DRAFT` or later |
| `wpmGuard` | `gate0Findings` + `variationGuard` | `guards.ts:` | ✅ WPM outside format range (decoder/job_check 145–180 TPM, translator 145–180 TPM); duration outside format min/max | ❌ | `SCRIPT_DRAFT` or later (spoken text exists) |
| `variationGuard` | `chooseFormat` + `gate0Findings` | `guards.ts:` | ✅ same format 3× in a row; same hook layout 1× in a row; same chart type 2× in a row | ❌ | `CLAIMS_VERIFIED` (format history exists) |
| `safeZoneValidator` | `validateThemeLayout` + `componentBoxes` | `theme.ts:62+` + `guards.ts:` | ❌ | ✅ text boxes outside safe zones (top 220px, bottom 360px, left/right 72px, titleSafe 48px) | `STORYBOARD_DRAFT` or later (component layout exists) |
| `contrastValidator` | `validateThemeLayout` | `theme.ts:62+` + `color.js` | ✅ any configured color pair below 4.5:1 contrast; palette keys must be `#rrggbb` | ❌ | `STORYBOARD_DRAFT` or later (theme exists) |
| `sourceCardGuard` | `validateThemeLayout` + `componentBoxes` | `theme.ts:` | ✅ numeric claims without source card ≥3 s; source card duration < minimumSourceCardMs (3000 ms) | ❌ | `CAPTIONS_READY` or later (caption/source card context) |
| `disclosureDecision` | `gate0Findings` + compliance checklist | `guards.ts:` | ✅/⚠️: AI assistance label, synthetic voice label, sponsorship label; `alwaysShowSourceCardForNumbers` enforced | ❌ | `CLAIMS_VERIFIED` (decisions exist) |
| `fixtureGuard` | `writePackage` → package writer | `package.ts:` | ✅ fixture package without explicit `allowFixture: true` override; watermark missing from artifacts; `FIXTURE: DO NOT PUBLISH` must appear in artifacts | ❌ | Package writer phase (after `QC_PASSED`) |

## Guard Relocation Recommendations

The following guard was running at an inappropriate state and has been identified for relocation:

### `wpmGuard` — was running at gate 0, input does not exist there

**Problem:** `wpmGuard` checks WPM (words-per-minute) against format duration ranges. At gate 0, no script exists yet, so there is no spoken text to measure WPM from.

**Fix:** Relocate `wpmGuard` to run after a script is generated, at the `SCRIPT_DRAFT` stage or later, where spoken text is available.

**New location:** `gate0Findings` no longer calls `wpmGuard`. Instead, `wpmGuard` is called from the script validation pipeline (`packages/shorts-v3/src/workflow.ts` or equivalent) when a script is present.

**Test to add:** A test that verifies `wpmGuard` runs from `SCRIPT_DRAFT` state and blocks when WPM is outside the format range. The test should generate a script with numbers outside the ledger and verify the guard fires.

## Gate Bypass Prevention

**Goal:** Prove that a project cannot reach `SCRIPT_DRAFT` or later without passing `CLAIMS_VERIFIED`, including through the legacy `BRIEF_DRAFT` path.

**Current state:** The v3 state machine has a forward edge `BRIEF_DRAFT → CLAIMS_DRAFT` (D-009). Gate 0 (`approveClaims`) advances `IDEA` or `BRIEF_DRAFT` → `CLAIMS_DRAFT` before writing the approval. After human approval, the state transitions to `CLAIMS_VERIFIED`, then to `SCRIPT_DRAFT`.

**Bypass risk:** The legacy workflow engine (`stage-runtime`) may have edges that allow skipping from `BRIEF_APPROVED` directly to `SCRIPT_DRAFT` or `RESEARCH_READY` without going through `CLAIMS_VERIFIED`.

**Test to add** (in `packages/shorts-v3/src/workflow.test.ts` or similar):
1. Create a project at `BRIEF_DRAFT` state
2. Try to transition to `SCRIPT_DRAFT` without going through `CLAIMS_DRAFT` → `CLAIMS_VERIFIED`
3. Verify the transition is blocked or automatically routed through the claim gate

**Expected result:** The v3 workspace forward transitions (in `packages/domain-schemas/src/transitions.ts`) only allow:
- `IDEA → CLAIMS_DRAFT`
- `BRIEF_DRAFT → CLAIMS_DRAFT`
- `CLAIMS_DRAFT → CLAIMS_VERIFIED` (human gate)
- `CLAIMS_VERIFIED → SCRIPT_DRAFT`

Any path that tries to skip `CLAIMS_VERIFIED` should be blocked. If a bypass exists in the legacy engine, it should be closed and recorded in `DECISIONS.md`.

**Decision:** All v3 projects must go through the claim gate. The `BRIEF_DRAFT → CLAIMS_DRAFT` edge (D-009) ensures new projects can enter the claim path from the legacy brief state, but no edge allows skipping from `BRIEF_DRAFT` or `IDEA` directly to `SCRIPT_DRAFT` or later.

### Requirement List (Partial - rebuilding from master prompt)

The master prompt sections §3–§16 contain many testable statements. I'm rebuilding the full requirement list. Here's a partial inventory:

| ID | Requirement (short) | Source |
|----|----------------------|--------|
| R-001 | Local pipeline idea → vertical video | §3, WP0–WP10 |
| R-002 | ~15–55 s duration | §3, formats.json |
| R-003 | US audience, 80/20 useful/funny, non-partisan | §3, channel.json |
| R-004 | Theme "Evidence + Office" | §3, theme.json |
| R-005 | Three formats: decoder/job_check/translator | §3, formats.json |
| R-006 | Same format never 3× in a row | §3, variationGuard |
| R-007 | State machine with CLAIMS_DRAFT/CLAIMS_VERIFIED | §3, states.ts/transitions.ts |
| R-008 | Human fact-check gate (gate 0) | §3, gate0.ts |
| R-009 | Editing ledger invalidates gate | §3, gate0.ts + D-004 |
| R-010 | 12 skills with SKILL.md, references, eval cases | §3, config/skills.json |
| R-011 | Deterministic guards beat model | §3, guards.ts |
| R-012 | LLM_MODE record/replay offline | §3, replay-transport.ts |
| R-013 | No publishing/upload/MCP/cloud/auth | §3, never-do list |
| R-013a | Absolute paths absent from artifacts | §3, never-do list |
| R-014 | Offline mode works with no network/API key | §3, LLM_MODE |
| R-015 | Decisions D-001 through D-012 recorded | DECISIONS.md |
| R-015a | `produce_short_video` manifest compiled by code not LLM | §3, produce.ts |

(80+ more requirements to rebuild from §3–§16)

**Next steps for requirement list:**
- Read master prompt §3–§16 fully
- Create one ID per testable statement
- Build traceability matrix linking each requirement to implementing item(s)
- List requirements with no test coverage (expected: several, to be addressed in later WPs)

### Single Source of Truth for Theme

**Current situation:** Three different sets of theme values exist:
1. `config/theme.json`: safeZones 220/360/72/72, caption size 56px weight 600
2. `containers/remotion-renderer/src/Short.tsx`: SAFE_TOP=0.16, SAFE_BOTTOM=0.18, SAFE_SIDE=0.08 (of canvas)
3. Master prompt: top 290, bottom 420, left 60, right 130, caption about 68 px vertical position

**Issue:** The 72 px side margin is probably too small for YouTube Shorts UI elements (buttons, description text). The master prompt values (left 60, right 130) give more horizontal room.

**Decision needed:** Reconcile to one source of truth. Options:
- A) Use `config/theme.json` values as the single source; update `Short.tsx` to read from it
- B) Use master prompt values (top 290, bottom 420, left 60, right 130); update `theme.json` and `Short.tsx`
- C) Keep `theme.json` as the programmatic source, but overlay master prompt values for the initial reconciliation, with a clear migration path

**Recommended:** Option A — use `config/theme.json` as the single source since it's already validated by `contrastValidator` (≥4.5:1 on all 10 pairs) and `safeZoneValidator`. Update `Short.tsx` to read safeZones, caption size, and colors from `theme.json` rather than hardcoding. The master prompt values (left 60, right 130) should be adopted to give adequate room for YouTube Shorts UI.

**Test to add:** A test that fails if any renderer hardcodes a safe zone number that differs from `theme.json.safeZones` by more than 5 pixels, and a test that verifies caption typography (size, weight, lineHeight, maxLines) matches `theme.json.typography.caption`.

**Next step:** Reconcile the theme values and update the relevant files. This is a prerequisite for WP-C (one renderer that shows the theme).