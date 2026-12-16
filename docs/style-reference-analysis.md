# Style Reference Clip Analysis

Date: 2026-12-16
Source: `assets/style-reference/` — 8 iStock preview clips, local only.
Licence: third-party stock previews, kept for **style study only**. They are
git-ignored, never committed, never composited, never redistributed. Do not
reproduce the footage, the characters, or the exact compositions. This document
records reusable *style grammar*, not assets.

## 1. Technical specifications (measured with ffprobe)

| # | File | Duration | Resolution | FPS | Audio |
|---|------|----------|------------|-----|-------|
| 1 | `istockphoto-1165842235-640_adpp_is.mp4` | 10.44 s | 768×432 | 29.97 | none |
| 2 | `istockphoto-1183071232-640_adpp_is.mp4` | 16.07 s | 768×432 | 30 | none |
| 3 | `istockphoto-1183110000-640_adpp_is.mp4` | 16.07 s | 768×432 | 30 | none |
| 4 | `istockphoto-1333477511-640_adpp_is.mp4` | 12.01 s | 768×432 | 23.98 | none |
| 5 | `istockphoto-1343448073-640_adpp_is.mp4` | 10.34 s | 768×432 | 29.97 | none |
| 6 | `istockphoto-1368623546-640_adpp_is.mp4` | 10.34 s | 768×432 | 29.97 | none |
| 7 | `istockphoto-1403729659-640_adpp_is.mp4` | 20.59 s | 768×432 | 29.97 | none |
| 8 | `istockphoto-1419615650-640_adpp_is.mp4` | 20.00 s | 768×432 | 30 | none |

All are landscape 16:9, H.264, no audio. Frame inspection done by sampling four
frames per clip (10 %, 35 %, 60 %, 85 %) and reading them directly.

## 2. What each clip shows

**1 — `1165842235` (teal + circle).**
A flat-vector man in a grey shirt and navy tie, fist raised, appears inside a
large white circle on a solid teal field. He pops in and out of the circle; the
circle stays fixed. Palette: teal field, white circle, grey/navy character,
skin tone.

**2 — `1183071232` (umbrella, white ↔ black).**
A flat-vector man holds a dark, faceted umbrella. The first half is white
background with the coloured character; around the midpoint it cuts to a black
field with a white silhouette of the same pose. Palette: white, black, navy,
warm skin.

**3 — `1183110000` (arms up, white ↔ black).**
Same visual family as clip 2: a man with both arms raised on white, then the
same pose as a white silhouette on black. Minimal palette, strong silhouette.

**4 — `1333477511` (city park).**
A layered flat-vector park: blue sky, white clouds, a blue city skyline, green
trees and grass, a winding path. Two characters walk in place while carrying
balloons. Clear depth layers (sky → skyline → trees → ground) and gentle
parallax. Bright, optimistic palette.

**5 — `1343448073` (open-arms, hill).**
A man in a pale shirt and tie, arms open, on a hill under a light-blue sky with
clouds and a stylised plant. Very calm; motion is a slow idle sway plus drifting
clouds. Soft, low-contrast palette.

**6 — `1368623546` (explaining, skyline).**
A bearded man in a blue shirt gestures with both hands, explaining. Background:
sky-blue field, a blue city skyline and a rounded hedge line. Subtle talking
gesture; the character carries the motion.

**7 — `1403729659` (speech bubble).**
A man in a blue polo and purple trousers stands beside a large empty white
speech bubble on a lavender field. He gestures toward the bubble. The bubble is a
text-safe framing device; palette is lavender, white, blue, purple.

**8 — `1419615650` (office crowd).**
A lineup of flat-vector office workers — varied skin tones, hair, body types,
suits and dresses. Mostly a static ensemble shot with slight motion. Useful as a
reference for *diverse cast styling*, not as an asset.

## 3. Shared style grammar

- **Flat vector illustration.** Solid fills, hard edges, no photographic
  texture, no gradients (or only very subtle shading). Line work is optional;
  shapes carry the read.
- **Disciplined palette.** Each scene uses roughly 4–6 colours with one dominant
  background field (teal, white, black, sky blue, lavender). Accent colours are
  saturated and used sparingly.
- **Business/office archetypes.** Shirts, ties, blazers, dresses; simple faces
  (dot eyes, brows, small mouth); stylised hair shapes. Clip 8 shows the intended
  diversity of skin tone, hair and build.
