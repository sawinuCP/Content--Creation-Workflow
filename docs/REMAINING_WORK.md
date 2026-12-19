# Remaining Work

Generated from `docs/MASTER_TRACKER.json` by `npm run tracker:summary`. Do not edit by hand.

Rows: 235 across 16 phases.

## Status x Phase

| Phase | DONE_VERIFIED | PARTIAL | NOT_STARTED | PARKED_API | BLOCKED_USER | BLOCKED_AGENT | DEFERRED | DROPPED | EXTRA | Total |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Phase 0: Repo, environment, hygiene | 16 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 18 |
| Phase 1: Orchestrator, state machine, gates | 8 | 2 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 15 |
| Phase 2: LLM layer (offline parts) | 1 | 0 | 7 | 3 | 0 | 0 | 0 | 0 | 0 | 11 |
| Phase 3: Skills (13) | 16 | 0 | 3 | 2 | 0 | 0 | 0 | 0 | 0 | 21 |
| Phase 4: Guards | 14 | 1 | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 21 |
| Phase 5: Research and claims | 2 | 0 | 7 | 1 | 0 | 0 | 0 | 0 | 0 | 10 |
| Phase 6: Visual engine (Remotion) | 8 | 4 | 24 | 0 | 0 | 0 | 0 | 0 | 0 | 36 |
| Phase 7: Audio | 6 | 3 | 7 | 0 | 0 | 0 | 0 | 0 | 0 | 16 |
| Phase 8: Assets and style reference | 1 | 2 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 7 |
| Phase 9: Package and QC | 7 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 8 |
| Phase 10: One command and review pages | 1 | 1 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 10 |
| Phase 11: Live tests (PARKED until the API key is ready) | 0 | 0 | 0 | 9 | 1 | 0 | 0 | 0 | 0 | 10 |
| Phase 12: Content operations (human) | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 5 |
| Phase 13: Final acceptance | 0 | 0 | 7 | 1 | 0 | 0 | 0 | 0 | 0 | 8 |
| Phase 14: Prompt 13 repairs (audio, timing, themes, visual kit, Docker) | 7 | 2 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 10 |
| Phase 15: Realism and motion master prompt (2026-12-17) | 11 | 11 | 5 | 0 | 1 | 0 | 0 | 1 | 0 | 29 |
| **Totals** | 98 | 29 | 89 | 16 | 2 | 0 | 0 | 1 | 0 | 235 |

## Open work

Rows not marked DONE_VERIFIED, in tracker order. Evidence strings cite files under
`docs/AUDIT_EVIDENCE/` where a measurement exists.

