---
name: professional-video-graphic-design
description: Art-direct the visual language, typography, interface graphics, motion hierarchy and mixed-media composition of an approved Episode D short. Use for a new storyboard or a visual revision; pair with professional-video-production for full videos.
metadata:
  version: "1.0.0"
---

# Professional video graphic design

Read the approved script brief and [renderer capability map](../../../docs/professional-video-production.md#capability-map). This skill owns the **graphic language** of the shot; [professional-video-production](../professional-video-production/SKILL.md) owns narrative purpose, continuity and final review. Remotion executes fields and components, not aesthetic prose.

## Art-direct this episode

1. State the one idea viewers must recognize in each shot. Choose a visual form that makes that idea easier to grasp: source artifact, physical object, character action, diagram, comparison, data graphic, interface or licensed real media. Use interface imagery only when an interface is part of the story.
2. Set a small episode design system: approved channel palette and font roles; one primary emphasis color; spacing/alignment rule; shape treatment; foreground/background contrast; and one motion character. Distinguish global rules from scene-specific departures. Match the subject: a history story may need restrained archival treatment, a finance explanation a crisp data hierarchy, and a human story a quiet image-led composition.
3. Give every shot a focal hierarchy: primary subject, supporting context, then source/label. Check the first frame, settled frame and exit at phone size. Use the existing slot boxes and caption band; keep essential faces, evidence and text outside obstructions. If a prop wraps too far or overlaps, shorten the copy or implement a fit/layout change and rerender.
   Leave the lower area empty when it improves hierarchy. A footer is justified only for a source, necessary context, or a specific action; do not fill it with repeated slogans or generic prompts.
4. Choose motion to direct attention. Reveal a result only when narration reaches it; settle long enough to read; use a cut when continuity is clearer than an effect. Vary shot size, media treatment and compositional rhythm across scenes without random colors or movement. Use frame-derived Remotion motion only.
5. Map each decision to a real field in `storyboard.json` and a binding in `production-plan.json`: component+slot, word-anchored `action`, media/crop/layer, setting, transition, effect or cue. Current media crop moves **the media**, not all foreground graphics. `look: cinematic` gives the built-in scene push; it is not an arbitrary camera path. A new interface, typography or diagram component needs code, prop validation, frame tests and an MP4 review before the agent can promise it.
6. Review the rendered MP4 with audio, the per-scene frames in `out/scene-frames/` (open each image, not just the report), contact/cut sheets, full-resolution opening and closing frames, and decoded-frame checks. Record what changed in the **visible result**, not only in the JSON. If graphics compete with narration, remove or simplify them.

Before rendering, leave a short art-direction handoff beside the production plan: audience and visual intention; global palette/typographic roles/motion behavior; for each scene, the focal subject, one supporting element, intended viewer takeaway, component and slot, entry/reveal/hold timing, media rights/crop, and the exact `production-plan.json` bindings. Validate that plan with `scripts/productionPlan.ts`. After rendering, note one concrete observed frame or timecode for each revised scene. A design term such as “glass,” “tracked,” or “3D” must identify an existing capability or be recorded as a code task.

## Useful existing forms

| Visual need | Current executable form | Boundary |
| --- | --- | --- |
| Type-led question or reveal | `EditorialHeadline` in `hero` with `hero.emphasis` reveal and optional `EditorialFootnote` in `footer` | Keep text short; time the second line to a spoken word. |
| Source close-up | `EvidenceFocus`, `SourceCard`, `ArtifactPop` | Use real source wording and claim IDs. |
| Contrast or decision | `ComparisonStage`, `BeforeAfter`, `StatCompare` | Do not imply an unverified conclusion. |
| Process or mechanism | `TimelineReveal`, `Checklist`, `Arrow`, `ChartLine` | Keep labels legible and reveal order aligned with speech. |
| Human/environment | One consistent `Character` profile or licensed scene `media` | SVG humans are illustrative; stock is not documentary proof. |
| Interface-style scene | `Phone`, `Laptop`, `CommentCard` | Existing mockups are limited; a custom dashboard needs a new component. |
| Layered depth | Base media and up to three transparent `mediaLayers` | Assets and crop are agent-selected; no automatic 3D scene reconstruction. |

Do not silently substitute 2D art for a requested 3D molecular scene, tracked title, photoreal actor, or bespoke UI. Mark the capability gap in the production plan and either implement a deterministic Remotion component or choose an approved alternative. See [the upgrade assessment](../../../docs/graphic-design-orchestration-narration.md) for researched techniques and implementation limits.

## Realism and rejected candidates

When reviewing Pixabay shortlists, reject generic or misleading shots and record why: `pixabay.ts ... --list --reject "<id>:<reason>;<id>:<reason>"`. The log lands in `<episode>/media-review.json`. Pick the most evidential shot type the engine supports (quote, document close-up, comparison, timeline) before reaching for stock; see the shot-type notes in `docs/templates/video-media-plan.md`.
