---
name: youtube-publishing-handoff
description: Research and prepare a copy-ready YouTube Shorts publishing handoff after a final review MP4, with accurate titles, description, hashtags, sources, and upload decisions.
---

# YouTube publishing handoff

Use this skill whenever the agent delivers a final or revised local MP4 to the creator. The handoff is editorial material for review, not an upload or a promise of reach. Save the result beside the episode as `publishing-handoff.md` using [the template](../../../docs/templates/youtube-publishing-handoff.md), and include its key copy-ready items with the final MP4 link.

## Research before writing metadata

1. Read the final narration, claim ledger, approved brief, rendered MP4 QC, and any asset credits. Confirm the video title, description, and suggested thumbnail accurately describe what the viewer actually sees and hears.
2. Browse current, dated primary sources and reliable reporting for the episode topic. Record publication and event dates, the live source URL, and any status that could have changed since render. If a source cannot be rechecked, mark the limit and avoid a fresh claim. Treat discussion posts as audience-language evidence, never factual proof.
3. Check current YouTube Help for Shorts upload details and metadata policy. YouTube says the title, thumbnail, and description matter more for discovery than Studio tags; tags have a minimal role except for misspellings. It permits relevant hashtags in titles/descriptions, warns against misleading or excessive hashtags, and may show up to three description hashtags by the title. A Shorts title is currently limited to 100 characters in the app. Verify these rules again for each handoff: [tags](https://support.google.com/youtube/answer/146402), [hashtags](https://support.google.com/youtube/answer/6390658), [Shorts upload](https://support.google.com/youtube/answer/12779649), [discovery guidance](https://support.google.com/youtube/answer/141805).
4. Identify one primary viewer and their likely question in ordinary language. Compare a few natural search phrasings from current coverage or discussions; do not invent search volume, ranking scores, or guaranteed “viral” tags.

## Deliver a publishable set

- **Recommended title** plus two genuinely different alternatives. Keep each under the verified title limit, put the subject or viewer question early, and avoid implying that a hypothetical or union concern is a current fact. Explain in one sentence why the recommendation fits the hook and audience.
- **Description** ready to paste: two concise opening lines that state the question and the verified status, a natural viewer question, source links for factual claims, and any required media credit. Keep the first line informative; no keyword stuffing.
- **Hashtags**: a small set of directly relevant terms, normally three to five. Explain the audience/search intent of each. Do not fill the title with hashtags or use unrelated trends. Ordinary Studio tags are optional and should be suggested only for a known spelling variant or clear discovery need.
- **Pinned comment** that invites a specific, civil answer to the video's final question without asserting an unverified claim.
- **Thumbnail/cover frame** recommendation from the actual MP4 with a timecode. Inspect `thumbnail.png` beside the MP4; if the opening pick is weak, run `npx tsx scripts/thumbnail.ts --video <mp4> --at <seconds>` and inspect the replacement. The package reuses a thumbnail only when its video hash matches. YouTube Studio on desktop supports a custom 9:16 Shorts thumbnail for a verified account; the mobile Shorts flow can select a video frame. Check current Help before the handoff. Do not invent an image that is not in the rendered video.
- **Publish checks**: select the correct audience setting, review the final MP4 and captions in YouTube's preview, verify factual status immediately before upload for time-sensitive stories, and confirm credits/links and rights. Keep these concise and episode-specific.

## Accuracy and review gate

Run a final comparison of every title, description sentence, hashtag, cover suggestion, and comment against the script and claim ledger. Remove sensational wording that overstates a dispute or misidentifies a person. Include dated research links in the handoff. Mark the handoff **draft for creator review** until the creator accepts it. Do not upload, schedule, publish, or contact anyone without explicit creator authorization.
