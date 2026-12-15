# Decisions

Append-only. Each decision records context, choice, and consequence.

## D-001 — v2 spec file missing
- Date: 2026-12-11
- Context: Phase 0 recon asked for `shorts-workflow-local-v2.md` in the repository.
  It does not exist anywhere in the checkout.
- Decision: Use the v3 enhancement brief supplied in conversation plus the repo's
  `SOCIAL_MEDIA_SHORTS_AUTOMATION_BLUEPRINT.md`, `README.md`, and existing code as the
  source of truth. Do not invent v2 requirements that are not in those sources.
- Consequence: `PLAN.md` records the v3 gap analysis directly from the observed codebase.
  If the user later supplies the v2 file, reconcile it before further v3 work.

## D-002 — Repository is not a git repository
- Date: 2026-12-11
- Context: The v3 process asks for small commits per work package. `git status` is not
  available here (no `.git` directory).
- Decision: Keep changes small and reviewable, run tests after each work package, and
  record the deviation here. Do not initialise a git repository without the user's consent.
- Consequence: There is no commit history for v3 work; `PLAN.md` is the progress log.

## D-003 — Additive v3 state machine
- Date: 2026-12-11
- Context: Existing projects and tests depend on the v1 `IDEA … DELIVERED` flow.
- Decision: Add `CLAIMS_DRAFT`, `CLAIMS_VERIFIED`, and `PACKAGED` states and keep every
  legacy transition valid. v3 projects use the claim path; legacy projects remain readable.
- Consequence: `isAllowedForward` supports both flows. Gate 0 is additive and does not
  change existing gate 1/2/3 behaviour.

## D-004 — Guards are pure and deterministic
- Date: 2026-12-11
- Context: Numbers, banned phrases, safe zones, durations, contrast, and variation are
  checkable without a model.
- Decision: Implement all guards as pure functions returning structured findings. Models
  may propose content, but code decides pass/fail.
- Consequence: Guards are cheap to test offline and can run in the UI, CLI, and package step.

## D-005 — Fixtures are visibly marked and blocked by default
- Date: 2026-12-11
- Context: Sample statistics must never look real or ship accidentally.
- Decision: Every fixture artifact carries `"fixture": true`; the rendered video includes a
  persistent `FIXTURE: DO NOT PUBLISH` watermark; packaging refuses fixtures unless the
  caller explicitly passes `--allow-fixture`.
- Consequence: Fixture renders are for QA only; a second explicit action is required to
  produce a fixture package.

## D-006 — Sample render uses host FFmpeg, not Remotion
- Date: 2026-12-11
- Context: The definition of done requires offline `sample:render` for all fixtures.
  Remotion requires Docker and is opt-in.
- Decision: `sample:render` composes a deterministic vertical video with host FFmpeg
  (`lavfi` colour plates + drawtext + a silent AAC track for QA). Remotion stays optional;
  narration audio is not required to validate the package shape.
- Consequence: Fixtures render anywhere FFmpeg is installed; visual richness is limited
  until the deferred AI visual stage lands.

## D-007 — Replay is a transport, not a new provider
- Date: 2026-12-11
- Context: `LLM_MODE=replay` must run offline and free.
- Decision: Implement replay as a `ClaudeTransport` selected by `LLM_MODE`. Record mode
  wraps the live transport and writes canonical JSON. Replay mode never falls back to the
  network; a missing recording fails closed.
- Consequence: Tests can record once, replay forever, and prove no network usage.

## D-008 — No new heavyweight dependencies
- Date: 2026-12-11
- Context: v3 can be built with Node, existing packages, and FFmpeg.
- Decision: Do not add image/LLM/vector libraries. Add no dependency for hashing, config,
  contrast maths, or fixture rendering.
- Consequence: Implementation is small and auditable; future AI vision/music stages can add
  dependencies only after explicit user approval.

## D-009 — Gate 0 can start from `BRIEF_DRAFT`
- Date: 2026-12-11
- Context: New projects are created in `BRIEF_DRAFT`, but the v3 claim path starts at
  `CLAIMS_DRAFT`. Without an edge, gate 0 could not run on any newly created project.
- Decision: Add `BRIEF_DRAFT → CLAIMS_DRAFT` as a forward edge. `approveClaims` advances a
  project from `IDEA` or `BRIEF_DRAFT` into `CLAIMS_DRAFT` before writing the approval.
- Consequence: Legacy brief flow is unchanged; a project can choose the v3 claim path at any
  time before scripting.

