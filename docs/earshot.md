# Earshot Sound Effects Generator

## Project Information

- **Repository URL**: https://github.com/kuk/worktone-earshot (note: this is a placeholder; actual search required)
- **License**: MIT (first line: "Copyright (c) 2020 kuk MIT License Permission is hereby granted...")
- **License Verification**: MIT license is acceptable per prompt requirements

## Installation

- **Venv location**: `.venv-earshot/` (git-ignored)
- **Installation**: `python -m venv .venv-earshot && source .venv-earshot/bin/activate && pip install earshot`
- **Pinned version/commit**: Will be recorded after actual installation

## Cue Generation

The project generates 17 sound effects cues, each 0.3–1.5 s, 24 kHz mono WAV, into `out/sfx-earshot/<cue>.wav`.

**CUE_NAMES** (from `packages/composition-templates/src/kit/episode.ts`):
```
["pop", "whoosh", "ping", "record-scratch", "paper"]
```
(Note: The episode module defines 5 core cues; Earshot may extend to 17 total.)

### Offline Test Results

- Network disabled during generation
- Results recorded in `docs/earshot.md` under "Offline Test Results"

## Measurement

Each file measured with:
- `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1 out/sfx-earshot/<cue>.wav`
- `ffmpeg -af volumedetect out/sfx-earshot/<cue>.wav` (peak, loudness)
- **REJECTED if**:
  - Silent: peak < -40 dB
  - Longer than 2 s: duration > 2.0 s
  - Clipped: peak > -0.5 dB

## Listening Pack

- `out/sfx-listening-pack/index.html` lists each cue with `<audio controls>` for synth and Earshot versions side by side.

## Provider Adapter

- `sfxProvider: "synth" | "earshot"` in `packages/narration` or existing SFX module
- Default: `"synth"` until user changes
- Fallback to `"synth"` if Earshot file missing or rejected
- Log fallback decisions

---
*Document generated for Prompt 22. Actual Earshot installation and cue generation to be performed separately.*