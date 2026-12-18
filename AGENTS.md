# Agent entry point

When a user supplies a complete narration script and asks for a video, follow [the full-script-to-MP4 guide](docs/full-script-to-mp4-agent-guide.md). First create a reviewable script brief from [the template](docs/templates/video-script-brief.md). Preserve the user's exact narration and wait for their requested review before building the episode. After approval, use the existing Episode D/Remotion route, its human gates, and its final QC. Do not assume that the v3 storyboard skill's JSON is directly accepted by Episode D.

`AGENT_BRIEF.md` describes an earlier narrow, offline-only assignment. For a full-script request, use the current user instructions and this guide where that older brief conflicts (for example its topic scope or blanket prohibition on asset-provider keys). Keep credentials out of tracked files.

For other tasks, inspect the relevant repository code and instructions for that task. Preserve existing user changes.
