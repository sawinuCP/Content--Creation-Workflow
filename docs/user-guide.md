# User guide

Local-first shorts studio: idea → `DELIVERED` package. Nothing is published.

## Install

1. Node.js 22.16+ (see `.nvmrc`) and npm 9.8+.
2. Python 3.11 for TTS/alignment workers. Windows SAPI is the default spoken engine; Kokoro is optional.
3. FFmpeg/ffprobe on PATH (gyan.dev full_build is the pinned QC binary).
4. `npm install` at the repo root.
5. Copy `config/app.example.json` values; override root with `CONTENT_WORKFLOW_ROOT` if needed.

## Models

- Claude is optional. Set `ANTHROPIC_API_KEY` only for live calls, plus `CONTENT_WORKFLOW_LIVE_CLAUDE=1` for the contract test.
- Without a key, the UI and CLI `--mock` path generate briefs/scripts locally.
- Kokoro weights belong under `ContentWorkflow/models/` (gitignored). Tests force sine WAV via `CONTENT_WORKFLOW_FORCE_PLACEHOLDER=1`. Interactive runs on Windows use SAPI.
- Caption alignment: `config/mfa.json` defaults to `mode: "auto"`. Auto uses Montreal Forced Aligner via Docker (`mmcauliffe/montreal-forced-aligner:v3.4.4`) only when Docker is running, the image exists, and models are ready; otherwise it falls back to local energy alignment. Force it with `CONTENT_WORKFLOW_MFA=1` (on) or `=0` (off). Download models once with `npm run cli -- project doctor --download-models`. Alignment itself runs with `--network none`.
- Vision QC: sampled-frame QC is a logging stub; enabling it never auto-rejects.

## Configuration

- Bind address must stay `127.0.0.1`.
- Budget cap defaults to US$1 per project (`config/app.example.json`).
- Preview 540×960; final 1080×1920, 30 fps, H.264/AAC.
- Optional sampled-frame vision QC: `CONTENT_WORKFLOW_VISION_QC=1`. It never auto-rejects; leftover budget is required.
- Renderer: `config/app.example.json` → `renderer.default = "ffmpeg"`. FFmpeg is the default and the QC source of truth. Remotion Docker is opt-in.

## Docker render workers

Two heavy workers can run in Docker; the host app stays on Node/TypeScript.

```text
Host app (state machine, CLI, local API)
  ├─ MFA container        → word alignment JSON
  ├─ Remotion container   → video-only MP4 (scenes, motion, overlays)
  └─ Host FFmpeg          → captions, audio mix, loudnorm, final encode, QC, package
```

### MFA

1. Start Docker Desktop.
2. Pull the pinned image: `docker pull mmcauliffe/montreal-forced-aligner:v3.4.4`.
3. Download models once (needs network): `npm run cli -- project doctor --download-models`.
4. Check readiness: `npm run cli -- project doctor`.
5. Run normally; `mode: auto` uses MFA when ready and falls back otherwise.

Pin the image by digest in `config/mfa.json` (`imageDigest`) before production use. Resource limits
default to `--cpus 3 --memory 3g --network none`.

### Remotion (opt-in)

1. Build the pinned worker image:

   ```bash
   docker build -t content-workflow/remotion-renderer:4.0.548 containers/remotion-renderer
   ```

2. Run a 10s spike and record time/RAM/disk in `docs/benchmarks.md`:

   ```bash
   npm run spike:remotion
   ```

3. Select it for a single render:

   ```bash
   npm run cli -- project produce --id <id> --mode preview --renderer remotion --wait
   npm run cli -- project produce --id <id> --mode preview --renderer remotion --no-wait
   ```

   The UI render tab also has a renderer select, progress bar, and cancel button.

Remotion workers render the visual layer only. The host FFmpeg still burns captions, mixes audio,
normalizes loudness, encodes the final file, and runs QC. If Docker is missing, the image is
missing, or the render times out, the job fails without invalidating approved artifacts.

Rollback: set `renderer.default = "ffmpeg"` or `CONTENT_WORKFLOW_REMOTION=0`; no project migration
is required.

