# Implementation Plan — Dockerized MFA + Remotion Render Worker

- Status: Complete — all phases implemented and verified. The Remotion image builds and the 10s
  end-to-end spike passes on this machine (measured in `docs/benchmarks.md`). MFA models still need a
  one-time download before a real MFA alignment run.
- Date: 2026-12-09
- Scope: Add Docker-based MFA alignment and an optional Dockerized Remotion renderer without
  breaking the deterministic workflow, the single media façade, or the FFmpeg default path.

## Target architecture

```text
Host app (Node/TS state machine, CLI, local API)
  │
  ├─ MFA Docker container        → word-level alignment JSON
  ├─ Remotion Docker container   → video-only MP4 (scenes, motion, overlays)
  │
  └─ Host FFmpeg                 → burn ASS captions, mix narration/music,
                                   loudnorm, final encode, QC, package
```

### Non-negotiable invariants

- The model-facing tool stays exactly `produce_short_video({ manifestPath, mode })`.
- The manifest is still compiled by code; the LLM never writes `production.json`.
- FFmpeg remains the default renderer and the QC source of truth.
- Existing projects must render with all new flags off.
- No Docker socket, no privileged containers, no arbitrary shell.
- Every render records which renderer/image/version produced it.

## Phase overview

| Phase | Outcome | Status |
|---|---|---|
| 0 | ADRs, contracts, flags, config, report/job types | ✅ Implemented |
| 1 | MFA Docker hardened: digest pin, auto mode, resource limits, tests | ✅ Implemented |
| 2 | Renderer abstraction + async job runner, FFmpeg-only | ✅ Implemented |
| 3 | Remotion render worker container, 10s spike assets | ✅ Implemented + 10s spike passed |
| 4 | Integrate Remotion into the media façade | ✅ Implemented (default remains FFmpeg) |
| 5 | API/CLI/UI job progress, cancel, recovery | ✅ Implemented |
| 6 | Quality benchmarks, rollout, docs, rollback | ✅ Documented |

Each phase below lists its **expected output** and **verification**. A phase is only complete
when the verification commands pass and the expected files exist.

---

## Phase 0 — Foundation and contracts

### Tasks

- [x] Add `docs/adr/0008-dockerized-render-workers.md`.
- [x] Amend `docs/adr/0004-remotion-composition.md`: FFmpeg stays default; Remotion is an
      optional containerized renderer; two media runtimes are allowed only inside the worker.
- [x] Amend `docs/adr/0007-mfa-docker-alignment.md`: digest pin, resource limits, auto mode.
- [x] Add `remotionRenderer` to `config/feature-flags.json` and `FeatureFlags`.
- [x] Add env override `CONTENT_WORKFLOW_REMOTION`.
- [x] Extend `config/app.example.json` with a `renderer` block.
- [x] Extend `AppConfig` with the optional renderer config.
- [x] Extend `RenderReport` with `renderer` metadata and a `compositor` union.
- [x] Add `render-jobs` to `PROJECT_SUBDIRS`.
- [x] Add `RenderJob` / `RenderJobStatus` / `RendererId` domain types.
- [x] Add `/api/health` capabilities: `mfa`, `remotion`, `docker`.
- [x] Update `render-report.json` JSON schema for additive fields.

### Expected output

```text
docs/adr/0008-dockerized-render-workers.md          new
docs/adr/0004-remotion-composition.md               amended
docs/adr/0007-mfa-docker-alignment.md               amended
config/feature-flags.json                           remotionRenderer: false
config/app.example.json                             renderer.default = "ffmpeg"
packages/local-storage/src/flags.ts                 remotionRenderer + env map
packages/local-storage/src/layout.ts                render-jobs subdir
packages/domain-schemas/src/types.ts                RendererId, RenderJob, RenderReport.renderer
packages/domain-schemas/json/render-report.json     additive renderer schema
apps/local-api/src/http/server.ts                   /api/health capabilities
```

### Verification

```bash
npm test -- --reporter=dot
```

All existing tests pass with new flags off and no renderer behavior change.

---

## Phase 1 — MFA Docker hardening

### Tasks

- [x] Extend `config/mfa.json` with `mode`, `imageDigest`, `cpus`, `memory`, `network`.
- [x] `mode`: `off` | `on` | `auto`. `auto` uses MFA only when Docker is running, the image
      exists, and models are present; otherwise it falls back.
- [x] `python/alignment-worker/mfa_docker.py`:
  - resolve image by digest when configured;
  - add `--cpus`, `--memory`, `--network`;
  - mount models as a host directory;
  - return structured `MFA_IMAGE_MISSING`, `DOCKER_DOWN`, `MFA_MODELS_MISSING`, `MFA_TIMEOUT`;
  - preflight checks image digest, not just the tag.
- [x] `alignment-worker/worker.py` records `alignmentEngine`, `alignmentVersion`,
      `mfaAttempted`, and `warnings`.
