# Episode media plan

Episode directory: `<path>`  
Approved script brief: `<path>`  
Measured timing: `<path>`

Use this plan only for shots where an asset adds meaning. Keep the Remotion theme consistent across scenes; choose each image for the current beat.

| Scene ID | Shot purpose and spoken phrase | Still or video | Specific search query | Reviewed Pixabay ID and source page | Orientation, dimensions, duration | Focal point / crop / blur / wash / grade | Decision, visual match and rights/context notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `<id>` | `<purpose>` | `<image/video>` | `<query>` | `<id and source URL>` | `<W×H; seconds for video>` | `<x,y; motion; 0–14px blur; 0–0.85 wash; neutral/warm/cool>` | `<keep/reject; how subject depicts the phrase; people/brands/claim context>` |

For each selected asset, use `npx tsx scripts/pixabay.ts --episode <dir> --scene <id> --query "<query>" --list`, inspect the source page, then repeat with `--id <id> --apply --purpose "<specific reason the pictured subject matches this spoken beat>"` (and `--video` when needed). The CLI writes provenance and rationale to `storyboard.json`. Record rejected candidates here so a later agent does not repeat a misleading choice. Review the rendered MP4 with captions before accepting the final asset. A generic office picture does not meaningfully illustrate a layoffs statistic merely because the topic involves jobs.
