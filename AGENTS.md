# Agent entry point

For task-specific skill selection, use `npx tsx scripts/agentSkillRouter.ts --request "<user request>"` as a metadata aid. Inspect only selected skill instructions when their stage begins; follow the user's explicit request and the relevant guide when the classifier is uncertain. See [the upgrade assessment](docs/graphic-design-orchestration-narration.md) and validate proposed effects against [Episode D capabilities](config/episode-capabilities.json).

Store dated news research under `latest news/YYYY-MM-DD/<topic-slug>/`. For a new selected video, create `videos/<episode-id>/` and keep its approved script, evidence, storyboard, production plan, revisions, media, and final MP4 together. Existing `episodes/` projects remain valid. Avoid generic footer copy; show a footer only when it carries a source, necessary context, or a meaningful action. Fixture status stays in metadata and the package, without visible fixture text in the video.

When a user supplies a complete narration script and asks for a video, follow [the full-script-to-MP4 guide](docs/full-script-to-mp4-agent-guide.md). First create a reviewable script brief from [the template](docs/templates/video-script-brief.md). Preserve the user's exact narration and wait for their requested review before building the episode. After approval, use the existing Episode D/Remotion route, its human gates, and its final QC. Do not assume that the v3 storyboard skill's JSON is directly accepted by Episode D.

After script approval, invoke [professional-video-production](.agents/skills/professional-video-production/SKILL.md) and [professional-video-graphic-design](.agents/skills/professional-video-graphic-design/SKILL.md) to direct the Episode D storyboard and its `production-plan.json`. Validate the plan against actual renderer fields before rendering. Both skills apply to shot-direction revisions after reviewing an MP4.

`AGENT_BRIEF.md` describes an earlier narrow, offline-only assignment. For a full-script request, use the current user instructions and this guide where that older brief conflicts (for example its topic scope or blanket prohibition on asset-provider keys). Keep credentials out of tracked files.

For other tasks, inspect the relevant repository code and instructions for that task. Preserve existing user changes.

When the creator asks to change a rendered video, follow the revision procedure in the full-script guide and record the scene/timecode mapping in [the revision log template](docs/templates/video-revision-log.md). Inspect the current MP4 and its source files before editing; rerender and recheck the final video after the change.

When delivering a final or revised MP4, invoke [youtube-publishing-handoff](.agents/skills/youtube-publishing-handoff/SKILL.md). Research the specific topic and current YouTube guidance, and give the creator accurate title options, a description, relevant hashtags, a pinned comment, a cover-frame suggestion, and episode-specific upload checks with the video.

When the creator asks to **discover ideas** from current/trending topics, public discussions, or relatable situations, invoke [the reusable trending-topic-discovery skill](.agents/skills/trending-topic-discovery/SKILL.md). It routes broad and focused idea requests, uses live research and dated sources, and hands selected ideas to scriptwriting. `scripts/topicRadar.ts` remains an optional starting feed collector, not verification. Present a reviewable [idea brief](docs/templates/topic-ideas-brief.md) before video production.

When the creator asks you to turn a **chosen** topic, recent event, question, situation, or rough draft into a new roughly one-minute script, invoke [the expert short-scriptwriter skill](.agents/skills/expert-short-scriptwriter/SKILL.md). It researches the chosen angle, produces a sourced narration proposal and scene-purpose suggestions, and waits for creator review before handing approved words to Episode D. A request for ideas alone stays in topic discovery; a complete supplied script follows the full-script guide unless the creator asks for a rewrite.

## Context discipline (what to load, and what not to)

Load skills by stage, not all at once. Metadata comes from `npx tsx scripts/agentSkillRouter.ts --request "<request>"`; read a skill's `SKILL.md` only when its stage begins.

- Ideas: `trending-topic-discovery`. Script: `expert-short-scriptwriter`. Video: `professional-video-production`, then `professional-video-graphic-design`. Handoff: `youtube-publishing-handoff`.
- The `remotion-*` skills in `.agents/skills` are vendored upstream text (`skills-lock.json`) for standalone Remotion projects. **This repository's video pipeline is Episode D** (`scripts/episode-d.ts`, `packages/composition-templates`). Never create a new Remotion project or composition for a video request, and never follow the "make a new video" instruction in `remotion-best-practices` here.
- Load a Remotion skill only when editing composition code or debugging a render: `remotion-markup` (animation and layout rules), `remotion-captions`, `remotion-multimedia`, `remotion-render`, `remotion-docs`. Do not load `remotion-create`, `remotion-saas`, `remotion-studio`, `remotion-upgrade`, `remotion-license`, `remotion-maps`, `remotion-elements` or `remotion-interactivity` for a video request; they do not apply to Episode D.
- The `skills/` folder holds v3 editorial skills (claim-scout, narration-director, storyboard-director and so on). Use them selectively as guidance (see the full-script guide, section 5); their JSON output formats are not the Episode D schema.
- Never load a skill just in case. Prefer reading the one guide for the current stage ([full-script guide](docs/full-script-to-mp4-agent-guide.md)).
