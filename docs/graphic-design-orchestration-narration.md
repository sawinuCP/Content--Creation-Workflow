# Graphic design, skill routing, and narration delivery upgrade

## Architecture

This repo has two skill surfaces. `.agents/skills/` guides the coding-agent path, which works without a model API key. The older `skills/` catalog is loaded by the local API's stage runtime, whose live generation still needs a model key. Episode D accepts `script.json`, `storyboard.json`, `production-plan.json`, measured narration timing, and local assets. It does not execute arbitrary art-direction prose or the older v3 storyboard JSON.

The upgrade uses a lightweight metadata router (`scripts/agentSkillRouter.ts`) and one graphic-design skill. It enhances the existing scriptwriter instead of cloning it. Production owns shot purpose and continuity; graphic design owns hierarchy, typography, motion and mixed-media treatment. The agent translates both into validated Episode D fields.

The router discovers every installed agent and legacy skill, merges core metadata from `config/agent-skill-registry.json`, classifies common requests conservatively, selects a small ready set, checks dependencies and conflicts, and orders the result. Unknown requests remain unclassified for agent judgement. `loadSelectedSkillInstructions` reads only chosen bodies at a stage boundary. `npx tsx scripts/agentSkillRouter.ts --request "Create an MP4 from this script" --out out/skill-route.json` records selection and reasons. It does not execute skills or override the user's instructions. Episode production records should hold tool calls, gate outcomes, and revisions.

## Visual research and current implementation

Hierarchy depends on scale, contrast, alignment, grouping, and negative space. Motion should clarify sequence and direct attention. Establish a small episode design system, then vary scene composition for the subject. [Adobe's visual hierarchy material](https://cdn.edex.adobe.com/v3/uploads/resourceFile/2019/786aa372-c8bc-4811-b064-b830c2095841.845699ae-5efd-4587-baaf-f3d764863c57.pdf#page=23) and [animation guidance](https://xd.adobe.com/ideas/wp-content/uploads/2021/06/Animation-in-Design-Systems.pdf#page=16) provide the design basis.

Episode D already supports frame-driven components, word-anchored shot actions, media/crop, transparent layers, and generic layouts that need no cartoon character. The new `EditorialHeadline` is a type-led hero with an independently timed emphasis reveal. Use short copy and inspect the phone-size frame. `config/episode-capabilities.json` distinguishes working features, features needing assets, code gaps, external-provider needs, and unavailable reconstruction. Validate shot proposals against that file and `episode.ts`.

[Remotion frame rendering guidance](https://www.remotion.dev/docs/flickering) cautions against nondeterministic animation; its [spring API](https://www.remotion.dev/docs/spring) supports deterministic settling motion. [Lottie](https://www.remotion.dev/docs/lottie/lottie) and [Rive](https://www.remotion.dev/docs/rive/remotionrivecanvas) have Remotion integrations, but need assets and render checks. Neither was added without a concrete shot need. Three.js, tracking, and bespoke dashboards similarly require a renderer binding, performance check, and reviewed MP4. Local licensed media is the current route to photoreal subjects.

## Narration execution boundary

The installed [Kokoro ONNX integration](https://github.com/thewh1teagle/kokoro-onnx) accepts voice and speed. Since this project synthesizes sentence by sentence, it can execute per-sentence speed and inter-sentence silence. `script.narrationDirection` holds a voice and one item per sentence. Speed is 0.7–1.2; requested pauses are 0–1200 ms, with a 360 ms default and a 320 ms minimum between actual clips. The final sentence has a 1.6-second tail for a less abrupt ending. `tone` is a human review note. Kokoro does not execute those labels as pitch, stress, breath or emotional acting. Pronunciation overrides remain text substitutions. Manifest, timing, and cache fingerprints include delivery data, so changed direction requires regeneration. Word timing remains a heuristic refinement of sentence audio, not forced alignment.

The scriptwriter proposes truthful hook alternatives, a topic-specific ending, and delivery directions. After word approval, listen for pronunciation and pacing; technical checks catch timing and clipping but cannot judge naturalness or emotional fit.

## Operating sequence and evaluation status

1. Classify the request, then inspect only the selected skill instructions at the relevant stage. A complete supplied script still follows its brief and approval gate.
2. After approval, direct each shot, check the capability registry and actual renderer fields, and record executable delivery in `script.json`.
3. Synthesize, listen, measure, render, inspect the MP4 with audio, and run frame/cut/audio QC. A JSON plan alone is not visual evidence.

Unit tests cover routing, selective loading, narration direction and timing, props, and frame-dependent headline reveal. A real directed Kokoro/render pilot is needed before claiming a production-quality improvement. The requested eight genres need eight separately directed factual scripts/assets and reviewed MP4s. Science 3D and tracked-title scenes require new renderer capabilities. Until outputs exist, these remain an evaluation program rather than completed video evidence.
