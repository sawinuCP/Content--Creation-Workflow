# Content Workflow

Local-first automation for **~60 second, 1080×1920 vertical shorts**. The workflow ends at a local delivery package (`DELIVERED`). Publishing to YouTube/TikTok/Instagram is manual and out of scope.

Source of truth: `SOCIAL_MEDIA_SHORTS_AUTOMATION_BLUEPRINT.md`.

## Make one video with a coding agent

Give the agent a complete narration script in chat or Markdown, or ask it to research a topic and draft one. It first gives you a [reviewable script brief](docs/templates/video-script-brief.md) or sourced script proposal. After you approve the words and factual claims, it directs the shots, optionally selects Pixabay or supplied assets, generates local Kokoro narration, renders the Remotion MP4, and gives you a preview to review. The agent handles the JSON and commands in the [full-script-to-MP4 guide](docs/full-script-to-mp4-agent-guide.md). **No AI model API key is needed when the coding agent performs the research and planning.** Docker Desktop, Node 22.16+, Python/Kokoro and FFmpeg are needed locally for the Episode D render.

See [Create a video now](docs/create-video-now.md) for example requests you can send to the agent.

A real episode has `fixture: false` and needs current claim and preview approval files before the local package is marked ready. Its direct command is `npx tsx scripts/make.ts --episode <dir> --theme paper-office --skip-render` after the reviewed render. The mock `--dry` path stays marked do-not-publish in metadata and packaging. The repository creates local files; it does not upload to social platforms.

**Finding a current topic first:** run `npx tsx scripts/topicRadar.ts --area all --region US --hours 48 --limit 12` for a dated, key-free lead report under `latest news/YYYY-MM-DD/`. The agent then verifies promising leads with live web research and prepares a [reviewable idea brief](docs/templates/topic-ideas-brief.md). See the [topic discovery guide](docs/topic-discovery-agent-guide.md) for sources, limits and the path into the video workflow.