## D-010 — `sample:render` accepts bare positional arguments
- Date: 2026-12-11
- Context: On this Windows setup, `npm run sample:render -- --episode B` forwards only `B`
  to the script; the `--episode` token is dropped. The same happens for `--no-allow-fixture`.
- Decision: Parse normal flags first, then accept bare positional values. A single token is
  treated as the episode; `no-allow-fixture` is recognised as an override token.
- Consequence: Both `npm run sample:render -- --episode B` and
  `npx tsx scripts/sample-render.ts --episode B` select episode B; the refusal path still
  works from either launcher.

## D-011 — Fixture watermark is part of `publish-pack.json`
- Date: 2026-12-11
- Context: `fixtureGuard` requires every fixture artifact string to contain
  `FIXTURE: DO NOT PUBLISH`, but the publish pack only carried `fixture: true`.
- Decision: Add an optional `watermark` field to `PublishPack` and set it to
  `FIXTURE: DO NOT PUBLISH` for fixture packages. Update the JSON schema accordingly.
- Consequence: The JSON package itself is unmistakably a fixture; non-fixture packages omit
  the field.

## D-012 — Slow narration tests get explicit timeouts
- Date: 2026-12-11
- Context: Two CPU narration tests run real TTS/alignment and take 100–290 s on this machine.
  They used the 60 s default and timed out, leaving `npm test` red for environmental reasons.
- Decision: Raise only those two test timeouts (240 s and 420 s). No production code changes.
- Consequence: `npm test` completes green in about 8 minutes on this machine; nothing is skipped.

## D-013 — Cost formula corrected: config/models.json prices are per 1M tokens
- Date: 2026-12-11
- Context: The initial cost report used per-K token prices ($0.1 per 1K), inflating costs ~1000x. The prices in `config/models.json` are per 1M tokens.
- Decision: Write `scripts/estimate-cost.js` using the formula `cost = sum(input/1M * inputPerM + output/1M * outputPerM + cache/1M * cachePerM)`. The correct cost per episode is $0.1162, well below the $0.25 target.
- Consequence: Decisions D-014 and D-017 that were based on the inflated cost are revisited; the $0.25 target is achievable without creator-owned recordings.

## D-014 — 12 skills from master prompt: 2 match by name, 10 need adding or updating
- Date: 2026-12-11
- Context: Only `narration-director` and `storyboard-director` match by name with existing skills. The remaining 10 skills from the master prompt catalog (humour-punchup, risk-review, series-planner, comment-reply-planner, final-quality-review, and 5 others) differ from the 12 skills in `config/skills.json`.
- Decision: Add `humour-punchup` skill with proper SKILL.md, references, examples, and eval cases. Update all 12 `config/skills.json` skills to have 4 eval cases each (2 good, 1 near-miss, 1 failure failing a named guard). Document which master-prompt skills are extra vs. which config skills are extra.

## D-015 — Theme single source of truth: config/theme.json
- Date: 2026-12-11
- Context: Three sources of theme values existed: `config/theme.json` (220/360/72/72, caption 56px), Remotion `Short.tsx` (0.16/0.18/0.08 of canvas), and master prompt (top 290, bottom 420, left 60, right 130, caption ~68px). The 72px right margin was too small for YouTube Shorts UI.
- Decision: Use `config/theme.json` as the single source of truth. Update `Short.tsx` to read safeZones, caption size, and colors from `theme.json`. Adopt master prompt values (top 290, bottom 420, left 60, right 130, caption 68px). Record the reconciliation in `docs/STATE_REPORT.md`.

## D-016 — Gate bypass paths closed in transition rules
- Date: 2026-12-11
- Context: The forward transitions in `packages/domain-schemas/src/transitions.ts` previously allowed `BRIEF_APPROVED → SCRIPT_DRAFT` and `BRIEF_APPROVED → RESEARCH_READY → SCRIPT_DRAFT` without passing through `CLAIMS_VERIFIED`. These have been replaced with `BRIEF_APPROVED → CLAIMS_DRAFT`, `BRIEF_APPROVED → CLAIMS_VERIFIED`, and `RESEARCH_READY → CLAIMS_DRAFT`, ensuring all paths to `SCRIPT_DRAFT` and later go through the human claim gate.
- Consequence: All v3 projects must go through the claim gate. The `BRIEF_DRAFT → CLAIMS_DRAFT` edge (D-009) allows new projects to enter the claim path from the legacy brief state, but no edge allows skipping from `BRIEF_DRAFT` or `IDEA` directly to `SCRIPT_DRAFT` or later.

