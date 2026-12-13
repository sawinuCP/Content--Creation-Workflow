# Animation Language

## Casual and Attention-Grabbing

All values below are **default tunable values** in `config/animation.json`. The artist may adjust timing, easing, and content within the stated ranges.

### Entrances (200–450 ms with overshoot)

| Easing Mode | Description | Duration | Used For |
| --- | --- | --- | --- |
| `overshoot-out` | Element travels to final position, overshoots slightly (≈10% of travel), then settles back | 200–300 ms | Character pop-in, prop appear, BigNumber reveal |
| `ease-out-elastic` | Spring-like motion: overshoots and rings down 2–3 times before settling | 300–450 ms | Scene intros, format switches (hook-number → evidence-chart) |
| `back-in` | Motion starts slightly backward, then swings forward past the target | 250–350 ms | Emphasis on a key statistic or number |

### Stagger (80–120 ms between successive elements)

When multiple elements appear in a group (e.g., props, chart bars), the first starts at `t=0`, the next at `t=staggerMs`, etc. This creates a wave-like appearance.

### Anticipation and Settle

- **Anticipation**: a small reverse motion before the main action. E.g., for a punch forward, the character first pulls the arm back 50–100 ms before the forward thrust. Duration: 50–100 ms.
- **Settle**: after the main motion, 1–2 small oscillations (overshoot/undershoot) before the element rests at its final position. Duration: 100–200 ms.

### Reactions (character responds to an event)

| Trigger | Animation | Duration | Frames (at 30 fps) |
| --- | --- | --- | --- |
| BigNumber appears | Facial expression change (neutral → concerned → relieved) + small hop (character jumps up 20 px then back) | 0.2 s | 6 frames |
| ChartBar updated | Bar grows from 0% to 100% with overshoot, then settles | 200–300 ms | 6–9 frames |
| Punchline delivered | Character shrug (both shoulders) + head turn toward the punchline | 0.27 s | 8 frames |
| Notification popup | Laptop/phone pulse (scale: 1→1.1→1) + sticker-style callout with slight tilt (2–5°) | 300–400 ms | 9–12 frames |

### Secondary Motion (continuous subtle motion, never stops in a static scene)

- **Blink**: every 3–5 s, duration 0.1 s (closed 0.02 s, open 0.08 s)
- **Breathing**: chest expands/contracts every 4–6 s, amplitude 5–10 px from rest
- **Sway** (standing character): 0.5–1.0 Hz lateral shift, amplitude 3–8 px from center
- **Coffee steam** (if character holds a hot drink): particle system, 1–3 particles, lifetime 1–2 s, rises 20–30 px then dissipates
- **Tail/cape** (if applicable): subtle whip-like trailing motion, amplitude 5–10 px

### Punch-in Camera

- **Start**: wide view (full 1080×1920 canvas)
- **End**: tight on the key number or ChartBar (number scales from 1× to 1.2×)
- **Duration**: 400–600 ms
- **Easing**: ease-in-quart (starts slow, accelerates)
- **Secondary**: the key number itself has an overshoot entrace: it scales to 1.2× then settles to 1×

### Whip Transitions

Between scenes, the camera whips horizontally or vertically across the canvas, fading out the outgoing scene and fading in the incoming one.

- **Duration**: 300–500 ms
- **Easing**: linear whip motion, with ease-out fade (outgoing) / ease-in fade (incoming)
- **Used for**: scene changes, format switches (hook-number → evidence-chart), chapter changes
- **Direction**: chosen based on content flow (left→right for number→chart, bottom→top for reaction→summary)

### Sticker-Style Callouts

- A rounded-rectangle label with a slight tilt (2–5°) and a drop shadow.
- Appears near the referenced element (e.g., a callout near a BigNumber or ChartBar).
- **Duration**: 1.5–2.5 s, then fades out.
- **Used for**: highlighting a statistic, labeling a chart axis, annotating a source card, calling out a source.
- **Fade**: the callout fades out over 0.5 s, not an instant disappear.

### Motion in the First 0.3 s

- **Required**: at least one animated element must have visible motion within the first 0.3 s of a scene.
- This includes: overshoot entrance, stagger start, punch-in start, whip transition start, or secondary motion (blink, sway) already active at scene start.
- If a scene starts with a static talk-head, the first 0.3 s must include a **reaction** (e.g., character looks up, hand moves) within the first 3 frames (at 30 fps).
- The `hook-first-second rule` reinforces this: the hook (key visual element) must have motion within the first 0.3 s.

### No Static Talking Head Longer Than 1.5 s

- A scene must not contain a static (no positional animation, no secondary motion) speaking head for more than 1.5 s (45 frames at 30 fps).
- If the script requires a talk-head segment, it must include at least one of the following every 1.5 s:
  - A change in facial expression (eyebrow raise, eye direction change)
  - A head turn or nod (yaw/pitch > 15°)
  - A hand gesture (arm moves > 30 px)
  - A secondary motion (blink, sway)
  - A punch-in or camera move

---

# Sound Design

## Overview

The mix has four layers, in order of priority (from highest to lowest):

