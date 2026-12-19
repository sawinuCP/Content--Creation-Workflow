# Advanced Remotion shots for this workflow

Research date: 2026-12-18. Scope: stronger 55–60 second, 9:16, narration-led videos made from an approved script and local media. This is a research and implementation design, not a claim that the listed features are already implemented. It complements [the capability catalog](remotion-capabilities-for-shorts.md) and [the MP4 review](video-generation-enhancement-plan.md). No AI model key, new generative model, or Pixabay integration is assumed.

Implementation status and subsequent Pixabay/media/caption decisions are tracked in [advanced Remotion implementation progress](advanced-remotion-implementation-progress.md). The original candidate descriptions below record the research starting point; use the progress file for current behavior.

## Decision

The most valuable Remotion extension is a **shot system**: a scene should specify its focal subject, visual action, source asset, and timed reveals, rather than only a layout and an entrance animation. Remotion already supplies the frame-accurate building blocks. The agent or human director still chooses what the viewer needs to see. Build the shot vocabulary around the approved script, then use effects selectively.

The current renderer is pinned to **Remotion 4.0.548**. `EpisodePlayer.tsx` renders one timed scene per beat with custom cut/slide/zoom/iris/silhouette transitions. `components.tsx` contains the illustrated component kit, word-timed captions, a generic camera push, and optional `Img`/`OffthreadVideo` scene media. `episode.ts` permits one local media item per scene with source/license, but no source trim, focal point, camera path, layers, phrase-triggered visual actions, or shot-specific caption treatment. `scripts/episodeMedia.ts` checks that a video covers the whole scene and stages it for the offline render. The new `ComparisonStage` demonstrates an explicit within-scene reveal, but it does not create a general shot system. These are code observations, not limitations of Remotion itself.

## Candidate extensions, ranked for this repo

