# Sound Design

*See also: `docs/animation-language.md` (entrance animations, causal timing) and `docs/layout-system.md` (sync with visual slots).*

## Layers (priority order)

1. **Voice master** — synthetic or recorded speech; the mix reference (0 dB).
2. **Music bed** — looped ambient track; ducked 10–12 dB under voice.
3. **SFX** — short synthesized cues (pop, whoosh, ping, typing, paper, thud, record-scrape); ducked 6 dB under voice.
4. **Room tone** — 0.5 s ambient noise at episode start; −36 dB floor.

## Config: `config/audio.json`

```json
{
  "voiceLevelDb": 0,
  "musicLevelDb": -18,
  "musicDuckDepthDb": 11,
  "sfxLevelDb": -24,
  "sfxDuckDepthDb": 6,
  "sfxMinGapMs": 1500,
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

## Mix Rules

- Music is ducked 10–12 dB under the voice; default `musicDuckDepthDb` = 11 dB.
- SFX are ducked 6 dB under the voice; default `sfxDuckDepthDb` = 6 dB.
- At most 1 SFX per 1.5 s on average (`sfxMinGapMs` = 1500).
- First sound must begin within 0.3 s of scene start.
- Final mix: −14 LUFS integrated loudness, −1 dBTP true peak.

## First-Sound-Within-0.3-s Rule

- If voice starts first: first syllable audible by 0.3 s.
- If music starts first: brief SFX (pop/whoosh) triggers by 0.3 s.
- If neither starts by 0.3 s: generative pop inserted at 0.2 s.

## Measurement

- Integrated loudness: −14 LUFS (±0.5 LU).
- True peak: −1 dBTP (±0.2 dB).
- SFX density: count / duration; ≤ `sfxMinGapMs`.
