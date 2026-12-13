# Layout System

## Named Slots per Layout

Each layout defines a set of named regions (slots) that components snap to at render time. Slots guarantee consistent positioning and enforce overlap rules.

### Slot Definitions

| Layout | Slot Name | Description | Typical Width | Typical Height | X Offset | Y Offset |
| --- | --- | --- | --- | --- | --- | --- |
| **hook-number** | `hook.left` | Left panel: character or interactive prop | 240 px | 360 px | 40 px | 200 px |
| | `hook.right` | Right panel: BigNumber, ChartBar | 300 px | 360 px | 740 px | 200 px |
| | `hook.top` | Top banner: hook text, title | 540 px | 100 px | 0 px | 0 px |
| | `hook.bottom` | Bottom bar: source card, caption | 540 px | 120 px | 0 px | 1720 px |
| | `prop.1` | First interactive prop (laptop, phone) | 120 px | 200 px | variable | variable |
| | `prop.2` | Second interactive prop | 120 px | 200 px | variable | variable |
| **evidence-chart** | `chart.left` | Left panel: chart component | 400 px | 400 px | 40 px | 200 px |
| | `chart.right` | Right panel: source card, stats | 200 px | 400 px | 840 px | 200 px |
| | `chart.top` | Top banner: chart title | 600 px | 80 px | 0 px | 0 px |
| | `chart.bottom` | Bottom bar: captions, source card | 600 px | 120 px | 0 px | 1840 px |
| | `prop.1` | First interactive prop | 120 px | 200 px | variable | variable |
| | `prop.2` | Second interactive prop | 120 px | 200 px | variable | variable |

### Overlap Rules

1. **Text never overlaps text**: text slots are non-overlapping; if two text blocks would intersect, the later-slot block shifts down or wraps.
2. **Text never overlaps a face**: a character's head bbox (radius 180 px from center) is a no-text zone. Text slots automatically keep a 24 px minimum gap from the face circle.
3. **Text never overlaps a chart**: the chart bbox (typically 400×400 at chart.left/chart.right) is a no-text zone. Minimum gap: 24 px from chart edges.
4. **Characters may overlap only the background and declared props**: a character's body bbox may overlap the background image and any prop listed in `prop.1`/`prop.2` for that layout. Overlap with any other element is an error.
5. **Minimum gap between text blocks**: 24 px (tunable via `config/layout.json` `minTextGapPx`). If the gap between two text elements is less than this, the renderer inserts a line break or shifts the second block.
6. **Prop overlap is allowed only when the prop is listed in the layout's `prop.*` slots**: an unlabeled prop overlapping a character or text is a `VARIATION_FORMAT` guard finding.

### Config: `config/layout.json`

```json
{
  "minTextGapPx": 24,
  "faceNoTextZonePx": 180,
  "chartNoTextZonePx": 24,
  "slots": { ... } // per-layout slot definitions as above
}
```

### Measurement

Overlap is measured at **sampled frames** (every 3rd frame during animations, every 15th at rest) using the slot bounding boxes. The `layoutOverlapGuard` (see Guard 4.17) reports the worst overlap percentage and smallest gap.

---

# Animation Language

## Casual and Attention-Grabbing

All animation values are **tunable in config** (`config/animation.json`). The language below is the default; artists may adjust timing, easing, and content within the defined ranges.

### Entrances (200–450 ms with overshoot)

| Easing | Description | Duration | Used For |
| --- | --- | --- | --- |
| `overshoot-out` | Overshoots target then settles back | 200–300 ms | Character pop-in, prop appear |
| `ease-out-elastic` | Spring-like return to rest | 300–450 ms | Scene transitions, big appearance |
| `back-in` | Anticipates backward, then forward | 250–350 ms | Emphasis on key number reveal |

### Stagger (80–120 ms between successive elements)

Used when multiple props/characters appear in the same slot group. The first element starts at `t=0`, the next at `t=staggerMs`, etc.

### Anticipation and Settle

- **Anticipation**: a small reverse motion before the main action (e.g., pull back before a punch forward). Duration: 50–100 ms.
- **Settle**: after the main motion, 1–2 small oscillations before settling. Duration: 100–200 ms.

### Reactions (character responds to an event)

| Event | Animation | Duration | Frames |
| --- | --- | --- | --- |
| BigNumber appears | Expression change (e.g., neutral → concerned → relieved) + small hop (up 20 px then back) | 6 frames (at 30 fps) | 0.2 s |
| ChartBar updated | Chart bar grows from 0 to full height with overshoot | 200–300 ms | 6–9 frames |
| Punchline delivered | Character shrug (both shoulders) + head turn | 8 frames (at 30 fps) | 0.27 s |
| Notification popup | Laptop/phone pulse + sticker-style callout tilt | 300–400 ms | 9–12 frames |

### Secondary Motion (continuous subtle motion, never stops)

- **Blink**: every 3–5 s, duration 0.1 s (closed 0.02 s, open 0.08 s)
- **Breathing**: chest expands/contracts every 4–6 s, amplitude 5–10 px
- **Steam** (if hot drink): rises 20–30 px over 2 s, dissipates over 3 s
- **Sway** (standing character): 0.5–1.0 Hz lateral shift, amplitude 3–8 px
- **Coffee steam**: particle system, 1–3 particles, lifetime 1–2 s

### Punch-in Camera

- Start focal length: wide (full canvas)
- End focal length: tight on key number/chart
- Duration: 400–600 ms
- Easing: ease-in-quart
- Effect: key number grows from 1× to 1.2× scale, secondary motion (overshoot) on the number

### Whip Transitions

- Between scenes: camera whips horizontally or vertically across the canvas, fading out the outgoing scene and fading in the incoming one.
- Duration: 300–500 ms
- Easing: linear whip, ease-out fade
- Used for: scene changes, format switches (hook-number → evidence-chart)

### Sticker-Style Callouts

- A rounded-rectangle label with a slight tilt (2–5°) and a drop shadow.
- Appears near the referenced element (e.g., a callout near a BigNumber).
- Duration: 1.5–2.5 s, then fades out.
- Used for: highlighting a statistic, labeling a chart axis, annotating a source card.

### Motion in the First 0.3 s

- **Required**: at least one animated element must have visible motion within the first 0.3 s of a scene.
- This includes: overshoot entrance, stagger start, punch-in start, whip transition start, or secondary motion (blink, sway) already active.
- If a scene starts with a static talk-head, the first 0.3 s must include a **reaction** (e.g., character looks up, hand moves) within the first 3 frames.
- The `hook-first-second rule` (see below) reinforces this.

### No Static Talking Head Longer Than 1.5 s

- A scene must not contain a static (no positional animation, no secondary motion) speaking head for more than 1.5 s (45 frames at 30 fps).
- If the script requires a talk-head segment, it must include at least one of the following every 1.5 s:
  - A change in facial expression
  - A head turn or nod
  - A hand gesture
  - A secondary motion (blink, sway)
  - A punch-in or camera move

---

# Sound Design

## Overview

The mix has four layers, in order of priority:

1. **Voice master** — the synthetic or recorded speech; always at 0 dB reference.
2. **Music bed** — ambient soundtrack, looped if needed; ducked under the voice.
3. **SFX** — sound effects (pop, whoosh, ping, typing, paper rustle, record scratch, etc.); ducked under the voice.
4. **Room tone** — 0.5 s of ambient silence at the start; fills gaps to avoid digital silence.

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