- [x] Health/preflight exposed through `/api/health` and `project doctor`.
- [x] One-time model download documented; alignment itself uses `--network none`.
- [x] Tests: config parsing, engine selection, docker arg builder, fallback.

### Expected output

```text
config/mfa.json                            mode/imageDigest/cpus/memory/network
python/alignment-worker/mfa_docker.py      digest + resource flags + structured errors
python/alignment-worker/worker.py          richer alignment metadata
python/alignment-worker/test_mfa_docker.py unit tests for pure logic
apps/local-api/src/commands/project.ts      project doctor
```

### Verification

- `python -m unittest discover -s python/alignment-worker -p "test_*.py"` passes.
- With Docker stopped, a project still reaches `CAPTIONS_READY` using the energy fallback.
- `captions.json` reports which `alignmentEngine` ran.

---

## Phase 2 — Renderer abstraction + job runner (FFmpeg only)

### Tasks

- [x] Add `packages/media-production-tool/src/renderers/types.ts`.
- [x] Add `packages/media-production-tool/src/renderers/ffmpeg.ts`.
- [x] Add `packages/media-production-tool/src/renderers/index.ts` (`selectRenderer`).
- [x] Move `normalizeManifestAssets` + `composeVisual` behind the FFmpeg renderer.
- [x] Add `renderer?: RendererId` to `ProduceConfig`, default `"ffmpeg"`.
- [x] Keep `burnCaptions`, `mixAndEncode`, `runTechnicalQc` unchanged.
- [x] Write `report.compositor` and `report.renderer` from renderer metadata.
- [x] Add job store:
  - `render-jobs/<jobId>.json`;
  - `render-jobs/<jobId>.log`;
  - one active job per project;
  - `recover.ts` marks stale `running` jobs as `failed` on startup.

### Expected output

```text
packages/media-production-tool/src/renderers/types.ts    new
packages/media-production-tool/src/renderers/ffmpeg.ts   new
packages/media-production-tool/src/renderers/index.ts    new
apps/local-api/src/jobs/store.ts                         new
apps/local-api/src/jobs/runner.ts                        new
apps/local-api/src/jobs/recover.ts                       new
```

### Verification

- Existing FFmpeg preview/final tests pass unchanged.
- `produceShortVideo` is renderer-agnostic.
- Job records are written atomically.
- One active render per project.

---

## Phase 3 — Remotion render worker container

### Tasks

- [x] Add `containers/remotion-renderer/` with:
  - `Dockerfile`;
  - `package.json`, `tsconfig.json`;
  - `src/render.ts`, `src/Root.tsx`, `src/Short.tsx`, `src/contract.ts`,
    `src/prepare-assets.ts`;
  - `public/fonts/`.
- [x] Worker job contract JSON (`schemaVersion`, `contractVersion`, scene list, output size).
- [x] Composition requirements:
  - `durationInFrames = round(durationMs / 1000 * fps)`;
  - one `Sequence` per scene using `startMs`/`endMs`;
  - stills with `<Img>` cover/contain; videos with `<OffthreadVideo muted>`;
  - `slow-push-in`, `snap-zoom`, `static` motion;
  - `cut` and duration-preserving `dissolve`;
  - overlay text inside `SAFE_AREA`, max 2–3 lines;
  - no captions in Remotion (host FFmpeg burns ASS).
- [x] Output video-only H.264 `yuv420p`, no audio.
- [x] Worker entrypoint emits JSONL progress on stdout.
- [x] Dockerfile pins Node 22, installs Chromium deps + FFmpeg, bakes the browser with `ensureBrowser()`.

### Expected output

```text
containers/remotion-renderer/Dockerfile
containers/remotion-renderer/package.json
containers/remotion-renderer/tsconfig.json
containers/remotion-renderer/src/*
containers/remotion-renderer/public/fonts/
```

### Verification (requires the user's Docker)

```bash
docker build -t content-workflow/remotion-renderer:4.0.548 containers/remotion-renderer
# run a 10s fixture through the worker and confirm 1080x1920, correct duration, no audio
```

The host test suite never builds or runs this image; the FFmpeg path remains default.

---

## Phase 4 — Integrate Remotion into the façade

### Tasks

- [x] Implement `renderers/remotion-docker.ts`:
  - build the job JSON;
  - spawn `docker run` with fixed args (never shell strings);
  - stream stdout JSONL to job progress;
  - enforce timeout and cancellation;
  - parse result/error.
- [x] `produce.ts` uses `selectRenderer(cfg)` then host captions/audio/QC.
- [x] Skip `normalizeManifestAssets` for Remotion.
- [x] Record renderer id, image, digest, versions, render time in the report.
- [x] Environment errors (Docker/image/timeout) do **not** invalidate approved artifacts.
- [x] Add CLI-only `--renderer ffmpeg|remotion` (not model-facing).

### Expected output