- **Character first, negative space second.** The character sits centred or on a
  third; large empty areas are left for text.
- **Framing devices.** White circular masks, empty speech bubbles, and
  silhouette inversion (white ↔ black) are used to isolate a character or a
  beat.
- **Layered depth.** Sky → skyline → hedge/trees → ground, with slow parallax.
  Props are simple geometric shapes (umbrella, balloons, plant, bubble).
- **Motion vocabulary.** Smooth and slow: pop/scale in-out, idle sway, gesture,
  cloud drift, parallax, silhouette inversion. No camera shake, no fast zooms.
- **Text is never baked into the illustration.** The bubble is left empty so
  copy can be added in the edit.

## 4. What we adopt, what we do not copy

Adopt the **grammar**: flat vector shapes, palette discipline, office archetypes,
circle/bubble framing, silhouette inversion as a transition, layered parallax,
and calm looping motion.

Do **not** copy the clips themselves: no iStock footage, characters, poses,
backgrounds, or watermark. Our cast, backdrops and props stay original and come
from `config/theme*.json` tokens.

## 5. Mapping to the approved Remotion packages

| Package | Use |
| --- | --- |
| `@remotion/shapes` | circles, speech bubbles, simple geometric props |
| `@remotion/paths` | custom silhouettes, outline morphs, bubble tails |
| `@remotion/noise` | organic idle sway, cloud drift, parallax jitter |
| `@remotion/motion-blur` | smooth fast moves, used sparingly |
| `@remotion/transitions` | scene changes and the white↔black silhouette wipe |
| `@remotion/lottie` | optional original/licensed vector assets only |

## 6. Translating the landscape references to 1080×1920

- Keep the **caption band clear**; never place the circle/bubble over it.
- Character height 25–50 % of the canvas, as in `docs/visual-style.md`.
- Use the circle or speech bubble as a framing device in the upper two-thirds,
  with text placed beside or below it.
- Build backgrounds in three parallax layers and drift them slowly.
- Take colours from theme tokens, not from the clips.
- Put motion in the first 0.3 s of every scene (pop, drift, or gesture).

## 7. Measured reference data

The machine-readable palette/motion files under
`docs/AUDIT_EVIDENCE/v8/` and `v13/` describe an **older green-screen set**, not
these clips; do not treat them as measurements of this folder. The only measured
data for these 8 clips are the ffprobe values in §1. Visual observations in §2
come from direct frame inspection.

---

## 8. Implemented in the kit (first pass, 2026-12-16)

The grammar in §3 is now partly live in `packages/composition-templates/src/kit`:

- **Framing devices** — `scene.framing` accepts `"none" | "circle" | "bubble"`
  (`frames.tsx`). `circle` draws a theme-tinted disc with an accent ring behind
  the character; `bubble` draws an empty card-coloured speech bubble with a tail
  and lets the scene copy sit on top. Both are pure SVG from theme tokens, sit
  behind the components, clear the top/left margins, and stop above the caption
  band.
- **Silhouette wipe** — `transition: "silhouette"` (`motion.ts`,
  `EpisodePlayer.tsx`). An 8-frame hard wipe reveals the incoming scene
  left-to-right; a paper edge leads an ink bar with a paper accent stripe. The
  bar is bounded to the content area (y 120–1180) so captions stay legible and
  the frame QC margins are never touched.
- **Noise-driven idle and parallax** — `noise.ts` (`organic`, `organicAmp`,
  built on `@remotion/noise`). The character's idle sway adds seeded low-frequency
  noise to the existing sine breathe; park/city clouds and the pastel blobs get
  organic drift. Same seed + frame always renders the same.

Episode D opts in on two scenes (`s1-hook` circle, `s7-cta` bubble) and one
transition (`s4-punchline` silhouette). The render passed `check-frames`
(RESULT: PASS) and `QC PASSED: no findings`; stills were inspected directly.

Not done yet: the silhouette is a hard black/white bar wipe, not a
character-shaped silhouette mask, and `@remotion/shapes` / `@remotion/motion-blur`
/ `@remotion/lottie` are staged but unused.

---

*The reference clips are third-party material. This analysis exists so the
channel can develop an original flat-vector look; it is not a licence to reuse
the clips.*
