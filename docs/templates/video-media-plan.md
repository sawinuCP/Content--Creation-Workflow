# Episode media plan

Episode directory: `<path>`  
Approved script brief: `<path>`  
Measured timing: `<path>`

Use this plan only for shots where an asset adds meaning. Keep the Remotion theme consistent across scenes; choose each image for the current beat.

| Scene ID | Shot purpose and spoken phrase | Still or video | Specific search query | Reviewed Pixabay ID and source page | Orientation, dimensions, duration | Focal point / crop / blur / wash / grade | Decision, visual match and rights/context notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `<id>` | `<purpose>` | `<image/video>` | `<query>` | `<id and source URL>` | `<W×H; seconds for video>` | `<x,y; motion; 0–14px blur; 0–0.85 wash; neutral/warm/cool>` | `<keep/reject; how subject depicts the phrase; people/brands/claim context>` |

For each selected asset, use `npx tsx scripts/pixabay.ts --episode <dir> --scene <id> --query "<query>" --list`, inspect the source page, then repeat with `--id <id> --apply --purpose "<specific reason the pictured subject matches this spoken beat>"` (and `--video` when needed). The CLI writes provenance and rationale to `storyboard.json`. Record rejected candidates with `--reject "<id>:<reason>;<id>:<reason>"` on the `--list` or `--apply` call; the CLI keeps them, the shortlist and the chosen asset in `<episode>/media-review.json`, so a later agent does not repeat a misleading choice. Review the rendered MP4 with captions before accepting the final asset. A generic office picture does not meaningfully illustrate a layoffs statistic merely because the topic involves jobs.

## Choosing the shot type (what is truly supported)

Prefer the most evidential shot the engine can really draw: a quoted line or number as `EditorialHeadline`, a document or source close-up as `EvidenceFocus`/`SourceCard`, a comparison as `ComparisonStage`, a sequence as `TimelineReveal`, then a reviewed licensed photo/video behind them. Maps and phone/screen captures have no component yet (see `config/episode-capabilities.json`): use only a licensed image with a written source, never an invented interface or data map. Never present a stock photo as proof of the claim; it only sets the scene.
