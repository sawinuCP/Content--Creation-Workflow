# Further enhancements for this repository's generated MP4s

Research and visual review: 2026-12-18. This is an implementation plan, not an implementation. Companion catalog: [Remotion capabilities](remotion-capabilities-for-shorts.md). Keep mock inputs until an AI key is available; US jobs, pay, layoffs and AI remain priorities while the general-topic path remains supported.

## Videos inspected and what they show

I inspected the MP4 timelines for `episode-f-howto`, `mock-comparing-salary-ranges`, and `mock-writing-a-clearer-resume`, plus contact sheets for the older `evidence-navy` fixture and representative pay/layoff/job-loss benchmark entries. I also checked the mock storyboard generator and benchmark report to establish which shots are repeated. The sampled MP4s are 1080x1920 at 30 fps with audio tracks. Audio was **not auditioned** in this review; the existing loudness/peak reports are technical evidence only. The benchmark report at review time had 15 passing entries; it is still a technical benchmark, and its `visualReview` fields remain pending.

Representative files: [how-to fixture](../out/final-episode-f-howto-fixture.mp4), [salary mock](../out/final-mock-comparing-salary-ranges-a6b159df.mp4), [resume mock](../out/final-mock-writing-a-clearer-resume-ebff3176.mp4); the benchmark report can be regenerated with `npx tsx scripts/benchmark-mock.ts --plan`.

### Strong points to preserve

- Captions are visible and generally readable; word emphasis tracks the narration. The current checker catches clipping, contrast, safe-area and excessive stillness failures.
- Scene changes, entrances, camera push, count-ups, checklist reveals and some character gestures already exist.
- The output has a coherent visual identity and human approval gates. The new optional media field can place a licensed local still/video behind the graphics.

### Repeated weaknesses visible in the renders

| Observation | Evidence in MP4/contact sheets | Likely cause |
| --- | --- | --- |
| Different ideas often look like the same video | Salary, severance and job-loss mocks share the red title slab, question card, context checklist, two callouts, document and CTA in the same order | `scripts/mockIdea.ts` supplies a single six-scene storyboard pattern; family mostly changes nouns |
| The content looks illustrated rather than cinematic/realistic | How-to fixture uses flat SVG person and paper environments; newer mocks have no real footage | No selected source imagery in those storyboards; Remotion cannot fabricate photorealistic performances |
| Accidental empty space and small focal subjects | Salary comparison around 18–23 s leaves a large blank right side; CTA and several checklist shots occupy only part of the 9:16 frame | Fixed slots and cards do not respond to actual text length or subject position |
| Thin narrative specificity | Mock “Compare paths” and “What can I verify?” lines recur across topics | Mock planner intentionally avoids researched claims and uses generic safe language |
| Momentary low-information cut points | Salary MP4 sample near 18.2 s shows mostly the grid background while a callout enters; a sampled cut near 31.8 s shows a narrow dark transition shape | Transition/entrance timing can expose a near-empty frame; current checks sample few frames per scene |
| One-shot motion finishes early | Cards/checklist settle in the first second, then remain unchanged until the next cut; a mid-scene question focus beat was added after a 3.17 s still interval | Components mostly animate entrance rather than progression across the spoken beat |

## Prioritized changes

