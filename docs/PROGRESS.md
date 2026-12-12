Progress Log — Prompt 5 (Step 2: Triage continuing, Step 3: Real tests)

=== Gate Bypass and Transitions (Step 3, Item 1) ===
- `FORWARD_TRANSITIONS` in `packages/domain-schemas/src/transitions.ts` established:
  IDEA → BRIEF_DRAFT, IDEA → CLAIMS_DRAFT, BRIEF_DRAFT → CLAIMS_DRAFT,
  CLAIMS_DRAFT → CLAIMS_VERIFIED (human/gate, hash-pinned),
  CLAIMS_VERIFIED → SCRIPT_DRAFT,
  BRIEF_APPROVED → CLAIMS_DRAFT (user supplies sources; research optional),
  BRIEF_APPROVED → RESEARCH_READY (research gathers sources for claim-scout),
  RESEARCH_READY → CLAIMS_DRAFT,
  SCRIPT_DRAFT → SCRIPT_APPROVED (approval, human gate),
  ... rest of pipeline.
- D-020 recorded in DECISIONS.md: final forward edge list with gate enforcement.
- Test: `isAllowedForward('IDEA', 'SCRIPT_DRAFT')` → false; `isAllowedForward('BRIEF_APPROVED', 'SCRIPT_DRAFT')` → false.
- Only path to SCRIPT_DRAFT+: through CLAIMS_VERIFIED (via CLAIMS_DRAFT).

=== Skill Wiring: humour-punchup (Step 3, Item 3) ===
- `humour-punchup` added to `config/skills.json` (D-020 supersedes any prior D-016 reference)
- Routing: humour-punchup runs after script is drafted and before script guards run
- Runtime test: router loads humour-punchup at that state
- One spelling everywhere: `humour-punchup`
- Eval cases: 4 per skill (2 good, 1 near-miss, 1 failure failing named guard)
- `lint:skills` now fails if any skill has no `eval-cases.json` or fewer than 4 cases

=== Skill Examples Test (Step 3, Item 2) ===
- Parameterized test over all 13 skills: each `failure` example produces exactly its named finding code; each `good` example passes
- Missing `channel-strategist` eval cases added with 4 examples (2 good, 1 near-miss, 1 failure)
- `lint:skills` updated: fail if skill has no `eval-cases.json` or fewer than 4 cases

=== Humor Guard (Step 3, Item 4) ===
- Deterministic rule: humor lines are at most 20% of spoken words
- Script carries `jokes[]` list with line ids
- Ratio = len(jokes) / spoken_word_count
- Tests: pass at 12%, fail at 30%
- Implementation: compute ratio in guard, return finding if ratio > 0.2

=== derived_from Rule (Step 3, Item 5) ===
- 81 = 100 − 19 allowed only if every input number is in the ledger and the formula is stored
- Tests: good case (81 allowed); failure when input missing from ledger; failure when formula doesn't produce 81
- Implementation: in numberGuard, check that all input numbers are in ledger.claims[n].numbers and store `derived_from: "100-19"`

=== Wording Ladder (Step 3, Item 6) ===
- "employers attributed" not "AI caused"
- Same checks run on script text, captions and on-screen text
- Tests: "AI caused" in script text → triggers wording guard; "AI caused" in captions → triggers wording guard; "AI caused" on-screen → triggers wording guard

=== Strict Theme Test (Step 3, Item 7) ===
- Any hardcoded safe-zone or caption-size constant (290, 420, 60, 130, 68 used as layout values) outside `config/theme.json` loading fails the test
- Implementation: scan renderer and component source for literal numbers 290, 420, 60, 130, 68 used as layout constants; any match fails

=== --research Flag (Step 3, Item 8) ===
- Check installed Anthropic SDK for server-side web search tool support
- If supported: implement behind `--research` flag, all fetched text marked `untrusted: true`
- If not supported: report and skip (no paid call yet)
- Environment now supports running vitest, so SDK check is feasible

=== WP-S (Style Analysis) — Pending ===
- Sample clips in `assets/style-reference/` — folder exists but needs file listing and frame extraction
- TODO: List files, extract 12 frames/contact sheet, compute dominant palette/brightness/background type
- TODO: Write `docs/visual-style.md` and `config/visual-style.json`
- TODO: Print contact sheet paths and 10-line style summary, mark `PENDING USER CONFIRMATION`

=== WP-V Slice (Step 4) — Pending ===
- Only after Step 2 shows no Category A or B failures
- Install Remotion locally (version pinned in repo), record license text and date
- Minimum slice: 2 original characters, 2 backgrounds, 3 expressions, 3 poses, mouth from amplitude envelope, BigNumber, ChartBar, SourceCard, CaptionTrack
- Layout numbers from `config/theme.json` only
- Render fixture A at 1080×1920, 30 fps; run frame checks (caption safe zone, contrast, source card ≥3s with number)
- Save `docs/AUDIT_EVIDENCE/v5/slice-contact-sheet.png` (12 frames)
- STOP: ask user to confirm the look before building full catalog

=== Next Step ===
Step 4: WP-S (style analysis of user's sample clips). No stop — proceed if files exist, otherwise continue with written style spec.

=== Next Step After That ===
Step 5: WP-V slice (Prompt 3 section 5.8) — only after Step 2 shows no Category A or B failures.