**Optional Pixabay media:** after timing and storyboard review, the agent can run `npx tsx scripts/pixabay.ts --episode <dir> --scene <id> --query "specific visual" --list`, inspect the candidate source page, then repeat with `--id <id> --apply --purpose "how this subject depicts the spoken beat"`. Add `--video` for footage. The CLI prefers portrait assets, checks the measured scene length, and stages files locally for Remotion. Fixture `make:*` commands do not fetch media automatically; see the [agent procedure](docs/full-script-to-mp4-agent-guide.md#6-optional-pixabay-assets-agent-procedure).

Nothing here publishes anything. Output stays on your disk.

**Prerequisites:** Node 22.16+, Python 3.11+, Docker Desktop, ffmpeg and ffprobe on PATH.

**One-time setup**

```text
npm ci
# Kokoro voice files into models/kokoro/ (git-ignored). Exact sizes: 325,532,387 and 28,214,398 bytes
curl.exe -L -C - -o models/kokoro/kokoro-v1.0.onnx <release url>
python -m venv .venv-earshot ; .venv-earshot\Scripts\pip install kokoro-onnx soundfile earshot
```

**Optional fixture smoke test** (marked do-not-publish, never for publishing)

```text
python scripts/make-sfx.py
npx tsx scripts/make.ts --dry
```

**Where things land:** `videos/episode-d-fixture/final-episode-d.mp4`, the package in `out/runs/episode-d-fixture/output/`, stills for review in `videos/episode-d-fixture/review/index.html` (`npm run review-pack`). New projects keep their brief, JSON, media, reviews, and final MP4 in `videos/<episode-id>/`; dated research goes in `latest news/YYYY-MM-DD/`.

**Mock idea path (no AI key):** `npx tsx scripts/make.ts --dry --idea "How to compare job offers" --plan-only` writes an editable draft under `out/mock-episodes/`. Remove `--plan-only` to synthesize narration and render a local, fixture MP4. The rule-based draft prioritizes US jobs, pay, layoffs and AI, with a general structure for other topics. It is a test scaffold, not factual research or an AI-written script, and its package is marked `doNotPublish`.

**Advanced Remotion shots:** The Episode D storyboard accepts optional `shotPurpose`, `subject`, phrase-timed `actions`, and local-media trim/crop controls. The kit includes `ComparisonStage`, `EvidenceFocus`, `TimelineReveal`, and `BeforeAfter`. See the [agent guide](docs/full-script-to-mp4-agent-guide.md) and [implementation progress](docs/advanced-remotion-implementation-progress.md). After rendering an episode, use `npm run audit-cuts -- --video <mp4> --spec <episode-spec.json>` for decoded boundary stills and `npm run episode-review -- --video <mp4> --spec <episode-spec.json>` for a beat-seekable review page. `npm run serve-review -- out` serves the local review page with video seeking support.

For human review, add `--require-claim-approval` and put `claim-approval.json` beside the draft's `claims.json`. It needs the current `claimLedgerSha256`, `approvedBy`, `approvedAt`, and a decision for each claim; the command prints the required hash if the file is missing. Add `--require-preview-approval` to stop after rendering until you watch the MP4 and create `preview-approval.json` beside the draft with `approved: true`, the printed `videoSha256`, and `reviewedBy`. Resume packaging with `--skip-render` and the same approval flags. The ordinary `--dry` route still uses fixture approvals for automated testing.

To use creator-owned or licensed local footage, add a `media` object to a scene in `storyboard.json`, for example `{"kind":"video","file":"media/office.mp4","source":"Original camera","license":"Owned by creator"}`. Images accept PNG/JPEG/WebP. Video accepts MP4/MOV/WebM and must cover the scene duration. The asset is copied into the offline Remotion bundle and recorded in the package ledger; its source audio is muted. This adds real imagery when supplied but does not generate photorealistic people from the existing SVG rig.

`node node_modules/tsx/dist/cli.mjs scripts/benchmark-mock.ts --plan` validates 30 distinct mock drafts. Add `--render` to render and QC them sequentially; `--indices 1,13,19,25` selects a pilot across jobs, layoffs, AI and a general topic. Add `--resume` to reuse an existing QC-passing output only when its recorded inputs are still fresh. Reports land under `out/benchmarks/mock-30/`. Planning is not counted as a rendered-video benchmark; the report leaves `visualReview` pending for a person to watch each video.

**Environment variables (all optional offline):** `ANTHROPIC_API_KEY` (live Claude only), `CONTENT_WORKFLOW_LIVE_CLAUDE`, `FFMPEG_PATH`, `FFPROBE_PATH`, `REMOTION_IMAGE`.

**Which video is this?** After a run, `npm run which-video` prints the video, when and from which commit it was built, and warns if the code changed after it was rendered. `out/last-run.json` has the details. A failed run deletes the old video instead of leaving it behind. The renderer image is rebuilt automatically whenever the kit changes (an embedded label records the code hash), so a stale image can no longer be reused.

Before committing, run `npm run verify` and `npm run secrets-scan`.

## Workflow

```text
idea → brief → (research if factual) → script + TTS audition
  → human gate 1 → final local narration → captions
  → storyboard timed to real words → local assets
  → code-compiled manifest → preview (gate 3) → final MP4 + compliance package
```

The application state machine is authoritative. Claude Skills are stage context, not the orchestrator. One media tool (`produce_short_video`) renders from a code-compiled manifest.

## v3 channel workflow (Evidence + Office)

The v3 layer adds a channel-specific path for US work/paycheck topics:

```text
idea → claims draft → human gate 0 (claim ledger approved)
  → script v2 → narration plan → captions → storyboard v2
  → preview gate → final render → QC → local PACKAGED folder
```

- Three formats: `decoder` (35–60 s), `job_check` (35–60 s), `translator` (15–30 s).
  The same format never runs three episodes in a row.
- Claim ledger + gate 0: every number is a claim with a source, and a human records
  approve / rephrase / remove before scripting. Editing the ledger invalidates the gate.
- 11 deterministic guards cover numbers, claim use, wording, banned phrases, pace,
  variation, safe zones, contrast, source cards, disclosures, and fixture state.
- Fixtures A/B/C are offline QA samples. Their metadata and packages mark them `FIXTURE: DO NOT PUBLISH`
  and cannot be packaged without the explicit `--allow-fixture` override.
- No publishing, upload, MCP, cloud storage, or authentication.

See `docs/v3-workflow.md` and `docs/v3-skills.md`.

## Implementation phases

| Phase | Status in this repo |
|---|---|
| 0 Baseline, pins, spikes, ADRs | Implemented (pins in `docs/machine-baseline.md`; ADRs in `docs/adr`) |
| 1 Repo, schemas, storage, workflow engine, CLI | Implemented (versioned JSON schemas under `packages/domain-schemas/json`) |
| 2 Claude client, skill loader, cost controls | Implemented with mocks; live smoke opt-in |
| 3 Brief/script UI and gate 1 | Implemented (mock + measured audition; SAPI when placeholder flag is off) |
| 4 Local TTS, alignment, captions | Implemented (Windows SAPI default; sine only when `CONTENT_WORKFLOW_FORCE_PLACEHOLDER=1`; silence-aware captions) |
| 5 Storyboard, asset ledger, manifest compiler | Implemented (`assets/normalized` on render) |
| 6 Media tool, preview/final, QC | Implemented (`produce_short_video` / `media produce`; FFmpeg compositor; zoompan + duration-preserving dissolves; dual-decoder QC) |
| 7 Compliance package, E2E UI, release | Implemented |
| 8 Optional post-MVP | Flagged off by default (`config/feature-flags.json`) |
| 9 Docker render workers | Implemented: MFA `auto` + optional Remotion Docker renderer; FFmpeg stays default. Plan: `docs/implementation-plan.md`; decision: ADR 0008 |
| 10 v3 Evidence + Office | Implemented: claims/gate 0, `LLM_MODE=replay`, 12 skills, theme, guards, fixtures A/B/C, `sample:render` |

## Docker render workers (optional)

The host app owns workflow state. Two heavy workers can run in Docker:

```text
Host app (Node/TS)
  ├─ MFA container        → word-level alignment
  ├─ Remotion container   → video-only MP4 (scenes, motion, overlays)
  └─ Host FFmpeg          → captions, audio, loudnorm, final encode, QC, package
```

- **MFA** defaults to `mode: "auto"`. When Docker/image/models are ready it aligns with MFA;
  otherwise the energy aligner runs. Download models once:

  ```bash
  npm run cli -- project doctor --download-models
  npm run cli -- project doctor
  ```

- **Remotion** is opt-in (`renderer=remotion` or `CONTENT_WORKFLOW_REMOTION=1`). Build the pinned
  image with `docker build -t content-workflow/remotion-renderer:4.0.548 containers/remotion-renderer`.
  Remotion renders the visual layer only; host FFmpeg still burns ASS captions, mixes audio,
  normalizes loudness, encodes the final file, and runs QC.

Rollback: `renderer.default = "ffmpeg"` or `CONTENT_WORKFLOW_REMOTION=0`. No project migration.
See `docs/user-guide.md`, `docs/benchmarks.md`, and `docs/release-checklist.md`.

## Prerequisites

- Node.js 22.16+ (see `.nvmrc`)
- Python 3.11 for TTS workers
- FFmpeg/ffprobe on PATH (gyan.dev full build verified on the development machine)
- Docker Desktop (optional, only for MFA/Remotion workers)
- `ANTHROPIC_API_KEY` only when running live Claude spikes (Phase 2+)

## Commands

```bash
npm install
npm test
npm run spike:ffmpeg
npm run spike:remotion
npm run spike:claude
npm run cli -- project create --id 2026-12-03-demo --title "Demo short"
npm run cli -- project status --id 2026-12-03-demo
npm run cli -- project validate --id 2026-12-03-demo
npm run cli -- media produce --id 2026-12-03-demo --mode validate-only
npm run cli -- project generate-brief --id 2026-12-03-demo --idea "Measure TTS before you lock the script" --mock
npm run cli -- project workflow-help --id 2026-12-03-demo --question "what next?" --mock
npm run cli -- project doctor
npm run cli -- project doctor --download-models
npm run cli -- project produce --id 2026-12-03-demo --mode preview --renderer ffmpeg --wait
npm run cli -- project produce --id 2026-12-03-demo --mode preview --renderer remotion --no-wait
```

Phase 3 local UI (loopback only):

```bash
npm run dev:api
npm run dev:web
```

Open `http://127.0.0.1:5173`. After final QC, open **package**, confirm the inventory, then Deliver (`DELIVERED`). Guides: `docs/user-guide.md`, `docs/release-checklist.md`.

Live Claude calls stay off until you set `ANTHROPIC_API_KEY` and `CONTENT_WORKFLOW_LIVE_CLAUDE=1`. Without a key, generate commands fail closed unless `--mock` is passed. The UI uses mock generation until a key exists.

Set `CONTENT_WORKFLOW_ROOT` to override the default `./ContentWorkflow` directory. Bind any future UI to `127.0.0.1` only.

Do not commit API keys, model weights, generated projects, or voice samples.

### Shortcuts (no `--` needed; useful when a shell swallows flags)

`npm run make:dry` (Episode D), `npm run make:g-story`, `npm run make:e-myth`, `npm run make:f-howto`. All run with `--dry`, so no API key is needed.

### Real footage backgrounds (optional)
Put `PIXABAY_API_KEY=...` in the git-ignored `.env`, then `npm run make:idea-stock "Reading a severance notice"` adds two Pixabay clips (scenes 2 and 4) with the source and licence recorded in the package. Without a key the plain illustrated scenes are used. Single scene: `npx tsx scripts/pixabay.ts --episode <dir> --scene s1 --query "office meeting" --video --apply`.
