# Professional production direction for Episode D

## Current architecture and responsibility boundary

Chat text and uploaded Markdown are read by the **coding agent**; this repository has no autonomous prose-ingestion service. The agent preserves a supplied full script in `video-script-brief.md` for creator review. For a chosen topic, `expert-short-scriptwriter` instead produces a sourced proposal; `scripts/scriptProposal.ts` converts its **approved** narration to `script.json`. The agent then assigns 3–16 beats, checks claims, directs `storyboard.json`, obtains local Kokoro narration and word/sentence timing, and renders via `scripts/episode-d.ts`. The episode loader rejects stale timing. `buildEpisodeSpec()` in `packages/composition-templates/src/kit/episode.ts` resolves beat scenes to measured sentence boundaries and word-indexed cues/actions/effects. `EpisodeSceneView` in `components.tsx` renders the resolved data. The audio/render/package path produces an H.264/AAC MP4 plus review and QC artifacts. There is no model API key requirement for this agent-assisted path.

The **agent** interprets meaning, researches claims, selects images, chooses shots and writes fields. The **renderer** executes only fields in `EpisodeStoryboard`, supported component props, timing and theme. `shotPurpose` and `subject` are human-readable metadata. A sentence such as “track around the actor” has no effect unless implemented in code. `production-plan.json` is an agent review artifact that binds intent to executable fields; it is validated by `scripts/productionPlan.ts` and by `spec-checks` when present. It does not add phantom fields to the renderer schema.

The storyboard currently defines layout, setting, transition, framing, component slots/props, one background image/video, up to three transparent image layers, sound cues, word-indexed `reveal`/`focus` actions, effects, cast/profile and global look. `script.json` holds narration and concise on-screen text. `timing.json` supplies measured words and sentences. The resolved spec fixes 1080×1920 at 30 fps. This is one scene per beat; a multi-angle montage **within** one beat requires an implemented component or a script restructuring. The channel has five executable themes (`config/themes`): `paper-office`, `evidence-navy`, `midnight-data`, `sunny-pop`, `teal-office`. The storyboard `themePreference` selects one; `--theme` overrides it. Keep one theme per episode.

## Research principles for a 55–60 second vertical short

Shot size changes what the audience can see: a wide shot orients; a medium shot shows relationship/action; a close shot makes a face, object or source legible. Use a cut when the visual question changes, and maintain a consistent subject location/screen direction when continuity matters. Evidence should be given a readable hold, not swept through a decorative transition. Adobe's [shot definitions](https://cdn.edex.adobe.com/v3/uploads/resourceFile/2015/82303c61-6102-11e2-9a53-12313b016471.d3c545e1-cac5-4d3e-9558-673086980279.pdf#page=7) describe scale by subject distance. These principles are choices, not automatic layout features.

