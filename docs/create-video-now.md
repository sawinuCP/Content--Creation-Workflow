# Create a video with the coding agent

The repository can render a local vertical MP4 today. The **coding agent** interprets your words, researches facts when needed, directs the Episode D storyboard, and operates Remotion. The CLI alone does not turn arbitrary chat text into a script; the live model-key route remains unconnected. The mock `--dry` route is for unpublished fixture tests.

## What you send

Choose one starting point:

1. **Complete script:** “Create a 55–60-second YouTube Short from the narration below. Preserve these exact words. Keep the usual channel palette, but choose the best shots and optional Pixabay images. Show me the script brief before rendering. Script: …” You may attach a Markdown file instead of pasting it.
2. **Topic needing a script:** “Research and write a 55–60-second Short about [specific question]. Audience: [who]. Focus on [angle]. Use current sources and show me the sourced script proposal for approval before making the video.”
3. **Ideas first:** “Find recent, verifiable topics about [AI/jobs/pay/another area] that viewers are discussing. Give me a dated shortlist with links; I will choose one before you write a script.”
4. **Revision:** “In the video at [file or timecode], change [specific thing]. Keep the narration and facts. Show me the affected shot and the revised MP4.”

If you have strong preferences, add: audience, tone, language/pronunciation, non-negotiable facts and source URLs, whether to use the illustrated character or real licensed media, media exclusions, and any visual reference. You do **not** need to specify frames, animation code, character poses or asset IDs. A Pixabay key is optional; without it the agent can use supplied assets and Remotion graphics.

## What happens after you send it

1. The agent records your exact supplied narration in a [reviewable brief](templates/video-script-brief.md), or writes a [sourced proposal](templates/researched-script-proposal.md) if you supplied only a topic. You approve the words and any marked edits.
2. The agent verifies factual claims and asks for your claim decision when the script makes factual assertions. It creates `videos/<id>/script.json`, `claims.json`, `storyboard.json`, and `production-plan.json` beside the brief. The [production skill](../.agents/skills/professional-video-production/SKILL.md) maps each shot to working Remotion fields.
3. The agent generates local Kokoro speech with a short gap between sentence clips, measures timing, selects and reviews optional assets, validates the plan and storyboard, then renders an MP4 with audio and a reviewable portrait thumbnail beside it. If the measured duration misses 55–60 seconds, it reports the needed script or pacing change rather than silently cutting your narration.
4. You watch the MP4 and request changes by scene or timecode. The agent edits and rerenders until approved. The final local package needs a current claim approval and preview approval. The repository does not upload to YouTube or other platforms.

**Technical prerequisites on this machine:** Node 22.16+, Python/Kokoro model files, FFmpeg/ffprobe and Docker Desktop for the Episode D Remotion render. The coding agent checks these before a production run. With an already approved and timed episode, it uses `npx tsx scripts/episode-d.ts --episode <dir> --theme paper-office` for rendering and `npx tsx scripts/make.ts --episode <dir> --theme paper-office --skip-render` for the approved local package. Run `npx tsx scripts/make.ts --dry --idea "example topic" --plan-only` only to inspect the mock scaffold.
