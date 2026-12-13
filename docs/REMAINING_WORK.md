# Remaining Work

Generated from `docs/MASTER_TRACKER.json` by `npm run tracker:summary`. Do not edit by hand.

Rows: 196 across 14 phases.

## Status x Phase

| Phase | DONE_VERIFIED | REPORTED_DONE | PARTIAL | NOT_STARTED | PARKED_API | BLOCKED_USER | BLOCKED_AGENT | DEFERRED | DROPPED | EXTRA | Total |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Phase 0: Repo, environment, hygiene | 8 | 0 | 5 | 4 | 0 | 1 | 0 | 0 | 0 | 0 | 18 |
| Phase 1: Orchestrator, state machine, gates | 6 | 0 | 2 | 7 | 0 | 0 | 0 | 0 | 0 | 0 | 15 |
| Phase 2: LLM layer (offline parts) | 1 | 0 | 0 | 7 | 3 | 0 | 0 | 0 | 0 | 0 | 11 |
| Phase 3: Skills (13) | 0 | 0 | 0 | 19 | 2 | 0 | 0 | 0 | 0 | 0 | 21 |
| Phase 4: Guards | 13 | 0 | 1 | 6 | 0 | 0 | 1 | 0 | 0 | 0 | 21 |
| Phase 5: Research and claims | 2 | 0 | 0 | 7 | 1 | 0 | 0 | 0 | 0 | 0 | 10 |
| Phase 6: Visual engine (Remotion) | 7 | 0 | 2 | 27 | 0 | 0 | 0 | 0 | 0 | 0 | 36 |
| Phase 7: Audio | 4 | 0 | 3 | 9 | 0 | 0 | 0 | 0 | 0 | 0 | 16 |
| Phase 8: Assets and style reference | 1 | 1 | 1 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 7 |
| Phase 9: Package and QC | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 8 |
| Phase 10: One command and review pages | 0 | 0 | 0 | 10 | 0 | 0 | 0 | 0 | 0 | 0 | 10 |
| Phase 11: Live tests (PARKED until the API key is ready) | 0 | 0 | 0 | 0 | 9 | 1 | 0 | 0 | 0 | 0 | 10 |
| Phase 12: Content operations (human) | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 5 |
| Phase 13: Final acceptance | 0 | 0 | 0 | 7 | 1 | 0 | 0 | 0 | 0 | 0 | 8 |
| **Totals** | 42 | 1 | 14 | 120 | 16 | 2 | 1 | 0 | 0 | 0 | 196 |

## Open work

Rows not marked DONE_VERIFIED, in tracker order. Evidence strings cite files under
`docs/AUDIT_EVIDENCE/` where a measurement exists.