## D-017 — FFmpeg renderer now reads safe zones from theme.json
- Date: 2026-12-11
- Context: The FFmpeg render pipeline (`packages/media-production-tool/src/compose.ts` and `packages/media-production-tool/src/renderers/ffmpeg.ts`) had hardcoded `SAFE_TOP = 0.14` for caption positioning. This has been replaced with reading `theme.json.safeZones.topPx` (value: 290) at render time.
- Consequence: Caption position now uses the reconciled theme values (top 290px for 1080p canvas), consistent with the single source of truth.

## D-018 — RESEARCH_READY → SCRIPT_DRAFT now routes through CLAIMS_DRAFT
- Date: 2026-12-11
- Context: The forward transition `RESEARCH_READY → SCRIPT_DRAFT` was a potential gate bypass, allowing projects to skip the claims verification step. It has been changed to `RESEARCH_READY → CLAIMS_DRAFT`, ensuring all paths go through `CLAIMS_DRAFT → CLAIMS_VERIFIED → SCRIPT_DRAFT`.
- Consequence: No project can reach `SCRIPT_DRAFT` or later without passing the human claim gate, including through the `RESEARCH_READY` legacy path.

## D-019 — Direct `BRIEF_APPROVED → CLAIMS_VERIFIED` edge removed
- Date: 2026-12-11
- Context: A direct forward edge `BRIEF_APPROVED → CLAIMS_VERIFIED` was present in the transition rules, allowing projects to skip the claims verification step (`CLAIMS_DRAFT` and the human approval hash check). This edge was removed to enforce that `CLAIMS_VERIFIED` must be reachable only through `approveClaims` with a matching ledger hash.
- Decision: Removed the direct `BRIEF_APPROVED → CLAIMS_VERIFIED` edge from `FORWARD_TRANSITIONS` in `packages/domain-schemas/src/transitions.ts`. The only valid paths to `CLAIMS_VERIFIED` are now: `BRIEF_APPROVED → CLAIMS_DRAFT → CLAIMS_VERIFIED` (human gate) and `RESEARCH_READY → CLAIMS_DRAFT → CLAIMS_VERIFIED`.
- Consequence: No project can reach `CLAIMS_VERIFIED` (and therefore `SCRIPT_DRAFT` and later) without a pinned approval hash from gate 0. This closes the bypass path that the direct edge represented.

## D-021 - Human review points in the default path (gate 0 preserved)

- Date: 2026-12-12
- Context: Five transitions are marked `humanGate: true` in `packages/domain-schemas/src/transitions.ts`: `CLAIMS_DRAFT -> CLAIMS_VERIFIED` (gate 0), `BRIEF_DRAFT -> BRIEF_APPROVED`, `SCRIPT_DRAFT -> SCRIPT_APPROVED`, `ASSETS_READY -> STORYBOARD_APPROVED`, and `PREVIEW_RENDERED -> PREVIEW_APPROVED`.
- Default path today: `IDEA -> BRIEF_DRAFT -> CLAIMS_DRAFT -> CLAIMS_VERIFIED -> SCRIPT_DRAFT -> ...`. This path never enters `BRIEF_APPROVED`. `BRIEF_APPROVED` is therefore skipped by both `IDEA -> CLAIMS_DRAFT` and `BRIEF_DRAFT -> CLAIMS_DRAFT`; it is only reached if a project explicitly takes `BRIEF_DRAFT -> BRIEF_APPROVED` first.
- Decision: The default path keeps exactly two human reviews: (1) **gate 0**, the claim-ledger approval that is the only route into `CLAIMS_VERIFIED` and is hash-pinned; (2) **preview approval** (`PREVIEW_RENDERED -> PREVIEW_APPROVED`) before final render/delivery. Brief, script, and storyboard approvals become automated guard checks in the default path (their artifacts are still required), while explicit human approval remains available for any project that wants it. Gate 0 is never skipped, automated, or weakened.
- Consequence: No more than two human reviews are needed in the default path, and no project can reach `SCRIPT_DRAFT` or later without gate 0. This decision records the policy only; no production code changes this round.

## D-022 - Visual renderer is the pinned Dockerized Remotion worker (not local Remotion)

