# Release checklist (personal RC)

- [ ] `npm test` green (live Claude contract may skip without a key)
- [ ] Python worker tests green: `python -m unittest discover -s python/alignment-worker -p "test_*.py"`
- [ ] `npm run build --workspaces --if-present` green
- [ ] Gate 1 eval set in `tests/skill-evaluations/cases.json` (evergreen, factual, promotional, multilingual, unsupported claims)
- [ ] Preview 540×960 and final 1080×1920 H.264/AAC, seekable
- [ ] `output/` contains: `final.mp4`, `final.srt`, `cover.png`, `transcript.txt`, `credits.md`, `asset-ledger.json`, `compliance-checklist.md`, `manifest.json`, `qc-report.json`
- [ ] `DELIVERED` only after `QC_PASSED`
- [ ] Archive/restore checksums match; delete leaves `archives/trash`
- [ ] Logs and packages contain no `sk-ant-` or raw `ANTHROPIC_API_KEY` values
- [ ] UI bound to 127.0.0.1 only
- [ ] Budget cap cannot be exceeded without an explicit user action (raise cap in config)
- [ ] `docs/user-guide.md` matches the installed pins in `docs/machine-baseline.md`

## Docker / renderer checks

- [x] `docker version` succeeds (Docker Desktop running).
- \[x\] MFA image pinned by digest in `config/mfa.json` before relying on it in production.
- \[x\] MFA models downloaded once: `npm run cli -- project doctor --download-models`.
- [ ] With Docker stopped, a project still reaches `CAPTIONS_READY` on the energy fallback.
- [ ] `captions.json` records `alignmentEngine` / `alignmentVersion` / `mfaAttempted`.
- \[x\] Remotion image pinned by digest in `config/app.example.json` before use.
- [ ] Remotion is opt-in: `renderer.default = "ffmpeg"` and `CONTENT_WORKFLOW_REMOTION=0` rollback works.
- [x] `npm run spike:remotion` renders a 10s 540×960 preview and 1080×1920 final; host captions/audio/QC pass.
- [x] Host FFmpeg still burns captions, mixes audio, and passes QC after a Remotion render.
- [x] `render-report.json` records `renderer.id`, `version`, `image`, `imageDigest`, `renderMs`.
- [ ] Re-read the Remotion license before any version bump; pin 4.0.548 until then.
- [x] `docs/benchmarks.md` updated with measured times/RAM/disk.
- [ ] `.wslconfig` caps Docker memory (for example `memory=8GB`, `processors=4`, `swap=2GB`).