| ID | Status | Task | Evidence |
|---|---|---|---|
| 0.02 | PARTIAL | One commit per step with the co-author trailer | Prompt 11 commits carry the Co-Authored-By trailer; Prompt 12 reconcile commits do not, and history is not rewritten. Trailer required for future commits. |
| 0.16 | PARTIAL | Secrets scan clean; .env ignored; key only via env var | npm run secrets-scan (scripts/secretsScan.ts, 6 tests) passes on tracked files; git history not scanned. |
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
| 3.17 | NOT_STARTED | storyboard-director switched to the closed catalog ids | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 3.18 | NOT_STARTED | New skill: sound-director (music and SFX cues) | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 3.19 | NOT_STARTED | Acting and motion choices (casual animation) added to storyboard-director | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 3.20 | PARKED_API | Live quality eval: 13 skills × 3 ideas | requires API key to run Claude on 39 script ideas (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 3.21 | PARKED_API | Skill fixes from live results | pending live run output (unparks_when: user provides ANTHROPIC_API_KEY and sets CONTENT_WORKFLOW_LIVE_CLAUDE=1) |
| 4.08 | NOT_STARTED | variationGuard (format, hook layout, chart, background, camera) | not fully implemented; variation checks exist in guards.ts but not all vocabulary [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 4.14 | NOT_STARTED | catalogGuard (unknown ids fail closed) | not yet done; would validate storyboard/asset ids against config/catalog.json [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 4.15 | NOT_STARTED | castVariationGuard (vs last 5 episodes) | not yet implemented; concept noted; no test [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 4.18 | NOT_STARTED | motionSafetyGuard (no flicker, no motion into edge strips) | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 4.19 | PARTIAL | audioGuard (loudness, true peak, ducking depth, SFX density, clipping) | step1-mix.txt now measures duck depth 11.00 dB music and 23.73 dB sfx, loudness and true peak; SFX density and clipping guard tests are still missing. |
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
| 6.04 | PARTIAL | Characters: 2 in slice; target 8 archetypes | packages/composition-templates/src/kit/rig.ts is a parametric SVG rig with four poses; the 7-scene fixture uses one cast, so eight archetypes are not sampled yet. |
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
| 6.27 | PARTIAL | Layout templates (hook-number, hook-question, evidence-chart, dialogue, reaction, translator-split, cta) | step5-table.txt covers hook, context, chart, quote, artifact, source-card and payoff; dialogue, reaction and translator-split templates are not built. |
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
| 7.05 | PARTIAL | Word timestamps drive scene cuts and caption highlight | step3-timing.txt emits per-word timings in out/timing-episode-d.json, but scene cuts and caption highlight do not consume them yet. |
| 7.07 | NOT_STARTED | Amplitude envelope export as a pipeline step (not a script) | envelope.json computed from placeholder-narration.wav; not yet a pipeline step [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 7.08 | NOT_STARTED | Music bed: assets/music/, license files, selection, loop, fade | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 7.09 | PARTIAL | SFX library synthesized in code first (pop, whoosh, ping, typing, paper, soft thud, record-scratch) | code-synthesized SFX list documented in config/audio.json; user confirmed decisions release block; SFX: pop/whoosh/ping/typing/paper/thud/scratch in audio.json |
| 7.10 | PARTIAL | SFX cue schema in the storyboard (sfx[] at a word or time) | SFX cue schema written but not tied to actual storyboard events in a render |
| 7.13 | NOT_STARTED | Voice disclosure metadata in the package | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 7.14 | NOT_STARTED | Dead-air trim; first sound within 0.3 s | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 7.16 | NOT_STARTED | Creator voice override import | not applicable yet; marked deferred [status changed from DF to NOT_STARTED per Task 2 approval status fix] |
| 8.02 | PARTIAL | Analysis of the 8 clips: frames, palette, objects, motions, layout, sound | docs/style-reference-analysis.md exists (agent-written, 256 lines); not independently checked against the clips except my own viewing in docs/style-reference-observations.md |
| 8.03 | PARTIAL | docs/visual-style.md rewritten from the analysis | visual-style.md link added but no new layout rules from clip analysis yet |
| 8.04 | NOT_STARTED | assets/user/ folder support | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 8.05 | NOT_STARTED | Stock b-roll provider (Pexels, Pixabay) | user decided against live keys; marked deferred [status changed from DF to NOT_STARTED per Task 2 approval status fix] |
| 8.06 | NOT_STARTED | Asset ledger and credits for every non-generated asset | concept exists; not yet implemented per-asset [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 8.07 | NOT_STARTED | Provider terms re-check before any API use | user decided no live API keys without approval; marked deferred [status changed from DF to NOT_STARTED per Task 2 approval status fix] |
| 9.05 | PARTIAL | Final-quality gate for real episodes | QC gate exists (qc.passed controls the exit code); the extra "real episode" rules (no fixture, human review 2 recorded) are not wired because real episodes need the API stages. |
| 10.01 | NOT_STARTED | npm run make -- --idea "..." | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 10.02 | NOT_STARTED | Format rotation history persisted | not yet done; would persist in project.json or a sidecar [status changed from PT to NOT_STARTED per Task 2 approval status fix] |
| 10.03 | NOT_STARTED | Cast, background and layout picker using variation history | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 10.04 | NOT_STARTED | Review 1 page: claims with sources, script, humor lines, cost estimate | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 10.05 | NOT_STARTED | Review 2 page: player, QC, credits, scene list, fix scene N | not yet done [status changed from NS to NOT_STARTED per Task 2 approval status fix] |
| 10.07 | PARTIAL | Per-stage time and cost printed | make prints per-stage seconds and stores them in manifest.json; cost is not printed because no model calls exist yet. |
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
| 14.08 | PARTIAL | Docker build and render with the pinned Remotion image | step7-build.txt: docker build tagged content-workflow/remotion-renderer:4.0.548. step7-run.txt: --network none render reached done with totalFrames=90. step7-probe.txt: h264, 1080x1920, 30/1 fps, 3.000 s, video-only, 20… |
| 14.09 | PARTIAL | Word timings drive scene cuts and caption highlight | Narration now built from script beats, timing keyed to episodeId + spoken-text hash with a stale guard (scripts/episodeLoad.test.ts); word-driven cuts exist, final audit still open. |
| 14.10 | NOT_STARTED | Eight character archetypes and the full layout-template list | step5-table.txt proves the parametric rig and 7 scene-kind templates, but the fixture uses one cast and does not cover dialogue, reaction or translator-split templates; rows 6.04 and 6.27 remain partial. |
| 15.08 | PARTIAL | Cinematic layer in Remotion (camera moves, grain, vignette, grade, light leaks) | cinematic.tsx: slow camera push, vignette, soft light leak, film grain, all from theme colours; storyboard look 'clean'\|'cinematic' (default cinematic). Stills compared clean vs cinematic. Missing: depth parallax camera… |
| 15.09 | PARTIAL | Composition: no accidental empty areas, larger characters, safe areas | Floor now continues under the captions to the bottom edge (UnderFloor) instead of a flat empty tint; hero-side character column is half the width and taller. Still weak: small text in cards, empty area above hero cards,… |
| 15.10 | NOT_STARTED | Free stock footage retrieval (Pexels/Pixabay) with provenance file | Needs the user's approval and a free API key. |
| 15.11 | NOT_STARTED | Local stills + depth parallax (Z-Image/FLUX klein + Depth Anything V2 Small) | Needs the user's GPU details. Research says 15-20 s per still on 8 GB. |
| 15.12 | NOT_STARTED | Emotion-aware narration and subtitles (emphasis, pauses, prosody) | Kokoro only has speed; engine switch (Chatterbox/Qwen3-TTS) researched but not tested. |
| 15.13 | PARTIAL | Object placement validation (collisions, bounds, safe areas) | scripts/frameChecks.ts layoutCheck covers boxes and caption box; no motion-path or collision-over-time check yet. |
| 15.14 | NOT_STARTED | Architecture audit and prioritised backlog |  |
| 15.15 | NOT_STARTED | 30-video benchmark (offline fixture scripts) | User chose offline-only fixtures. Blocked until 15.08-15.13 are done. |
| 15.16 | BLOCKED_USER | User watches the three new episode videos and reports visual issues | Prompt 33 sent to the agent; no videos reported yet. |
| 15.17 | PARTIAL | Full-screen layouts: content from top margin to footer, 100 px side margin surviving punch-in/push, hero 1.6x / duo 1.4x scale | Stills of e-myth and f-howto checked visually; npm run verify 591 passed. Not yet re-rendered as MP4 or motion-checked; some scenes still leave a gap above the footer. |
| 15.18 | PARTIAL | Silent tail (1.2 s) + end fade, tailSec in timing | Unit tests pass; fixture timing regenerated. Rendered-video check of the tail not yet done. |
| 15.19 | PARTIAL | Pixabay fetcher scripts/pixabay.ts (env key, 24h cache, provenance, --apply to storyboard) + media scrim and Ken Burns in renderer | pixabay.test.ts 5 passed; renderer still with a synthetic local image shows photo behind graphics. Not run against the live API (key not yet used). Live fetch verified on user machine (Prompt 35): scripts/pixabay.ts ret… |
| 15.20 | PARTIAL | Shot planner: six narrative structures (story, myth, process, compare, evidence, qa) with different layouts/settings/themes/cast for the mock planner | mockIdea.test.ts: 30 benchmark ideas give >=5 structures, >=4 themes, no layout signature >10 times, and all 30 pass spec checks with estimated timing; stills of three structures reviewed. Scripts (spoken lines) are sti… |
| 15.21 | PARTIAL | Restore the other agent's renderer wiring lost in its merge commit b8c70e3 (ComparisonStage/EvidenceFocus/TimelineReveal/BeforeAfter cases, timed reveal/focus actions, media framing + trim, media layers) on top of full-… | components.tsx re-wired; npm run verify green; stills of ComparisonStage scenes checked in full-screen hero layout (scale 1.12; word-fit fix cardFontSize). Real MP4 render not yet re-run. |
| 15.24 | PARTIAL | Theme selection: any config/themes file via --theme or storyboard themePreference (episode-d, make, spec-checks, benchmark) | themes.test.ts; episodes/mockIdea tests green. Dark themes (midnight-data, sunny-pop, teal-office) not yet check-frames-verified on a real render. |
| 15.28 | PARTIAL | Realism gap: media-review.json log of shortlisted/rejected/chosen stock with reasons (--reject), shot-type guidance, capabilities for document close-up, quote card, map and phone capture | pixabayReview.test.ts passes. Map and phone-screen shots remain requires-implementation; no photoreal generation (external provider). |
| 15.29 | PARTIAL | Housekeeping: unused-variable lint warnings fixed (81 to 3), vendored .agents skills excluded from eslint | Remaining: 3 any-type warnings; leftover ContentWorkflow/, latest news/, downgrades.ps1 await the owner's decision; no render-level golden-frame test without Docker. |

Open rows: 136.
