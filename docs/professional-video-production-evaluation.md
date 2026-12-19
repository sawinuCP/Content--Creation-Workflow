# Production intelligence evaluation

## What was verified

The new skill is routed from `AGENTS.md` and the full-script guide after narration approval. `production-plan.json` binds shot intent to renderer fields; `scripts/productionPlan.ts` rejects missing scenes, beat mismatches, unsupported binding kinds, nonexistent components/actions/crops and plans that name only a setting/transition without a pictured subject. `spec-checks` and `episode-d` validate a present plan before rendering. Typecheck, lint and the full test suite pass. This proves a planning contract and preserves existing fixtures; it does **not** prove a visible quality improvement.

Available older local review copies checked with `ffprobe`:

| Video | Measured duration | Format | Relevance |
| --- | ---: | --- | --- |
| `out/advanced-pilot/pilot-caption-audio.mp4` | 38.954 s | H.264/AAC, 1080×1920 | Earlier motion/caption pilot, before this skill |
| `out/final-episode-d-evidence-navy.mp4` | 38.966 s | H.264/AAC, 1080×1920 | Evidence theme fixture, before this skill |
| `out/final-episode-f-howto-pixabay-e2e.mp4` | 48.662 s | H.264/AAC, 1080×1920 | Stock-media path, before this skill |
| `out/final-episode-g-story-fixture.mp4` | 45.660 s | H.264/AAC, 1080×1920 | Story fixture, before this skill |

I also rendered the current `episode-d` fixture with the current code to `out/final-episode-d.mp4`. It is 40.167 s, H.264/AAC, 1080×1920. The decoded-frame checker passed all 21 sampled scene frames, caption contrast, motion budget and audio timing. This is a **fresh renderer baseline**, not an after-video directed by the new skill. It remains short of 55–60 seconds. A before/after quality score would therefore be invented. Existing fixtures are watermarked and include unverified claims; do not publish them.

Visual inspection of `out/advanced-pilot/contact.png` and `out/contact-sheet-evidence-navy.png` shows some small chart/source text, large unused vertical areas, repeated infographic framing, and older yellow caption boxes in those historical renders. Their frame sheets predate later subtitle and character code changes. In the new `out/contact-sheet.png`, captions are white with a spoken yellow word and shadow, and the recurring human has one current profile. Chart/source labels are still small in the full-frame contact view, the lower portrait area is mostly unused apart from captions, and seven scenes repeat a character-plus-graphic composition. These are specific direction targets for a later approved script, not a quality gain caused by the skill.

## Seven genre exercises for the next directed renders

These are **evaluation briefs**, not approved scripts or completed MP4s. Write distinct 55–60-second scripts, review words and facts, direct an Episode D storyboard and plan, render, then record frame/audio findings. Reuse the same channel identity while changing the evidence and shot grammar.

| Genre | Narrative test | Expected visual choice | Risk to inspect in MP4 |
| --- | --- | --- | --- |
| Motivation | A person faces a concrete choice and changes one action | Human/environment medium shot, close detail, restrained payoff | Generic stock hero, exaggerated promises, pose repetition |
| Technology/AI | One real capability or limitation explained with an example | Artifact/diagram/`BeforeAfter`, source when factual | Abstract AI imagery replacing the mechanism |
| History | A dated question resolved by sourced material | Map/timeline/archival artifact with context labels | Modern stock presented as historical footage |
| Science education | Show a mechanism and its limit | `TimelineReveal`, chart or labeled diagram | Dense labels, unverified simplification |
| Business/finance | Show who a number includes and what it means | Source card + chart/comparison tied to ledger claims | Misleading scale, hard-to-read figures, advice overclaim |
| Human interest | Follow one specific experience with dignity | Consistent character or licensed illustrative media | Stock actor implied to be the real named person |
| Curiosity short | Start with a concrete puzzle and resolve it | Detail hook → evidence reveal → clear answer | Hook that outruns the actual answer |

For each exercise, save: approved narration and sources, `script.json`, `storyboard.json`, `production-plan.json`, measured `timing.json`, asset ledger, rendered MP4, contact/cut sheets, QC output, and a short review of first frame, caption/subject overlap, relevance, claim accuracy, speech sync and final duration. Compare to a baseline only if the earlier render used the same narration and claims. Until these seven videos are directed and rendered, mark this quality evaluation **open**.