| ID | Status | Task | Evidence |
|---|---|---|---|
| 0.02 | PARTIAL | One commit per step with the co-author trailer | Prompt 11 commits carry the Co-Authored-By trailer; Prompt 12 reconcile commits do not, and history is not rewritten. Trailer required for future commits. |
| 0.03 | PARTIAL | Clean install (npm ci) works on this Windows machine | npm ci not yet tested; npm install works |
| 0.06 | PARTIAL | Lint passes | no ESLint configured; lint:skills passes |
| 0.10 | BLOCKED_USER | Docker + pinned Remotion image: exact build and run commands documented | stepC-docker.txt: Docker Desktop Linux engine returns HTTP 500 (DockerDesktopLinuxEngine); documented build/run commands cannot be validated until the engine is healthy |
| 0.11 | NOT_STARTED | Windows quirks documented (npm drops --episode, paths with spaces) and tested | test-run on C:/MIHA/Content Creation Workflow (double space) works; single space path is phantom [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 0.13 | PARTIAL | Archive or remove spike scripts, untrack __pycache__ and api-daemon.log (ask before deleting tracked files) | stepB4-archive.txt: rm_tmp.md, downgrades.psht, SOCIAL_MEDIA_SHORTS_AUTOMATION_BLUEPRINT.md moved to docs/archive/; stepB5-clips.txt: licensed clips untracked (kept on disk). __pycache__ and api-daemon.log still not han… |
| 0.14 | NOT_STARTED | README: how to make one video and env vars | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 0.15 | NOT_STARTED | docs/README.md index of all docs | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 0.16 | PARTIAL | Secrets scan clean; .env ignored; key only via env var | stepB1-gitignore.txt: .env is ignored and .env.example is tracked; a full secrets scan of history has not been run |
| 0.18 | NOT_STARTED | Replace docs/STATE_REPORT.md with a report generated from the tracker | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 1.03 | NOT_STARTED | Graph reachability test for 1.02 | not yet automated; isAllowedForward tests exist [status changed from verify to NOT_STARTED per Task 2 approval status fix] |
| 1.04 | NOT_STARTED | approveClaims refuses hash mismatch and undecided claims (test) | guard.test.ts has CLAIM_APPROVAL_HASH and CLAIM_NOT_APPROVED findings [status changed from verify to NOT_STARTED per Task 2 approval status fix] |
| 1.05 | PARTIAL | Editing the ledger after approval invalidates downstream (test) | not yet automated; would require re-running generateScript after ledger edit |
| 1.07 | NOT_STARTED | Resume after crash or restart at every state | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 1.09 | NOT_STARTED | E2E test IDEA to PACKAGED offline | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 1.12 | NOT_STARTED | Revision loop: fix scene N or fix line N re-runs only the affected steps | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 1.13 | PARTIAL | Invalidation map documented and tested (claims, script, audio, storyboard, render) | invalidation ideas noted; no formal map or test yet |
| 1.14 | NOT_STARTED | Project folder layout documented | not yet a single doc; projects/ dirs exist under ContentWorkflow/projects/ [status changed from verify to NOT_STARTED per Task 2 approval status fix] |
| 1.15 | NOT_STARTED | Legacy flow: keep readable or retire (decision) | STATE_REPORT.md still present; decision pending [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 2.01 | NOT_STARTED | Claude client wrapper (structured outputs, retries) | packages/claude-client/src/client.ts exists with retry logic [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 2.02 | NOT_STARTED | Record/replay transport, fails closed | packages/claude-client/src/fetch-transport.ts; not yet tested without key [status changed from verify to NOT_STARTED per Task 2 approval status fix] |
| 2.03 | NOT_STARTED | Budget cap and usage ledger | estimate-cost.js + cost.md; usage-ledger package exists [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 2.04 | NOT_STARTED | Model routing and config/models.json validation | config/models.json has v3Routes and tokenBudgets; getModelName() routes correctly [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 2.05 | NOT_STARTED | Untrusted-content / prompt-injection handling | numberGuard, wordingGuard, bannedPhraseGuard exist; injection guards in guards.ts [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 2.07 | NOT_STARTED | Confirm model IDs and prices on Anthropic's pricing page | prices hardcoded in scripts/estimate-cost.js; not verified externally [status changed from BU to NOT_STARTED per Task 2 approval status fix] |
| 2.08 | NOT_STARTED | Prompt caching for skill context (cost) | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 2.09 | PARKED_API | Live contract test (currently skipped) | packages/claude-client/src/live.contract.test.ts line 13: describe.skipIf(!live) (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 2.10 | PARKED_API | First live record run | requires ANTHROPIC_API_KEY and CONTENT_WORKFLOW_LIVE_CLAUDE=1 (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 2.11 | PARKED_API | Measured cost per episode | not available until live key is provided (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 3.01 | NOT_STARTED | channel-strategist | SKILL.md, references/, examples/, eval-cases.json (4 cases); lintSkills passes [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 3.02 | NOT_STARTED | claim-scout | SKILL.md, references/, examples/, eval-cases.json (4 cases); lintSkills passes [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 3.03 | NOT_STARTED | claim-verifier | SKILL.md, references/, examples/, eval-cases.json (4 cases); lintSkills passes [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 3.04 | NOT_STARTED | fact-check-gate | SKILL.md, references/, examples/, eval-cases.json (4 cases); lintSkills passes [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 3.05 | NOT_STARTED | script-architect | SKILL.md, references/, examples/, eval-cases.json (4 cases); lintSkills passes [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 3.06 | NOT_STARTED | hook-doctor | SKILL.md, references/, examples/, eval-cases.json (4 cases); lintSkills passes [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 3.07 | NOT_STARTED | humour-punchup (routed after script, before guards) | added to config/skills.json; routed in gate0.ts and runtime.ts; test passes [status changed from verify to NOT_STARTED per Task 2 approval status fix] |
| 3.08 | NOT_STARTED | narration-director | SKILL.md, references/, examples/, eval-cases.json (4 cases); lintSkills passes [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 3.09 | NOT_STARTED | storyboard-director | SKILL.md, references/, examples/, eval-cases.json (4 cases); lintSkills passes; catalog ids closed [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 3.10 | NOT_STARTED | visual-designer | SKILL.md, references/, examples/, eval-cases.json (4 cases); lintSkills passes [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 3.11 | NOT_STARTED | chart-builder | SKILL.md, references/, examples/, eval-cases.json (4 cases); lintSkills passes [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 3.12 | NOT_STARTED | compliance-reviewer (hook 2 s, source card, no advice, variation) | SKILL.md, references/, examples/, eval-cases.json (4 cases); lintSkills passes; variation vocabulary parity [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 3.13 | NOT_STARTED | package-builder | SKILL.md, references/, examples/, eval-cases.json (4 cases); lintSkills passes [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 3.14 | NOT_STARTED | lint:skills fails on missing or fewer than 4 eval cases | scripts/lint-skills.ts runs; counts eval cases per skill; bad file must fail [status changed from verify to NOT_STARTED per Task 2 approval status fix] |
| 3.15 | NOT_STARTED | Parameterized test: every failure example yields its named finding | not yet written; each eval case expect string should resolve to a real guard code [status changed from verify to NOT_STARTED per Task 2 approval status fix] |
| 3.16 | NOT_STARTED | Skill size budget (about 200 lines max) | count source lines per skill; most are 120–180 [status changed from verify to NOT_STARTED per Task 2 approval status fix] |
| 3.17 | NOT_STARTED | storyboard-director switched to the closed catalog ids | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 3.18 | NOT_STARTED | New skill: sound-director (music and SFX cues) | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 3.19 | NOT_STARTED | Acting and motion choices (casual animation) added to storyboard-director | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 3.20 | PARKED_API | Live quality eval: 13 skills × 3 ideas | requires API key to run Claude on 39 script ideas (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 3.21 | PARKED_API | Skill fixes from live results | pending live run output (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 4.08 | NOT_STARTED | variationGuard (format, hook layout, chart, background, camera) | not fully implemented; variation checks exist in guards.ts but not all vocabulary [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 4.14 | NOT_STARTED | catalogGuard (unknown ids fail closed) | not yet done; would validate storyboard/asset ids against config/catalog.json [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 4.15 | NOT_STARTED | castVariationGuard (vs last 5 episodes) | not yet implemented; concept noted; no test [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 4.17 | BLOCKED_AGENT | layoutOverlapGuard (objects, text, characters, over time) | stepB2-layout.txt: layout-engine test imports and a bad gap fixture fixed, 10 tests pass; the layoutOverlapGuard over time is still unimplemented |
| 4.18 | NOT_STARTED | motionSafetyGuard (no flicker, no motion into edge strips) | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 4.19 | PARTIAL | audioGuard (loudness, true peak, ducking depth, SFX density, clipping) | stepB3-audio.txt: config/audio.json is real JSON read by mix.ts with tests; stepE-mix.txt: loudness/true-peak/ducking measured. SFX density and clipping guard checks are not implemented as tests. |
| 4.20 | NOT_STARTED | assetGuard (license, logos) | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 4.21 | NOT_STARTED | docs/guard-map.md lists every guard, state, blocks or warns | not yet written; would list all guard rows and their status [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 5.03 | NOT_STARTED | User-supplied sources (URLs, pasted text) accepted | not yet implemented; claim-scout accepts URLs but no fetch yet [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 5.04 | NOT_STARTED | URL fetch and clean text into an untrusted source store | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 5.05 | NOT_STARTED | Source excerpt shown next to each claim in review | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 5.06 | NOT_STARTED | --research via the API's web search tool: SDK support check (no paid call) | no @anthropic-ai/sdk installed; research-flag-check.txt reports skip, no paid call [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 5.07 | PARKED_API | --research live test | would need ANTHROPIC_API_KEY (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 5.08 | NOT_STARTED | Claim review page or CLI: approve, edit, remove per claim | CLI not yet; /api/projects/:id/claims/approve endpoint exists [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 5.09 | NOT_STARTED | Source freshness check (stale date warning) | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 5.10 | NOT_STARTED | Derived numbers and chart data provenance | derivedNumberGuard in guards.ts; evaluateExpression + DERIVED_INPUT tested [status changed from verify to NOT_STARTED per Task 2 approval status fix] |
| 6.04 | NOT_STARTED | Characters: 2 in slice; target 8 archetypes | slice had 2 chars (seated + standing); tracker row for 8 archetypes not implemented [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 6.06 | NOT_STARTED | Age bands, builds, outfits per archetype | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.07 | NOT_STARTED | Expressions: 3 in slice; target 8 | slice had 3 expressions (neutral, concerned, relieved); config/visual-style.json has only 3 [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 6.08 | NOT_STARTED | Poses/actions: 3 in slice; target 10+ | slice had 3 poses (seated, standing, gesturing); target list: 10+ types [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 6.10 | NOT_STARTED | Blink, breathing, head bob (idle) | not yet implemented; would add idle animation states [status changed from verify to NOT_STARTED per Task 2 approval status fix] |
| 6.11 | NOT_STARTED | Backgrounds: 2 in slice; target 6 | slice had 2 backgrounds (navy open-office + warm meeting-room); target 6 [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 6.12 | NOT_STARTED | Background parallax layers and time-of-day tint | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.14 | NOT_STARTED | QuestionCard | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.15 | NOT_STARTED | ArtifactPop (document, payslip, email, resume, headline, receipt) | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.16 | NOT_STARTED | ChartLine | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.17 | NOT_STARTED | StatCompare | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.18 | NOT_STARTED | PercentFill | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.19 | NOT_STARTED | PunchlineCard | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.20 | NOT_STARTED | CommentCard | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.21 | NOT_STARTED | CtaQuestion | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.22 | NOT_STARTED | TranslatorSplit | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.23 | NOT_STARTED | Sting (channel intro or outro) | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.24 | NOT_STARTED | Interactive props: laptop with live content, coffee steam, sticky notes, paper stack, phone notification buzz, calendar flip, org-chart boxes, payslip counter, calculator, clock | interactive props (laptop+phone) implementation not yet frame-verified |
| 6.25 | NOT_STARTED | CaptionTrack current-word highlight synced to word timestamps | not fully measured; caption timing exists but sync not verified frame-by-frame [status changed from verify to NOT_STARTED per Task 2 approval status fix] |
| 6.26 | NOT_STARTED | Layout slot system: named regions per layout, components snap to slots | layout slot system violates safe zones (found 1840 bottom exceeds 1920 canvas) |
| 6.27 | NOT_STARTED | Layout templates (hook-number, hook-question, evidence-chart, dialogue, reaction, translator-split, cta) | not yet done; spec in Task 3 [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.29 | PARTIAL | Casual acting rules, no static talking-head longer than 1.5 s, measured | casual acting rules spec written but no frame-by-frame measurement of static >1.5s guard |
| 6.30 | PARTIAL | Hook-first-second rule (motion in the first 0.3 s, hook text visible within 0.5 s) | hook-first-second rule spec written but no measurement of motion in first 0.3s |
| 6.31 | NOT_STARTED | Storyboard schema with closed vocabulary and generated config/catalog.json | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.32 | NOT_STARTED | Generalized measurement script for any render (safe zone, contrast, source card, overlap, motion) | generalized measurement script not yet parametrized for any render |
| 6.33 | NOT_STARTED | Draft (fast) mode, labeled DRAFT | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.34 | NOT_STARTED | Render performance measured for a 45 s episode | not yet done; last render 45.51s for 360 frames [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.35 | NOT_STARTED | Visual regression frames for key components | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 6.36 | NOT_STARTED | Legacy FFmpeg drawtext renderer: keep as draft or retire (decision) | discussed; FFmpeg renderer still compiled and used for QC [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 7.03 | NOT_STARTED | TTS real-time factor measured | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 7.04 | NOT_STARTED | Alignment real-time factor and accuracy sample | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 7.05 | NOT_STARTED | Word timestamps drive scene cuts and caption highlight | not yet measured frame-by-frame; caption JSON exists but sync not verified [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 7.06 | NOT_STARTED | Pronunciation overrides with tests (401(k), RIF, WARN Act, YoY, BLS, Challenger) | pronunciation.json exists; test cases not yet written [status changed from verify to NOT_STARTED per Task 2 approval status fix] |
| 7.07 | NOT_STARTED | Amplitude envelope export as a pipeline step (not a script) | envelope.json computed from placeholder-narration.wav; not yet a pipeline step [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 7.08 | NOT_STARTED | Music bed: assets/music/, license files, selection, loop, fade | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 7.09 | PARTIAL | SFX library synthesized in code first (pop, whoosh, ping, typing, paper, soft thud, record-scratch) | code-synthesized SFX list documented in config/audio.json; user confirmed decisions release block; SFX: pop/whoosh/ping/typing/paper/thud/scratch in audio.json |
| 7.10 | PARTIAL | SFX cue schema in the storyboard (sfx[] at a word or time) | SFX cue schema written but not tied to actual storyboard events in a render |
| 7.11 | PARTIAL | Ducking: music under voice, SFX under voice, depth measured | stepE-mix.txt: sidechain ducking applied from config (ratio 3.55 = 11 dB); integrated bed level drops 2.80 dB under voice. Per-frame duck depth and SFX-specific depth are not measured. |
| 7.13 | NOT_STARTED | Voice disclosure metadata in the package | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 7.14 | NOT_STARTED | Dead-air trim; first sound within 0.3 s | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 7.16 | NOT_STARTED | Creator voice override import | not applicable yet; marked deferred [status changed from DF to NOT_STARTED per Task 2 approval status fix] |
| 8.02 | REPORTED_DONE | Analysis of the 8 clips: frames, palette, objects, motions, layout, sound | style reference analysis completed in docs/style-reference-analysis.md; clip measurements saved |
| 8.03 | PARTIAL | docs/visual-style.md rewritten from the analysis | visual-style.md link added but no new layout rules from clip analysis yet |
| 8.04 | NOT_STARTED | assets/user/ folder support | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 8.05 | NOT_STARTED | Stock b-roll provider (Pexels, Pixabay) | user decided against live keys; marked deferred [status changed from DF to NOT_STARTED per Task 2 approval status fix] |
| 8.06 | NOT_STARTED | Asset ledger and credits for every non-generated asset | concept exists; not yet implemented per-asset [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 8.07 | NOT_STARTED | Provider terms re-check before any API use | user decided no live API keys without approval; marked deferred [status changed from DF to NOT_STARTED per Task 2 approval status fix] |
| 9.01 | NOT_STARTED | 10-file package writer | produce_short_video produces output package; 6 files in slice-src/ plus MP4, PNGs, JSON [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 9.02 | NOT_STARTED | Fixture watermark and refusal | reference.test.ts and produce.test.ts assert watermark and gate refusal [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 9.03 | NOT_STARTED | qc-report.json (ffprobe, loudness) | slice-ffprobe.json; slice-report.json with pass:true; ffprobe fields [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 9.04 | NOT_STARTED | Compliance checklist, credits, publish-pack (metadata only, no publishing) | config/visual-style.json; config/theme.json; no hex; render-report.json pattern [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 9.05 | NOT_STARTED | Final-quality gate for real episodes | not yet implemented; would combine all guard results [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 9.06 | NOT_STARTED | Cover image from a frame with the hook text | not yet done; would grab frame from render [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 9.07 | NOT_STARTED | Transcript and SRT | captions JSON can be exported as SRT; format known [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 9.08 | NOT_STARTED | Duration check against the format range | slice duration 12.000 s within 15–55 s range; test would check range [status changed from RD to NOT_STARTED per Task 2 approval status fix] |
| 10.01 | NOT_STARTED | npm run make -- --idea "..." | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 10.02 | NOT_STARTED | Format rotation history persisted | not yet done; would persist in project.json or a sidecar [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 10.03 | NOT_STARTED | Cast, background and layout picker using variation history | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 10.04 | NOT_STARTED | Review 1 page: claims with sources, script, humor lines, cost estimate | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 10.05 | NOT_STARTED | Review 2 page: player, QC, credits, scene list, fix scene N | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 10.06 | NOT_STARTED | --dry mode (replay and fixtures) | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 10.07 | NOT_STARTED | Per-stage time and cost printed | not yet done; cost.md provides stage costs but not per-run [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 10.08 | NOT_STARTED | Stage failure messages, retry, resume | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 10.09 | NOT_STARTED | Per-run folder and logs | not yet done; would add run-id to project.json [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 10.10 | NOT_STARTED | CLI help text | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 11.01 | BLOCKED_USER | User creates API key and sets a spending limit in the Console | user must create key; no key in repo; ANTHROPIC_API_KEY env var documented in live-test-plan.md |
| 11.02 | PARKED_API | Unskip live contract test | packages/claude-client/src/live.contract.test.ts line 13 (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 11.03 | PARKED_API | Text-only record run (idea to storyboard JSON), cap 1 USD | requires API key; estimate $0.1414 < $1.00 cap (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 11.04 | PARKED_API | Live skill eval (13 skills × 3 ideas, finding codes) | would need ANTHROPIC_API_KEY; 39 calls (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 11.05 | PARKED_API | Fix skills from results | pending live run output (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 11.06 | PARKED_API | Turn recordings into replay fixtures, retire hand-written ones | pending live run output (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 11.07 | PARKED_API | Live --research test | requires web-search tool; SDK does not support it locally (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 11.08 | PARKED_API | Full live episode: measured cost and time | not available without key (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 11.09 | PARKED_API | Cost tuning from measured usage | pending 11.08 output (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 11.10 | PARKED_API | 3 real episodes end to end, variation check | pending 11.08 output (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 12.01 | NOT_STARTED | First 10 episode ideas (pillar and format rotation) | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 12.02 | NOT_STARTED | Fact-check routine per episode (time-boxed) | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 12.03 | NOT_STARTED | Voice decision with A/B listening | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 12.04 | NOT_STARTED | Platform disclosure settings for manual upload | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 12.05 | NOT_STARTED | Test the video on real phones | user decision; no phone lab on this machine [status changed from BU to NOT_STARTED per Task 2 approval status fix] |
| 13.01 | NOT_STARTED | S1: fixture episode offline, idea to package, all guards green | not yet done; depends on Phases 1–9 [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 13.02 | PARKED_API | S2: live idea to video, at most 2 reviews, cost under $0.25 measured | depends on key; estimate $0.1414 < $0.25 (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 13.03 | NOT_STARTED | S3: 5 episodes with no repeated cast, background and hook-layout combination | depends on live results; PA = possible but not yet run [status changed from PA to NOT_STARTED per Task 2 approval status fix] |
| 13.04 | NOT_STARTED | S4: failure fixtures refuse (unsourced stat, advice, injection, overlap, loudness) | depends on guards 4.17–4.19 [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 13.05 | NOT_STARTED | S5: restart and resume mid-run | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 13.06 | NOT_STARTED | Definition-of-done checklist from the master prompt section 15 | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 13.07 | NOT_STARTED | Docs complete (README, user guide, troubleshooting) | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 13.08 | NOT_STARTED | Final state report generated from the tracker | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |

Open rows: 154.