### Laptop tips

- Cap WSL2 in `%UserProfile%/.wslconfig`: `memory=8GB`, `processors=4`, `swap=2GB`.
- Run MFA and Remotion sequentially on 16 GB RAM.
- Keep project data on the local SSD; keep `node_modules` inside the image.
- Budget roughly 8–12 GB for images, models, and temp renders.

## Daily loop

```bash
npm run dev:api
npm run dev:web
```

Open `http://127.0.0.1:5173`. Create a project, generate a brief, import sources if factual, generate and audition the script (gate 1), narrate + captions, storyboard (gate 2), render preview (gate 3), final, then **package → Deliver**.

CLI equivalents: `npm run cli -- media produce --id <id> --mode preview` (same as `project produce`) and `npm run cli -- project deliver --id <id>`. Add `--renderer ffmpeg|remotion`, `--wait` (default), or `--no-wait` for a job id. Render jobs live under `<project>/render-jobs/`; progress is available at `GET /api/projects/<id>/jobs/<jobId>`.

## Backup and restore

- **Archive** copies the project (without `temp/`) into `<root>/archives/`.
- **Delete** is non-destructive: a copy goes to `<root>/archives/trash/` then the live folder is removed.
- Restore: `npm run cli -- project restore --id <id> --from <archive-dir>`.

## Upgrade

1. Archive active projects.
2. Re-read the Remotion license before any 5.x bump (this repo uses the 4.0.548 visual contract; FFmpeg is the default compositor and QC source of truth).
3. Re-check Docker image digests in `config/mfa.json` and `config/app.example.json`.
4. Recheck Anthropic prices and `config/models.json`.
5. Run `npm test` and `npm run build --workspaces --if-present`.

## Troubleshooting

| Symptom | What to try |
|---|---|
| Generate fails with no key | Pass `--mock` or set `ANTHROPIC_API_KEY` |
| Storyboard blocked | Finish narration/captions (`CAPTIONS_READY`) |
| Final blocked | Approve preview (gate 3) |
| QC failed / FAILED | **Retry** returns to the failed stage; sources are not deleted |
| Disk error | Free space; render preflight is 200 MB |
| API port in use | Stop the old `npm run serve` on 3847 |
| MFA falls back unexpectedly | Run `project doctor`; check Docker is running, image exists, models are downloaded |
| Remotion job fails immediately | Build/pull the pinned image; check `render-jobs/<jobId>.log` and `project doctor` |
| Remotion render times out | Raise `renderer.remotion.timeoutMs`, reduce scene/motion complexity, or use FFmpeg |
| Render job stuck after crash | Restart the API; orphaned `running` jobs are marked failed for retry |

Logs: `logs/usage-ledger.jsonl`, `logs/events.jsonl`, `logs/app.jsonl` (API keys redacted).

## Manual upload checklist

1. Play `output/final.mp4` in two players.
2. Read `output/compliance-checklist.md` and `credits.md`.
3. If the destination requires it, enable AI / synthetic-media / realistic-content labels.
4. Paste transcript/description from `transcript.txt`; credit CC-BY assets.
5. Upload by hand. This app does not call YouTube, TikTok, or Instagram.

## Phase 8 flags (off by default)

See `config/feature-flags.json` and `docs/phase8-rollback.md`. Env overrides use `=1` / `=0`.

| Env | What it enables |
|---|---|
| `CONTENT_WORKFLOW_OPENVOICE` | Consented clone *stub* (no OpenVoice weights downloaded) |
| `CONTENT_WORKFLOW_ASSET_CATALOG` | Shared tagged catalog + perceptual dHash |
| `CONTENT_WORKFLOW_EXTRA_TEMPLATES` | `kinetic-stack` and `poster-card` |
| `CONTENT_WORKFLOW_STORYBOARD_HAIKU` | Haiku storyboard routing + A/B overlay pick |
| `CONTENT_WORKFLOW_BATCH` | 50% batch pricing helper |
| `CONTENT_WORKFLOW_LANG_EXPERIMENTAL` | Spanish / pt-BR (not benchmarked for production TTS) |