| Priority | Enhancement | Current base and proposed change | Acceptance evidence |
| --- | --- | --- | --- |
| P0 | **Shot planner with visual grammar** | Extend storyboard schema with shot purpose, visual type, subject, source, framing and beat action. Provide several deterministic mock plans by narrative structure (human story, comparison, process, evidence, myth, location, Q&A), not only topic family. Keep human editable JSON and fact gate. | Five unrelated ideas do not reuse the same six layouts or same closing question; review can explain why each shot is there. |
| P0 | **Real-media shot controls** | Extend the existing local `media` adapter with source in/out, crop/focal point, pan/zoom path, foreground overlays and source duration policy. Keep provenance, rights and hash tracking. Use footage only where the storyboard selects it. | A creator-supplied, licensed 30–40 s episode mixes at least three distinct media shots and graphics without crop, face or caption collisions. |
| P0 | **9:16 composition audit** | Add responsive text sizing, subject bounding boxes and visual occupancy checks. Vary hero/duo/document layouts by text length and source focal point. Review full-frame contact sheets, not isolated component bounds. | No important subject or text is tiny, clipped, covered by captions, or left in accidental empty space across a varied sample. |
| P0 | **Temporal cut and transition audit** | Add dense samples around every cut and at early/middle/late points of every scene; flag blank/near-empty transition frames and unintended dark bars. Keep existing pixel-motion detector. | The salary-style 18 s and 32 s cuts no longer show low-information or stray transition frames. |
| P1 | **Narration-led intra-scene actions** | Components receive beat duration and approved word/phrase timestamps. Schedule a meaningful reveal, zoom, chart change or evidence highlight at the relevant phrase, with a rest period. | Every long scene has a visible content change tied to an exact spoken cue, without random motion used to satisfy the motion gate. |
| P1 | **Real comparisons and data graphics** | Add native Remotion templates for two-column comparison, ranges, timelines, source excerpts, before/after and process steps. Feed verified values from the claim ledger. Animate only the key difference. | Pay/job episodes explain one concrete comparison visually and show its source; no invented number enters an MP4. |
| P1 | **Caption system variants** | Keep the current synchronized captions; introduce a small set of tested styles (quiet, emphasized, quote, data) selected by beat. Use `@remotion/layout-utils` for headline/card fit. | Captions remain one page at a time, meet contrast and safe-area checks, and emphasize only the words that matter. [Caption pagination](https://www.remotion.dev/docs/captions/create-tiktok-style-captions), [layout](https://www.remotion.dev/docs/layout-utils/). |
| P1 | **Visual continuity rules** | Reuse setting, color, key object and human subject across adjacent shots where the narrative is continuous; vary shot scale. Use a shot ledger and source asset IDs. | A human-story episode has a recognizable subject/context across cuts, with no unexplained location or costume changes. |
| P1 | **Human preview tools** | Expose the generated episode in Remotion Studio or a Player view with shot list, claim/source, scene timing and approval fields. Generate a contact sheet and review checklist before final render. | A reviewer can approve/reject a shot and resume without editing generated code. [Studio](https://www.remotion.dev/docs/studio), [Player](https://www.remotion.dev/docs/player). |
| P2 | **Selective high-end effects** | Use `TransitionSeries` overlays, restrained motion blur, masking, SVG paths and perhaps a purpose-built 3D/device scene. Benchmark cost before adding to the default Docker image. | Side-by-side review shows better comprehension or continuity, with measured render-time increase. [Transitions](https://www.remotion.dev/docs/transitioning), [motion blur](https://www.remotion.dev/docs/motion-blur/), [Three](https://www.remotion.dev/docs/three). |
| P2 | **Evidence-driven maps and environmental shots** | Add map/routes only when geography matters; add ambient footage or a location establishing shot only with an approved asset and clear source. | Map/footage contributes a specific fact or scene context, not filler. [Maps](https://www.remotion.dev/docs/maps). |

## Recommended next review loop

1. Select four deliberately different ideas: a US pay comparison, a layoff human story, a workplace-AI demonstration, and an unrelated general topic.
2. Author one distinct shot plan for each. Supply original or licensed imagery for the realistic shots; retain mock script/claim inputs and `doNotPublish` until factual review.
3. Produce contact sheets and full MP4s, watch them with audio, and score **hook clarity, scene relevance, subject scale, pacing, caption legibility, transition cleanliness, visual continuity, factual evidence, and ending**. Record timestamps for failures.
4. Fix the shared cause in the planner, layout or component, then rerender the affected samples. Keep the 30-topic batch as a technical regression set; do not count its QC pass as proof of engagement or publication readiness.

The highest return is likely from **more specific scripts and shot selection**, followed by responsive composition and phrase-timed motion. Adding every Remotion effect to every video would increase render cost and visual noise without solving what the reviewed MP4s currently lack.
