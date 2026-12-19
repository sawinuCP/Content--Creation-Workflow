# Graphic design upgrade evaluation

## Evidence and interpretation

The existing watermarked `out/final-episode-d.mp4` provides a baseline opening. At about 2 seconds, the `≈21K` number, cartoon host, and source label compete across a single band; the long label approaches the character. The new directed pilot keeps the same fixture narration for a controlled comparison, replaces only the opening visual with `EditorialHeadline` and a footer, and varies per-sentence speed/pause. This tests the renderer and audio integration; it does not establish that the new art direction is universally better or that the fixture's factual claims are publishable.

The pilot is deliberately **watermarked and not publishable**. Its data lives in ignored `out/tmp-directed-pilot/`; the route record is `skill-route.json`. Before rendering, Episode D layout, cast, caption-page, caption stability, and motion-budget checks passed. Kokoro 0.3.9 generated 10 sentences and 41.404 seconds of audio. The sentence manifest records speeds 0.90–1.08 and pauses 100–420 ms. Timing found 105 words and passed its 10-word onset sample (mean 37.5 ms, max 90 ms). Mix passed its measured loudness, true-peak and ducking checks. These are technical measures, not a listening judgement of emotional acting.

## Actual MP4 result and revision

The first generated pilot is preserved as `out/final-directed-pilot-v1.mp4`. At 2 and 5 seconds, its oversized yellow footer card competed with the headline. The revised `out/final-directed-pilot.mp4` uses a `void` setting and `EditorialFootnote`; decoded frames at the same times show an unboxed supporting line, a clearer focal order, and no office-window graphic behind the headline. The cue-driven emphasis is absent at 2 seconds and visible at 5 seconds. This is a visible improvement in the opening treatment, while the remaining six scenes are the original fixture and still use its illustrative style.

The revised MP4 is 1080×1920, 30 fps, H.264/AAC, 41.400 seconds, 11,193,649 bytes. Episode D's decoded-frame checker passed all 21 sampled frames across seven scenes, including contrast and caption checks; its motion checker passed. The cut-audit tool produced `out/cut-audit/index.html` covering six cuts. The audio file and track are present, mix measurements passed, and the final decoded AAC true peak was −2.9 dBTP. The available video inspection did not provide audible playback to the agent, so pronunciation, naturalness, and emotional fit still need a human listen. A cinematic transition briefly crops part of the fixture watermark around 5 seconds; `FIXTURE` remains visible, but the overlay should be kept farther from the frame edge in a future kit revision.

Sparse whole-video inspection confirms the other six scenes retain the older cartoon and office design, including source labels marked `TO VERIFY`; this pilot must never be treated as a sourced news video. The end card at about 41.3 seconds is already fading dark and its speech bubble crowds the question text. That is a separate old-fixture art-direction issue. The new skill can direct a stronger ending in a future approved episode, but this pilot does not demonstrate such a revision.

## Requested genre evaluation matrix

| Genre concept | Current route | Current status |
| --- | --- | --- |
| Cinematic AI explainer | Licensed media, editorial type, evidence and data graphics | Pilot covers type and narration only; full concept needs a researched script and reviewed assets. |
| Realistic human-interest story | Licensed real people/environment media with restrained overlays | Asset path exists; no concept MP4 reviewed for this upgrade. |
| Science explainer with 3D | Deterministic 3D component and sourced geometry | Renderer capability gap; no 3D MP4 claimed. |
| Historical documentary | Licensed archival media, source cards and restrained type | Asset path exists; no historical concept MP4 reviewed. |
| Humorous everyday story | Real scene media or one consistent illustrated cast, timing-led cuts | Cast path exists; no genre MP4 reviewed. |
| Business/finance explainer | Evidence, comparisons, verified charts | Existing business fixture and new pilot support the route; claims are fixture-only. |
| Premium UI/data video | Data kit plus a bespoke validated UI component | Existing Phone/Laptop are basic; premium dashboard is a capability gap. |
| Emotional motivational video | Real media, spare type and carefully auditioned voice | Speed/pause are executable; emotional voice acting is not established. |

For a production evaluation, each concept needs its own approved words and factual claim/asset review, then a 55–60 second MP4. Review the first and settled frames of every shot, caption-safe layout, motion relevance, cuts, audible narration, music masking, ending hold, technical frame integrity and final QC. Record the MP4 path, duration, hashes, render time, and revisions in that episode's review files. Do not count JSON storyboards as completed videos.