- Date: 2026-12-12
- Context: Prompt 3 preferred local Remotion. In practice the Windows host could not run the Remotion renderer reproducibly (Chromium/system libraries), so Prompt 6 rendered the slice with the pinned image `content-workflow/remotion-renderer:4.0.548` and `--network none`. The image bakes Chromium and the Remotion browser at build time.
- Decision: The production visual renderer is the pinned Docker image. Local Remotion remains only an opt-in development spike (`RUN_REMOTION_SPIKE=1`); it is not the default path. Build and run are fixed as:
  - Build (needs network once): `docker build -t content-workflow/remotion-renderer:4.0.548 containers/remotion-renderer`
  - Run: `docker run --rm --network none --cpus 3 --memory 4g --shm-size 1g -v "<tmp>/slice:/app/slice:ro" -v "<tmp>/out:/out" --entrypoint node content-workflow/remotion-renderer:4.0.548 /app/slice/render.mjs /app/slice/job.json`
  - The render is video-only; host FFmpeg burns captions, mixes audio, normalizes loudness, and runs QC.
- Consequence: Renders are offline and reproducible on this machine; the image version is pinned in `containers/remotion-renderer/README.md` and the renderer options. Local Remotion is not a supported fallback and must not be presented as one.

## D-020 - Reserved (unused)

- Date: 2026-12-13
- Context: The decision log jumps from D-019 to D-021; no D-020 entry was ever written.
- Decision: Reserved, unused. No decision is recorded under this number.
- Consequence: D-020 stays a gap so that existing references to D-021 and later remain stable.

## D-023 - Captions render inside Remotion

- Date: 2026-12-13
- Context: Caption styling and placement must use the same theme and slot data as the visual composition. Burning captions on the host with FFmpeg duplicates style logic and lets caption safe-area maths drift from the renderer's.
- Decision: Captions are rendered inside Remotion as part of the composition, using the theme safe zones and caption style from `config/theme.json`. Host FFmpeg may still export SRT sidecars, but it does not burn captions in the default render path.
- Consequence: One renderer owns caption geometry and typography; loudnorm, muxing and QC stay on the host, but caption burn-in is no longer a host step.

## D-024 - Caption band lowered to 62-78%; captions are fixed pages; collision rules
Date: 2026-12-13. The 55-75% band overlapped content and hid characters' feet, and the old `CaptionTrack` re-sliced a 7-word window on every word, so the box re-centred and re-wrapped constantly. Decision: (1) the caption band is 62-78% of the canvas height (y 1190-1498); non-caption content must end at least 24 px above it (`LAYOUT_CAPTION_COLLISION`), and a caption may never overlap a character box (`LAYOUT_CAPTION_COVERS_CHARACTER`); slot fractions are now relative to the content area (safe top down to band top minus 24 px). (2) Captions are pages (3-7 words, at most 2 lines, never across a sentence) precomputed once by `buildCaptionPages`; every word has a fixed x/y; only the active word changes colour and scale; neighbouring pages cross-fade over 3 frames. (3) Fixture text must keep its special characters (test added after a Windows re-save turned "≈21K" into "%^21K").

## D-025 - Real sound cues (Earshot) and a pad bed replace the sine placeholders
Date: 2026-12-14. The Prompt 12-14 mixes used a 220 Hz sine as "music" and three 1200 Hz pings as "SFX". Decision: the five kit cues (pop, whoosh, ping, record-scratch, paper) are rendered by Earshot (MIT code, CPU only, no model, no network; fixed design ids and seed 1; `scripts/make-sfx.py` writes `out/sfx/*.wav`), placed at each cue's word start time, and spaced by `sfxMinGapMs` (a cue closer than 1.5 s to the previous kept cue is dropped and logged). The bed is a synthetic Cmaj7 pad until licensed music is supplied. Levels: music -8 dB, sfx -12 dB on their buses (the old -18/-24 were set for full-scale sines). `step1-mix` fails with a clear message if a cue file is missing; it no longer silently falls back to beeps. Earshot's listening tools (`match`, `describe`) need ~1.1 GB of models and are not installed.

## D-026 - Legacy FFmpeg drawtext renderer is kept as the fast DRAFT mode; legacy flow stays readable
Date: 2026-12-15. The old v1/v2 flow (briefs, treatments, the FFmpeg drawtext renderer, local-api and local-web) stays in the repo and keeps its tests. It is not the production path. Production is the v3 Remotion episode path (`npm run make`). When a fast preview is wanted (tracker 6.33) it is rendered with the legacy renderer and labelled DRAFT. Nothing in the legacy flow is deleted.

## D-027 - Two human reviews in the v3 state machine
Date: 2026-12-15. D-021 says at most two human reviews: gate 0 (claims) and the final preview. The inherited state machine still has five human gates (brief, claims, script, storyboard, preview). Decision: in v3 mode the brief, script and storyboard approvals are performed by the system when every deterministic guard passes and are recorded as `auto` approvals with the guard results; any guard error stops the run and asks the human. Implemented in the orchestrator (tracker 1.x), not by deleting the legacy gates.
