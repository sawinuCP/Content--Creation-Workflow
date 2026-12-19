---
name: professional-video-production
description: Direct an approved full script or approved script proposal into an executable Episode D storyboard and production plan for a vertical Remotion MP4. Use after script review, and when revising shot direction after a video review.
---

# Professional video production

Use this skill **after the creator has reviewed the narration brief/proposal**. The agent supplies the judgment; this skill supplies a shot selection method and a truthful mapping to the renderer. Follow the [full-script guide](../../../docs/full-script-to-mp4-agent-guide.md) for approval, claims, narration, media, rendering and final QC. Read the [architecture and capability map](../../../docs/professional-video-production.md) before planning shots. Consult [Remotion best practices](../remotion-best-practices/SKILL.md) when changing composition code.

## Direct the story

1. Read the whole approved narration, brief, claim ledger and supplied assets. Identify one viewer takeaway, audience, emotional progression and what the viewer must **see** to understand each beat. Preserve the exact approved words.
2. Divide by narrative turns, not equal time slices. The current Episode D route has 3–16 beats and one scene per beat. Scene boundaries are determined from measured narration sentences. Use a new beat when the visual question changes; keep a hold when it needs reading time.
3. For each beat, compare at least two viable treatments. Choose evidence or a diagram for a factual mechanism, a real source artifact for a claim, a human/environment shot for lived experience, and a close detail when the detail is the point. Do not illustrate a specific event with unrelated stock footage as if it were documentary evidence.
4. Write a scene's purpose, emotional intent and one concrete viewer-visible event. Choose shot size to control information density: wide for context, medium for interaction, close/detail for a decision, source or object. Use continuity of subject, setting and screen direction; change scale or angle for a reason, not to meet a transition quota.
5. Pick an executable Episode D `layout`, component slots, media, setting, word-anchored actions, transition, effects and cues. Leave a visual hold after important text appears. Put key objects in the layout's safe area and inspect the caption band. One scene should have a primary focal point; supporting objects should reinforce it.
6. Write `production-plan.json` beside `script.json` and `storyboard.json`. Each shot has at least one `binding` to a real renderer field. `purpose`, `emotion`, `viewerSees` and `shotSize` are editorial review data; they **do not animate by themselves**. Never label a graphic as a tracking shot, orbit, photoreal person, custom light rig, audio duck or particle simulation unless the code actually supplies it. If the needed shot cannot be expressed, add a component/field with validation and a preview, or mark the technique as pending implementation in the brief.
7. Run `npx tsx scripts/productionPlan.ts --episode <dir>` and `npx tsx scripts/spec-checks.ts --episode <dir>` after timing and storyboard are ready. After rendering, open `out/scene-frames/sheet.png` and each scene image (`npx tsx scripts/scene-frames.ts --video <mp4> --spec <resolved-spec>`), fill in `scene-frames.md`, and fix any scene whose pictures fail its five checks before showing the video. Inspect the cut sheet and the full MP4 with audio. Revise the plan and storyboard together. A valid JSON file is only a technical gate; the rendered picture decides whether the choice worked.

## Use motion and realism deliberately

- Synchronize reveals/focus/sound with measured `wordIndex`. Use one main action per spoken idea and permit stillness for reading. Current `reveal` and `focus` actions operate on supported component slots/parts; media crop interpolates a background photo/video, while the cinematic look adds a scene-wide slow push. These are different controls.
- Use licensed photos or footage where reality carries meaning; record source, license, asset ID and the exact visible relationship to the narration. Preview the portrait crop and focal point. Use blur/wash on background media only; keep evidence and faces clear. The four reusable humans are stylized SVG character profiles, not photoreal actors.
- Keep the channel palette, type hierarchy and caption treatment recognizable. Vary the shot grammar and assets by topic. Choose a transition only when it helps the narrative shift; a cut is often clearest for evidence.
- Keep source URLs and full attribution in the claim ledger, review artifact, and publication notes. Show a source label on screen only when it helps the viewer judge a specific piece of evidence; avoid repeating footer source boxes in every shot. Never remove attribution from a quoted or close excerpt.
- When an illustrated presenter helps explain a sequence, keep one consistent identity. Alternate screen side only when the evidence, detail cards, face, and caption band retain separate readable space. Check the first, middle, and last frame of every presenter shot at phone size; use an expressive pose or gesture tied to the beat, not a decorative bounce.
- On warm paper or other light scenes, inspect every subtitle page over its actual frame. Use white/yellow text with a normal black shadow around the letters. Do not put subtitles inside a black rectangle or caption pill.
- Do not place recurring labels, source credits, or decorative cards in a bottom footer strip. Keep essential evidence with its scene and leave the lower frame clear for subtitles and platform controls. A named card should carry its own concise subject; avoid generic headers such as “THE POINT.”
- Treat the final beat as a payoff: connect it to the opening stake, make the viewer's choice specific, and hold the final question long enough to read. Choose a visible transformation or return of an earlier object only when it fits the exact narration; verify the cut does not end before the last word lands.
- Set tone through narration direction, selection and timing before adding effects. Use the measured Kokoro WAV and word timing. Check the black caption shadow on light and dark shots at full resolution. Check music and SFX against voice intelligibility in the actual MP4.

## Fast decision examples

| Script need | Candidate visual | Existing mechanism |
| --- | --- | --- |
| A claim's exact wording matters | Close source excerpt, highlighted at the spoken phrase | `EvidenceFocus`, `actions: focus` on `hero.highlight`, claim ledger |
| Two choices have different outcomes | Side-by-side options then a conclusion | `ComparisonStage` or `BeforeAfter`, reveal supported parts |
| A process changes in stages | One stage at a time with a readable hold | `TimelineReveal` or `Checklist`, timed action |
| A place or lived experience matters | Licensed portrait image/video plus concise graphic | `media`, focal point, crop, wash/blur, character only if illustrative |
| A real quantitative trend matters | Legible chart tied to verified numbers | `ChartLine`/`ChartBar`, `claimIds`, source label |

See [the technical capability map](../../../docs/professional-video-production.md#capability-map) before promising more complex cameras, body animation, 3D, or adaptive layouts. Remotion supports additional techniques in code, but Episode D does not execute arbitrary prose or arbitrary Remotion props.
