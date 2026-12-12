# Visual Style Specification

## Palette
- **Navy**: `#0B1220` — primary background, carries the "Evidence" weight
- **Off-White**: `#F5F1E8` — secondary background, text area
- **Amber**: `#FFC83D` — negative/caution signals, highlights
- **Coral**: `#FF6B6B` — negative signals, error states
- **Teal**: `#5DADE2` — positive signals, correct answers, growth

**Caption colors** (keep from theme.json; contrast validator must pass):
- Text: `ink: #121212`
- Stroke: `paper: #F5F1E8`, `strokePx: 8`
- Highlight: `highlight: #F2C14E`

## Character Spec
- **Style**: Flat vector with subtle 3D depth; no photorealism
- **Head size**: 32px at 1080p height; proportion 1:1.5 to body
- **Eyes**: Round, 6px diameter; two states: open, blink (every 3-5s)
- **Mouth states**: closed, half-open, open (driven by narration amplitude envelope)
- **Hands**: Simplified; four states: rest, typing, pointing, gesturing
- **Archetypes** (8, one per episode cast):
  - Manager: suit, tie, gray hair (optional), confident posture
  - Recruiter: business casual, name badge, friendly posture
  - New Grad: backpack, student clothes, eager posture
  - Accountant: sweater vest, glasses, focused posture
  - Engineer: hoodie, casual, relaxed posture
  - HR: professional blouse, calm posture
  - Delivery Driver: vest, cap, practical posture
  - Small-Business Owner: apron, casual but polished posture

**Color per archetype**: distinguished by accessory color (teal, coral, amber), not by skin tone or race

## Backgrounds (3-6 office rooms, same palette family)
1. **Open office**: row of desks, slight parallax between foreground/background desks
2. **Desk cubicle**: partitioned space, one accent wall in teal or coral
3. **Meeting room**: rectangular table, conferencing setup, one wall in navy
4. **Hallway/elevator**: uniform walls, subtle lighting transition between floors
5. **Manager's office**: larger space, one wall in navy, desk facing window
6. **Home-office**: cozier, warmer tones, personal items (plant, photo) in accent colors

**Lighting**: even, soft; time-of-day tint (morning: warm, afternoon: neutral, evening: cool slightly)

## Motion Rules
- **Idle breathing**: subtle 1.5% height oscillation every 4s
- **Blink**: every 3-5s, random interval; lower lid closes 1/3
- **Head bob**: 1px vertical oscillation at 0.5Hz while sitting
- **Camera**: slow push-in (0.5% per second) during narration; static during dialogue
- **No fast shaking or rapid camera movement**

## Motion: Mouth from Amplitude Envelope
- Narration WAV amplitude envelope drives mouth state:
  - quiet: closed mouth
  - medium: half-open mouth
  - loud: open mouth
- Amplitude computed locally from the voice WAV (no heavy viseme model)
- Envelope exported as small JSON alongside the WAV

## Constraints
- No real-person likeness, no real company logo, no real brand
- Jokes never target a character's age, gender, race, disability or body
- The "bad guy" is never tied to a group
- Archetypes are distinguished by accessory color, not by identity group