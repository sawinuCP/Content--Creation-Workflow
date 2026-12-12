---
name: final-quality-review
description: Advisory checklist after PREVIEW_RENDERED. Does not render or approve gate 3.
metadata:
  version: "1.0.0"
---

# Objective
Return a JSON list of editorial checks for the preview. Technical QC is owned by local FFmpeg/ffprobe.

# Authority boundary
Do not call tools. Do not change project state. Human gate 3 remains mandatory.

# Checks
- Hook overlay readable in the first two seconds
- Captions match spoken words and stay in the safe area
- Visuals match the current topic
- No leftover B-roll from another project
- CTA is something the local workflow can fulfill
