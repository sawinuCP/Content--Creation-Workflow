# Video projects

Use `videos/<topic-slug>/` for each new selected topic. Keep the reviewed script brief or sourced proposal, `script.json`, `claims.json`, `storyboard.json`, `production-plan.json`, media/rights notes, revisions, review files, final MP4, and `thumbnail.png` in that one folder. Use a stable, safe slug as the episode ID. The renderer creates `final-<episode-id>.mp4` and extracts a 1080×1920 thumbnail from its opening here; `out/` is temporary build data. Review the image and choose a stronger frame with `npx tsx scripts/thumbnail.ts --video videos/<episode-id>/final-<episode-id>.mp4 --at <seconds>`. The approved package uses that thumbnail as `cover.png` only while its recorded video hash matches.

Existing projects in `episodes/` remain valid so their approved files and hashes are preserved. New agent-led projects use this folder.