| Order | Shot feature and viewer benefit | Remotion mechanism | Repo change and validation | Cost / constraint |
| --- | --- | --- | --- | --- |
| 1 | **Phrase-timed visual actions.** A document highlights the exact line as it is spoken; a process moves to its next step; a comparison reveals its conclusion at the right phrase. | Convert approved word timestamps to local frames and drive `interpolate()`/`spring()` from those frames. Remotion requires frame-derived animation for deterministic rendering. [Animation](https://www.remotion.dev/docs/interpolate), [determinism](https://www.remotion.dev/docs/troubleshooting/css-animations). | Add optional `actions[]` to each scene, with `wordIndex`, `kind`, and target component/layer. Resolve and range-check in `episode.ts`, as existing SFX/effects do. Pass resolved local action frames into components. Check 3 or more frames around every cue. | Small to medium. Does not need a package or AI key. Avoid unrelated movement just to satisfy motion QC. |
| 2 | **Directed media framing.** A vertical crop follows the actual subject; a still has a purposeful push or pan; a clip starts at the useful moment. | `Img`/`OffthreadVideo`, CSS transforms and `objectPosition`; `OffthreadVideo` supports `trimBefore` and `durationInFrames` in the pinned version. [OffthreadVideo](https://www.remotion.dev/docs/offthreadvideo), [transforms](https://www.remotion.dev/docs/transforms). | Add `trimStartSec`, `focalPoint`, `startCrop`, `endCrop`, and safe-region fields to `EpisodeMedia`. Update `episodeMedia.ts` to validate the **selected source interval**, not just full-file length. Keep local staging, hashes and provenance. Test portrait/landscape assets and face/caption clearance. | Medium. Needs selected, licensed media; Pixabay ingestion can later feed the same local-media contract. Do not assume a center crop is safe. |
| 3 | **Editorial shot templates.** The visual tells the story: before/after, evidence zoom, range comparison, process chain, timeline, quote, map, or device demo. | Native React/SVG, `@remotion/paths` (`evolvePath`, `interpolatePaths`) and shapes. Path morphing exists from v4.0.529. [Path drawing](https://www.remotion.dev/docs/paths/evolve-path), [path interpolation](https://www.remotion.dev/docs/paths/interpolate-paths). | Define a small set of typed shot components and storyboard props. Start with `EvidenceFocus`, `TimelineReveal`, and `BeforeAfter` because they address the reviewed videos' repeated cards and empty space. Each must show a fact, action, or contrast supplied by the script/claim ledger. | Medium per template. Avoid inventing numbers, screenshots, documents or people. A template is useful only when the beat calls for it. |
| 4 | **Responsive typography and spatial layout.** Strong headlines and evidence labels stay readable on a phone. | `@remotion/layout-utils` provides `fitText()`, `fitTextOnNLines()`, `fillTextBox()` and `measureText()`; it is already installed. [Layout utilities](https://www.remotion.dev/docs/layout-utils/). | Apply measured text fitting to hero cards, comparisons, documents and CTAs; reserve caption and UI zones first, then size the subject and text. Reject excessive copy at storyboard validation. Check exported frames using the renderer's actual font. | Small to medium. Measurement must happen after font load; the CSS size must match the measured style. [Font/measurement guidance](https://www.remotion.dev/docs/flickering). |
| 5 | **Layered 2D depth.** A supplied foreground cutout moves differently from its background, or a document passes in front of a desk scene. | Multiple `Img` layers, clipping/SVG masks, separate frame-driven transforms. No 3D engine is required for a modest parallax shot. [Image/video rendering](https://www.remotion.dev/docs/videos/), [transforms](https://www.remotion.dev/docs/transforms). | Add an optional media-layer list with per-layer source, source/license, z-order, crop and path. Permit only deliberate layers; stage and hash every referenced file. Test seams and edges through the entire move. | Medium. Requires genuinely separate or manually prepared layers; one flat image cannot reveal hidden background detail. Avoid untracked remote URLs during Docker rendering. |
| 6 | **Cut logic and controlled transition polish.** A match cut connects repeated objects; a wipe follows movement; a light leak bridges a time/location change. | Current custom `EpisodePlayer` already handles several transitions. `TransitionSeries` supports overlapping transitions and overlays; overlays preserve duration, transitions shorten it. Its `motionBlur` prop exists from v4.0.545, within the pin. [TransitionSeries](https://www.remotion.dev/docs/transitions/transitionseries), [motion blur](https://www.remotion.dev/docs/motion-blur). | First fix low-information cut frames in the current player. If `TransitionSeries` is adopted, reconcile overlap math with word-aligned scene boundaries and captions. Use a small transition vocabulary selected by narrative relationship. | Medium to high. Motion blur samples multiply render work and its Studio preview has Chrome/HTML-in-canvas conditions. Measure in Docker before default use. |
| 7 | **Consistent grade across mixed media.** Footage from different sources feels like one channel without flattening skin or destroying chart contrast. | `@remotion/effects` offers `colorCorrection()`, `levels()`, `curves()` and `lut()` on supported canvas-based media. Current docs describe ordering corrections before LUT. [Color correction](https://www.remotion.dev/docs/color-correction). | Evaluate `@remotion/effects`/`@remotion/media` as direct pinned dependencies, then add shot-level correction presets and a final look. Compare same-source stills, skin tones, paper whites, caption contrast and render time. | Medium. Current `CinematicLayer` already adds vignette/leak/grain; another blanket grade could reduce clarity. Run a small compatibility spike before changing all media tags. |
| 8 | **Evidence and data drawing.** A chart line grows to a verified point; a source excerpt is framed and highlighted; a timeline communicates order. | SVG paths, `evolvePath()`, masks and frame-based annotation. [Paths](https://www.remotion.dev/docs/paths/evolve-path). | Bind visible values, labels, units, date and source IDs to approved claim data. Validate no onscreen number appears without a claim mapping. Design for short viewing time; one insight per chart. | Medium. The data and context must be correct before animation. |
| 9 | **Script-aware preview.** A reviewer jumps to a beat and sees its narration, source, visual purpose and nearby frames. | Remotion Studio can inspect compositions; `@remotion/player` supports frame seeking via `seekTo()`. [Player](https://www.remotion.dev/docs/player/player), [parameterized compositions](https://www.remotion.dev/docs/parameterized-rendering). | Create an episode-specific preview surface or generated Studio input; show shot list, cue markers, source/licensing and approval status. Keep approval hashes linked to the rendered version. | Medium to high. This improves the human loop, not directly the pixels. Existing fixture-bound `remotion/entry.tsx` is insufficient for reviewing an arbitrary episode without an episode-specific adapter. |
| 10 | **Special-purpose motion only.** A 3D phone or geographic route can clarify an episode that truly needs it. | `@remotion/three` integrates React Three Fiber with frame-driven `<ThreeCanvas>`; maps require source data and map assets. [ThreeCanvas](https://www.remotion.dev/docs/three-canvas), [maps](https://www.remotion.dev/docs/maps). | Add one isolated composition/shot type only after a storyboard calls for it. Benchmark the Windows/Docker render and review source accuracy. | High. `@remotion/three` is not installed directly; 3D/Map rendering adds asset, performance and verification work. Do not make it the default style. |

### Things to keep out of the first implementation pass

- **Speed-ramp callbacks:** the documented callback playback speed begins at v4.0.551, above this repo's 4.0.548 pin. An upgrade needs a separate render regression. [Speed ramps](https://www.remotion.dev/docs/speed-ramps).
- **Audio-reactive decoration:** `@remotion/media-utils` can derive waveform/spectrum data, but this channel's voiceover already has word timings. Use audio visualization when the video is specifically about sound, not as a default background. [Audio visualization](https://www.remotion.dev/docs/visualize-audio).
- **Generic Lottie packs:** `@remotion/lottie` is installed, but expression support can be nondeterministic. Use individually approved animations with a frame review. [Lottie](https://www.remotion.dev/docs/lottie/).
- **Every new transition/effect in one short:** the documentation lists many presentations, but visual variety should come from the subject, shot size, evidence and action first. [Transitions](https://www.remotion.dev/docs/transitioning).

## Proposed storyboard extension

Keep the current `EpisodeScript`/`EpisodeStoryboard` and one-scene-per-beat timing for the first step. Add optional fields so existing fixtures continue to render. Resolve phrase timing before entering Remotion; do not fetch sources during frame rendering. A **design sketch**, not a committed schema:

```json
{
  "id": "s3",
  "beatId": "b3",
  "layout": "hero",
  "shotPurpose": "Show why the two offers differ beyond base pay",
  "visualType": "comparison",
  "subject": "two offer summaries",
  "media": {
    "kind": "image",
    "file": "media/approved-offer-photo.jpg",
    "source": "creator-supplied",
    "license": "creator-owned",
    "focalPoint": { "x": 0.63, "y": 0.41 },
    "startCrop": { "scale": 1.0, "x": 0.0, "y": 0.0 },
    "endCrop": { "scale": 1.08, "x": -0.02, "y": 0.01 }
  },
  "actions": [
    { "kind": "reveal", "target": "left", "wordIndex": 31 },
    { "kind": "reveal", "target": "right", "wordIndex": 36 },
    { "kind": "highlight", "target": "takeaway", "wordIndex": 42 }
  ],
  "components": [
    { "type": "ComparisonStage", "slot": "hero", "props": { "title": "Compare the whole offer", "left": "Base pay", "right": "Benefits and flexibility", "takeaway": "Check the full tradeoff" } }
  ]
}
```

`wordIndex` in the current schema is global, as used for sound cues and screen effects. A production implementation should keep that convention, check that every cue belongs to its scene, and avoid treating an arbitrary storyboard string as a trusted claim. If a scene needs multiple editorial shots inside one narration beat, add a separately validated `shots[]` timeline later; the first phase can sequence actions inside one scene.

## Example visual direction across topics

| Script beat | Shot sequence within the beat | Why it is stronger than a generic card |
| --- | --- | --- |
| US pay: “The base salary is higher, but the total package differs” | Two offer summaries enter; the relevant terms are highlighted as named; a restrained conclusion appears. | The visual comparison follows the spoken tradeoff. Amounts appear only when verified. |
| Layoffs: “Check the notice date and benefit deadline” | Approved notice excerpt fills the safe area; camera moves to the date; a line/marker identifies the deadline. | The document is the subject, and the action tells the viewer where to look. |
| Workplace AI: “A reviewer catches a wrong field” | Supplied screen capture or recreated, clearly labeled demo; zoom to the field; corrected value is revealed at the spoken phrase. | Shows the actual task and human review, without implying an unsourced real system. |
| General topic: “A garden plan changes after the rain” | Establishing photo/footage, a simple route or before/after layout, then one decisive detail. | The template changes with the topic; the same channel typography/captions hold it together. |

## Implementation order and proof

1. **Shot contract and actions:** add optional scene purpose and cue-driven actions; validate targets, ranges and existing-fixture compatibility. Prove with one evidence beat and one comparison beat where the named phrase triggers the visible change.
2. **Media framing:** add trim, crop and focal path to the existing local media adapter. Use creator-supplied test clips and stills; inspect start/middle/end portrait frames and source range boundaries. Keep this contract independent of where the file was found so the later Pixabay integration can supply files without taking over shot direction.
3. **Three native templates and typography:** evidence focus, timeline/process, before/after; apply text measurement and caption-safe geometry. Render one jobs/pay example, one AI example and one unrelated topic. Inspect complete MP4s with audio, not only isolated stills.
4. **Transition and grade trials:** compare against the same scenes. Record render time and cut-frame quality; adopt only effects that make a visible improvement. Preserve the final H.264/AAC audio and visual QC route.
5. **Reviewer preview:** expose shot reasons, source IDs and cue frames alongside an episode-specific Studio/Player preview, then connect it to the existing approval record.

Acceptance for each phase: no invented visual claims; no clipping or caption collision; no empty cut frames; a clear content change at the approved cue; stable output when the same frame is rendered out of order; and a human review of the full portrait video. A passing pixel-motion or export check alone cannot establish that the shot explains the script.

## Source and version notes

The API statements above were checked against current Remotion documentation on 2026-12-18. Documentation can describe features newer than this repo's pin, so the version marker on each API matters. The recommended first phase uses APIs already present or existing code patterns under 4.0.548. `@remotion/effects`, `@remotion/media`, `@remotion/three` and a dedicated review Player would require explicit dependency and Docker compatibility work before adoption. No proposal here requires a model key or the unfinished Pixabay integration.
