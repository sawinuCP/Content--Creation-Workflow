# Expert short-form scriptwriter: implementation and boundaries

Updated: 2026-12-18.

## Existing routes

- The repo-level [full-script guide](full-script-to-mp4-agent-guide.md) takes a creator-approved narration brief into Episode D `script.json`, `claims.json`, `storyboard.json`, timed local narration, and Remotion MP4. `EpisodeScript` has 3–16 beats; the final scene plan uses a separate storyboard schema.
- The structured v3 path uses `skills/grounded-scriptwriter` and `skills/script-architect` after its claim gates. Its `ScriptVersion`/`ScriptVersionV2` JSON is not the Episode D input.
- [Trending-topic-discovery](../.agents/skills/trending-topic-discovery/SKILL.md) finds ideas and signals. It does not do the full scriptwriter's research, narration, or scene-purpose work.

## Research applied to the design

- [YouTube's Shorts creator discussion](https://blog.youtube/creator-and-artist-stories/youtube-shorts-deep-dive/) emphasizes an immediate hook and a compact story with a satisfying payoff. We treat this as an editorial technique, not a guaranteed retention formula.
- [Reuters' journalistic standards](https://reutersagency.com/about/standards-values/) put verification, honest attribution, balance, and corrections ahead of speed. Factual narration therefore needs source notes outside the spoken copy; anecdotes and interpretations remain labeled.
- [CDC's clear communication guidance](https://www.cdc.gov/health-literacy/php/develop-materials/plain-language.html) favors an audience-specific main message, familiar language, one idea per sentence, and meaningful visuals. The script review checks whether a listener can understand the point on first hearing.
- [CDC's video playbook](https://www.cdc.gov/nceh/clearwriting/docs/health-comm-playbook-508.pdf) recommends reading scripts aloud and using the storyboard to reason about pacing, shots, graphics, and sound. Our scene suggestions are a director handoff, not renderer fields.

## Implementation plan and acceptance

| Step | Work | Acceptance |
| --- | --- | --- |
| 1 | Add a repo-discoverable agent scriptwriter skill with intent-specific research, style selection, humour boundaries, hook/payoff review, and the existing approval route. | The skill validates and `AGENTS.md` routes topic-to-script requests to it. |
| 2 | Add a structured proposal and human-readable review format. Keep source URLs and claim types beside narration, and a scene-purpose map beside the draft. | A proposal can be read by the creator without reading renderer JSON. Unsupported factual claims fail validation. |
| 3 | Add a deterministic proposal checker and approved Episode D script adapter. | Tests cover duration estimates, sources, scene coverage, approval, and 3–16-beat conversion. |
| 4 | Exercise request types covering news, science, behavior, comedy, history, finance, motivation, jobs, disputed claims, and an underspecified idea. | Ten [evaluation prompts and complete test drafts](expert-scriptwriter-evaluation.md) pass proposal/source-link/timing checks and Episode D sentence mapping. Three are standalone review proposals; eight are compact test drafts. Live audio, creator approval, and editorial quality remain separate checks. |

The coding agent performs research and writing using its web access. No model key or new service is required. The checker proves structural readiness and catches missing claim links; it cannot judge truth, humour, originality, actual audience retention, or spoken duration. Kokoro timing, creator review, claims approval, and video QC remain separate gates.