Plan each scene as **question → visible evidence/action → comprehension time**. Open on the actual topic or tension in the first seconds; vary framing when meaning changes, and deliver the promised answer before the end. A hook is not permission to misstate a source. In a vertical frame, keep the primary subject large, limit simultaneous labels, and inspect platform overlays and this repo's caption band in the finished frame. [TikTok's creative layout guidance](https://ads.tiktok.com/business/library/Creative_Codes_One_Pager_CA.pdf#page=8) explicitly illustrates UI safe space. The current layout code computes slots and caption clearance; it does not guarantee that text inside every prop is short enough or that a chosen photo's face is visible.

Motion should explain sequence, causality, comparison or emphasis. Use anticipation sparingly, stagger related elements, and allow a settled state. Adobe's [animation choreography guidance](https://xd.adobe.com/ideas/wp-content/uploads/2021/06/Animation-in-Design-Systems.pdf#page=33) emphasizes consistent spatial logic between entrances and exits. In Remotion, `useCurrentFrame()`, [`interpolate()`](https://www.remotion.dev/docs/interpolate) and [`spring()`](https://www.remotion.dev/docs/spring) derive motion from a frame; [CSS animations and timers can flicker](https://www.remotion.dev/docs/troubleshooting/css-animations) because frames render out of order. In this repository, component internals use frame-driven motion; the agent can select existing parameters but cannot provide arbitrary keyframe arrays. Changing the motion language requires code and visual review.

Realism is an asset and editorial choice. Use actual licensed photography/video for real places, environments or objects where a drawn representation would mislead; do not imply stock actors participated in a named event. Keep source, license, contributor/asset ID and a selection rationale. Crop for the actual vertical focal subject and test early/middle/late frames; blur or wash only where the image is background. Existing `Character` profiles are original 2D SVG illustrations, with one profile/identity in a production video. Naturalistic full-body acting, facial performance or photoreal human generation are not current capabilities.

Narration is the clock. The agent can propose pauses and emphasis, but scene boundaries, captions, actions and cues must follow the generated word timing; 55–60 seconds is verified from audio and final MP4, not word count. Use a source card/claim ledger for numbers and named claims. Check audible pronunciation, voice/music/SFX balance, subtitle segmentation and the last frame in the actual MP4. A script may be clear in text and still be too fast when voiced.

## Capability map

| Production intention | Executable Episode D mechanism | Boundary and review |
| --- | --- | --- |
| Opening evidence, comparison, timeline, chart, artifact, checklist, character | `components` from the closed catalog in `episode.ts`, assigned to valid layout slots | Component props and animations differ; preview real text at phone size. |
| Shot progression and timing | 3–16 script beats, one storyboard scene per beat, `timing.json` sentence/word times | No free-duration or arbitrary subshot timeline in JSON. Change beat segmentation or implement a component. |
| Camera push | `look: "cinematic"` adds the existing scene-wide push/texture; media `startCrop`/`endCrop` animates background crop | No independent orbit, tracking path, dolly pull, or per-component camera keyframes. Crops apply only to media. |
| Depth and parallax | One media background plus up to three transparent `mediaLayers` with start/end transforms | Requires local portrait transparent assets and frame review; no automatic depth segmentation. |
| Human performance | One recurring `characterProfile`, `Character` poses/props, cast identity | Stylized SVG, not photoreal or mocap. Do not claim facial acting outside implemented pose set. |
| Script-timed emphasis | `actions: reveal|focus` with global `wordIndex` targeting a supported slot/part; `effects` and `soundCues` | No arbitrary animation DSL, bezier path, physics or movement tracking from storyboard prose. |
| Transitions | `cut`, `slide`, `iris`, `zoom`, `silhouette` | These are the repo's implemented transitions. Remotion's broader [`TransitionSeries`](https://www.remotion.dev/docs/transitions/transitionseries) catalog is **not** automatically exposed here. Overlapping transitions change total duration if introduced in code. |
| Real media | Local licensed `media/...` still/video with focal point, trim, wash, blur, grade, crop; Pixabay fetch is agent-run | Video interval must cover measured scene; image relevance and truthful context require human review. |
| Captions and audio | Measured word timing, white captions with yellow active word; Kokoro WAV, authored cues/music mix | No agent-controlled arbitrary caption keyframes, prosody model, or audio duck automation via storyboard fields. Listen to MP4. |
| Aspect and safe zones | Fixed portrait 1080×1920 / 30 fps and layout slot/caption calculations | Not a generic responsive engine for alternate ratios. Check actual platform UI overlay and text collisions. |

Remotion can render SVG, video, frame-driven graphics, custom React components and richer transitions, but these need a tested Episode D field/component before the agent can request them. GSAP, Lottie, Rive, Three.js and 3D renderers are **not required** for the current workflow. Consider them only for a specific approved shot that cannot be produced with existing Remotion React/SVG/asset layers, after weighing deterministic rendering, licensing, performance and maintenance.

## Production plan contract

Create `production-plan.json` in the episode directory after script review. It is an editorial companion, not an input to Remotion. Use this compact shape; see `scripts/productionPlan.ts` for the exact binding types:

```json
{
  "schemaVersion": "1.0",
  "episodeId": "my-episode",
  "audience": "people learning how a claim was checked",
  "storyArc": "question, source, interpretation, takeaway",
  "scenes": [
    {
      "sceneId": "s1", "beatId": "hook", "purpose": "surface the question",
      "emotion": "curiosity", "viewerSees": "the key line of a source document",
      "shotSize": "detail",
      "bindings": [
        { "kind": "component", "target": "EvidenceFocus" },
        { "kind": "action", "target": "hero.highlight" }
      ]
    }
  ]
}
```

Give every storyboard scene one plan shot. Bindings name the exact component type or slot, action target, transition, setting, cue, effect, or the presence of media/mediaCrop/mediaLayer/character/cinematicLook. The validator rejects nonexistent fields and unknown mechanisms. It cannot decide whether a shot is truthful, attractive or emotionally effective. Do that in the brief, source review and MP4 review.

## Validation and evaluation

Run the plan checker, Episode D schema/spec checks, render, decoded cut audit and full audio/video review in the order in the [full-script guide](full-script-to-mp4-agent-guide.md). Compare against a previous episode **only when script, claims and media allow a fair comparison**. A newly written skill alone cannot improve an old MP4: the agent must use it to revise an approved storyboard, then render again. Seven genre tests should assess whether the plan selects different evidence and shot grammar; seven `production-plan.json` files or passing validators are not proof of seven improved videos. Record MP4 path, duration, visual/audio findings and changes in a report before making quality claims.

## Implementation status and next component prompts

Implemented here: production skill, architecture/capability map, plan validator and its integration into `spec-checks`, `episode-d`, and packaging. Real episodes must supply a valid plan; old watermarked fixtures can omit it. Existing component, Pixabay, narration, caption and QC paths are reused. No renderer schema extension is justified by the planning layer alone.

When a future approved shot needs a new mechanism, give the coding agent: the scene's viewer question and reference frame; affected `episode.ts` fields/validator, `components.tsx`, layout and media code; exact frame-based behavior; source/rights and performance limits; scene fixtures; first/middle/last frame checks; MP4/audio comparison; and acceptance criteria. Candidate work to evaluate separately: per-scene camera paths for graphics, truly articulated human performance, adaptive caption layouts, automatic collision tests, and better audio control. Keep unsupported fields out of production storyboards until implemented.