1. **Voice master** — the synthetic or recorded speech; always the reference (0 dB).
2. **Music bed** — ambient soundtrack, looped if needed; ducked under the voice.
3. **SFX** — short sound effects (pop, whoosh, ping, typing, paper, thud, record scratch); ducked under the voice.
4. **Room tone** — 0.5 s of ambient noise at the start; fills gaps to avoid digital silence.

All levels are **config values** in `config/audio.json`.

## Layer Details

### Voice Master

- Format: PCM s16le or 32-bit float WAV.
- Sample rate: 24 kHz (minimum) — 48 kHz recommended.
- Loudness target: **−14 LUFS** (integrated, measured on the final mix).
- True peak: **−1 dBTP** (maximum).
- The voice master is the reference against which everything else is ducked.

### Music Bed

- Sourced from `assets/music/` (synthesized placeholder or CC0 user file).
- Loopable, designed to play continuously under the entire episode.
- **Ducking**: music is reduced in level by **10–12 dB** under the voice master.
- **Depth**: the ratio of music-under-voice is controlled by `duckDepthDb` in `config/audio.json` (default: 11 dB).
- **Fade**: 2 s fade-in at start, 2 s fade-out at end, loop crossfade 200 ms.
- **SFX priority**: at most about **1 SFX per 1.5 s on average** across the full episode. If multiple SFX occur close together, the earliest takes priority and subsequent ones are attenuated by 6 dB.

### SFX (Synthesized in Code, no license risk)

| Cue Type | Trigger | Sound | Duration |
| --- | --- | --- | --- |
| `pop` | Number reveal, chart bar finish | Sharp pop, 2 kHz carrier, 200 ms | 100–200 ms |
| `whoosh` | Transition between scenes, format switch | Broadband whoosh, 500–8000 Hz, 300 ms | 200–400 ms |
| `ping` | Notification, alert | High-pinglead, 4 kHz, 100 ms | 50–100 ms |
| `typing` | Typing scene, key presses | Rhythmic typing, 50–200 ms per keystroke | per-key |
| `paper` | Document handoff, page turn | Paper rustle, 200–500 ms | 200–500 ms |
| `soft thud` | Object drop, impact | Low thud, 100–200 Hz, 200 ms | 100–200 ms |
| `record scratch` | Humor beat, sudden stop | Scratch audio, 200–4000 Hz, 400 ms | 300–500 ms |

- All SFX are **synthesized in code** first (no external license needed).
- User-provided CC0 files may be substituted later via `config/audio.json` `sfxFile` field.
- Each SFX has a **level range** (ducked by default; see mix rules below).
- SFX are **panned** center unless the scene specifically calls for stereo.

### Mix Rules (config values in `config/audio.json`)

| Parameter | Default | Description |
| --- | --- | --- |
| `voiceLevelDb` | 0 dB (reference) | Voice master level |
| `musicLevelDb` | −18 dB | Music bed level (relative to voice) |
| `musicDuckDepthDb` | 11 dB | How much music is ducked under voice |
| `sfxLevelDb` | −24 dB | SFX level (relative to voice) |
| `sfxDuckDepthDb` | 6 dB | How much SFX are ducked under voice |
| `sfxMaxPer1s` | 1 | Max average SFX per second |
| `roomToneLevelDb` | −36 dB | Ambient noise floor |
| `targetLufs` | −14 LUFS | Integrated loudness target |
| `truePeakCeilingDb` | −1 dBTP | True peak ceiling |

### First Sound Within 0.3 s

- The first non-room-tone sound must begin **within 0.3 s** of scene start.
- If the voice starts first, the first syllable must be audible by 0.3 s.
- If the music starts first, a brief SFX (pop or whoosh) must trigger by 0.3 s.
- If neither voice nor music starts by 0.3 s, a **generative SFX** (pop) is automatically inserted at 0.2 s.

## Measurement

- Integrated loudness: **−14 LUFS** (±0.5 LU) measured on the full mix.
- True peak: **−1 dBTP** (±0.2 dB) on the final inter-sample peak.
- LUFS per layer: optional metering to verify ducking depth.
- SFX density: SFX count / episode duration; must be ≤ `sfxMaxPer1s`.

---

## config/audio.json (starter)

```json
{
  "voiceLevelDb": 0,
  "musicLevelDb": -18,
  "musicDuckDepthDb": 11,
  "sfxLevelDb": -24,
  "sfxDuckDepthDb": 6,
  "sfxMaxPer1s": 1,
  "roomToneLevelDb": -36,
  "targetLufs": -14,
  "truePeakCeilingDb": -1,
  "sfx": [
    { "cue": "pop", "durationMs": 150, "pitchSemitones": 0 },
    { "cue": "whoosh", "durationMs": 300, "pitchSemitones": 0 },
    { "cue": "ping", "durationMs": 75, "pitchSemitones": 0 },
    { "cue": "typing", "durationMs": 50, "pitchSemitones": 0, "perSecond": 3 },
    { "cue": "paper", "durationMs": 300, "pitchSemitones": 0 },
    { "cue": "soft-thud", "durationMs": 150, "pitchSemitones": 0 },
    { "cue": "record-scratch", "durationMs": 400, "pitchSemitones": 0 }
  ]
}
```