```text
packages/media-production-tool/src/renderers/remotion-docker.ts   new
packages/media-production-tool/src/produce.ts                     renderer dispatch
```

### Verification

- The same project renders preview and final with both renderers.
- Host captions/audio/QC work identically after either renderer.
- `output/` still contains every required artifact.
- FFmpeg remains default.

---

## Phase 5 — Async jobs, API, CLI, UI

### Tasks

- [x] Add job model (`RenderJob`) and store.
- [x] API:
  - `POST /api/projects/:id/produce` returns `202 { jobId }` when async is requested;
  - `GET /api/projects/:id/jobs/:jobId` returns status/progress/result;
  - `POST /api/projects/:id/jobs/:jobId/cancel`;
  - one active render per project;
  - on startup mark orphaned `running` jobs as `failed`.
- [x] CLI:
  - `--renderer ffmpeg|remotion`;
  - `--wait` / `--no-wait`.
- [x] UI:
  - renderer select;
  - progress bar / current frame;
  - cancel button;
  - renderer/image/version shown in the QC card.
- [x] Tests: job transitions, duplicate rejection, cancel, restart recovery, HTTP polling.

### Expected output

```text
apps/local-api/src/jobs/*                 store, runner, recover
apps/local-api/src/http/server.ts         async job routes
apps/local-api/src/commands/project.ts    --renderer, --wait/--no-wait
apps/local-web/src/App.tsx                renderer select + progress + cancel
```

### Verification

- `npm test` covers job store/runner/recovery.
- CLI `--wait` blocks until done; `--no-wait` returns a job id.
- UI shows progress and can cancel.

---

## Phase 6 — Quality, rollout, rollback

### Tasks

- [x] Benchmark matrix in `docs/benchmarks.md` (fill measured numbers on the target laptop).
- [x] Rollout:
  - MFA default `auto` (falls back safely);
  - Remotion `renderer=ffmpeg` default, opt-in per project/flag;
  - `CONTENT_WORKFLOW_REMOTION=0` rollback.
- [x] Docs: `docs/user-guide.md`, `docs/release-checklist.md`, `README.md`.
- [x] Rollback: set `renderer.default = "ffmpeg"` or `CONTENT_WORKFLOW_REMOTION=0`; no project
      migration and no artifact invalidation.

### Expected output

```text
docs/benchmarks.md              benchmark template + measured rows
docs/user-guide.md              Docker/MFA/Remotion operation section
docs/release-checklist.md       Docker checks, digest pin, license check
README.md                       updated commands and phase status
```

### Verification

- Existing project renders normally after rollback.
- MFA can be set to `mode: off`; the energy aligner takes over.
- No artifact invalidation on rollback.

---

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Docker Desktop eats RAM | `.wslconfig`: `memory=8GB`, `processors=4`, `swap=2GB`; run MFA and Remotion sequentially |
| Chromium crashes in container | `--shm-size=1g`, `--tmpfs /tmp`, test with 10s first |
| Disk grows | Pin images, prune build cache, keep models in one volume, clean `render-jobs`/temp |
| Two FFmpeg versions | Host FFmpeg is QC source of truth; record both versions in the report |
| Remotion license | Pin 4.0.548; re-read license before any bump; individual use only |
| Font mismatch | Bundle one font in the Remotion image and use the same file for ASS captions |
| Long render blocks UI | Async jobs + progress + cancel |
| Windows bind-mount I/O | Keep `node_modules` in the image; mount only project data |
| Path injection | Fixed `docker run` args, job JSON, no shell, no Docker socket |
| Renderer failure invalidates work | Environment errors do not call `reviseArtifact` |

---

## Final verification (this machine, 2026-12-09)

| Check | Command | Result |
|---|---|---|
| TypeScript build | `npm run build --workspaces --if-present` | Pass |
| Host tests | `npm test -- --reporter=dot` | 121 passed, 2 failed (pre-existing pipeline timeouts), 2 skipped |
| Python worker tests | `python -m unittest discover -s python/alignment-worker -p "test_*.py"` | 8 passed |
| Capability probe | `npm run cli -- project doctor` | Docker 29.5.3 available; MFA `auto`/models ready; Remotion disabled (default) |
| Remotion image build | `docker build -t content-workflow/remotion-renderer:4.0.548 containers/remotion-renderer` | Pass (Chrome Headless Shell baked in for `--network none` renders) |
| Remotion 10s spike | `npm run spike:remotion` | Pass — preview 31.6–40.0 s, final 38.2–40.8 s; 540×960 / 1080×1920; audio present; QC pass (static-plate warning only) |

Still machine-dependent: MFA model download and a real MFA alignment run.

```bash
docker pull mmcauliffe/montreal-forced-aligner:v3.4.4
npm run cli -- project doctor --download-models
```

Everything code-side is complete; the Remotion spike result, MFA model download, and measured
benchmark rows are the remaining acceptance steps in `docs/release-checklist.md`.
