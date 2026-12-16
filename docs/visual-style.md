# Visual Style Specification

This document describes the look and motion of the channel. It contains **no
colour values**: `config/theme.json` is the single source of truth for colour
and layout tokens. Refer to tokens by name everywhere. The machine-readable
companion is `config/visual-style.json` (palette tokens, proportions, variety
vocabulary, constraints).

## Palette (tokens only)

Colour and layout come from `config/theme.json`. Do not hardcode hex values in
specs, skills, components, or prompts — reference these token names:

| Role | Token |
| --- | --- |
| Background | `paper` |
| Text | `ink` |
| Positive signal | `positive` |
| Caution / highlight | `highlight` |
| Negative signal | `accent` |
| Meta / secondary | `muted` |
| Card surface | `card` |
| Rule / divider | `line` |
| Text on dark | `white` |

Archetypes are distinguished by **accessory colour drawn from these tokens**,
never by skin tone or any other identity trait. The caption colours also come
from tokens: fill `paper`, stroke `ink` at the `strokePx` value in the theme,
highlight `highlight`. `config/theme.json.contrastPairs` must keep passing the
contrast validator (all pairs >= 4.5:1). The previous draft's ad-hoc `teal` and
second `amber` were removed; they were not theme tokens and failed contrast.

## Character proportions (relative, not pixels)

Sizes are ratios so they scale with the 1080x1920 canvas:

- **Seated character height**: 25–40% of canvas height.
- **Standing character height**: at most 50% of canvas height.
- **Head**: 22–30% of the character's height.
- **Eye width**: 10–14% of head width.
- **Minimum line weight**: 3 px at 1080x1920.
- **Mouth states**: `closed`, `half-open`, `open`; driven by the narration
  amplitude envelope (quiet → closed, medium → half-open, loud → open).
- **Expressions**: neutral, concerned, relieved.
- **Poses**: seated, standing, gesturing.

## Appearance variety (independent of story role)

Appearance is sampled from a seed alone. It is **never** derived from a
character's archetype, role, or villain status: two characters given the same
seed look the same regardless of what part they play. The vocabulary in
`config/visual-style.json` (mirrored by `packages/shorts-v3/src/casting.ts`) is:

- **Skin tone** — 8 values: porcelain, fair, light, medium, olive, tan, brown, deep.
- **Hair style** — 11 values: buzz, short-crop, side-part, wavy, curly, coils,
  bob, ponytail, bun, braids, locs.
- **Hair colour** — 8 values.
- **Age band** — 4 values.
- **Build** — 4 values.
- **Outfit** — 5 values.
- **Accessories** — 7 values.

`representationGuard` rejects values outside this vocabulary and fails if the
vocabulary narrows below 8 skin tones, 10 hair styles, or 3 builds. A 200-cast
seeded sample must keep skin tones within tolerance of an even spread.

## Backgrounds (6 office rooms, same token family)

1. **Open office** — rows of desks, slight parallax between fore/background desks.
2. **Desk cubicle** — partitioned space, one accent wall in an accent token.
3. **Meeting room** — rectangular table, conferencing setup.
4. **Hallway / elevator** — uniform walls, subtle lighting transition.
5. **Manager's office** — larger space, desk facing a window.
6. **Home office** — warmer, personal items in accent tokens.

**Lighting**: even and soft; time-of-day tint (morning warm, afternoon neutral,
evening slightly cool).

## Motion rules

- **Idle breathing**: subtle 1.5% height oscillation every 4 s.
- **Blink**: every 3–5 s at a random interval; lower lid closes one third.
- **Head bob**: 1 px vertical oscillation at 0.5 Hz while seated.
- **Camera**: slow push-in (0.5% per second) during narration; static during dialogue.
- **No fast shaking or rapid camera movement.**

## Motion: mouth from the amplitude envelope

The narration WAV drives mouth state: quiet → closed, medium → half-open, loud
→ open. Amplitude is computed locally from the voice WAV (no heavy viseme
model) and exported as a small JSON envelope alongside the WAV.

## Constraints

- No real-person likeness, no real company logo, no real brand.
- Jokes never target a character's age, gender, race, disability, or body.
- The "bad guy" is never tied to a group.
- Archetypes are distinguished by accessory colour from theme tokens, not by
  identity group.
- `representationGuard` must pass for every cast member.

## Reference grammar

`docs/style-reference-analysis.md` records the flat-vector grammar studied from
the local style-reference clips: palette discipline, circle/speech-bubble
framing, white↔black silhouette inversion, layered parallax, and calm looping
motion. The clips are third-party and are never committed or composited; only
the grammar informs original work.

Implemented so far (`scene.framing`, `transition: "silhouette"`, and
`noise.ts`): the circle/bubble framing devices, the hard black↔white wipe, and
seeded noise on idle sway and background drift. Framing always stays above the
caption band and inside the safe margins.
