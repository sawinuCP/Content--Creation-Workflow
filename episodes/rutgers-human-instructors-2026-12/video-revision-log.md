# Video revision log — rutgers-human-instructors-2026-12

Current MP4: `out/final-rutgers-human-instructors-2026-12.mp4` (53.167 s, inspected before edit)  
Approved script brief: `episodes/rutgers-human-instructors-2026-12/video-script-brief.md`  
Creator's request: “no need to show the sources under the video every frame, please remove those which in at the bottom of the video in the box. Also don't we need to add a human for those frames? … human is changing from left side to right side and right side to left side … don't make it collapse with each other. … make [the ending] more interesting … from the script side as well as also from the animation and frames side … subtitles … on the light background … can't distinguish … update the skills and remake this video.”

| Requested outcome | Timecode / spoken phrase | Scene and component or asset | Planned edit | Claim, rights, timing or continuity impact | Before/after check |
| --- | --- | --- | --- | --- | --- |
| Remove repeated bottom source boxes | ~5–46 s, contract facts | s2–s4 and s6 `SourceCard` footer | Replace with short editorial labels; retain sources in claim record and one attribution inside the excerpt | No claim or rights change | Inspect all seven scene middles; no footer source box |
| Alternating presenter | Entire Short | s1–s7 `Character` | One illustrated presenter identity, alternating left/right each scene, with evidence above and detail opposite | Illustrative person, not a Rutgers employee; continuity kept | Frame grid and overlap checks |
| Stronger ending | ~45–57 s, tuition question | s7 narration and question graphic | Ask whether an AI taught class with a human signoff is worth the tuition; hold final question | No new factual claim; regenerate speech, captions, word timing and mix | Measure 50–60 s, listen to last line and inspect final frame |
| Clear subtitles | Entire Short | `CaptionTrack` | Add ink contrast backing within caption page and stronger text edge | No narration change beyond ending | Inspect lightest scene backgrounds at full resolution |
| Future guidance | N/A | production and scriptwriting skills | Add source placement, presenter, contrast and ending checks | None | Read updated skill text |

Interpretation: the user requested removal of *repeated footer attribution*, not removal of sources from the claim record. The one evidence card retains attribution so the excerpt stays traceable. The presenter is an original illustration and is never labeled as Rutgers staff.

Final MP4: `out/final-rutgers-human-instructors-2026-12.mp4` — SHA-256 `DD34257DEB4014260BAB93D8036EC88DE0A0853620D9D9D73409DA4681EBE26E`  
QC result: **PASS** — 54.366 s, 1080×1920, 30 fps, H.264/AAC; `spec-checks.ts` passed layout, cast, caption, and motion checks; the renderer frame audit passed; six cuts reviewed by `audit-cuts.ts`; full-resolution frames at 21.3 and 52.7 s inspected. The closing card was corrected after the first revised export and checked again. Audio mix measured -14.2 LUFS and -2.5 dBFS true peak.  
Creator review: **pending**

## Second creator revision — 19 December 2026

Creator's request (verbatim): “still the subtitle is not nice, don't show subtitles inside the blackbox just to highlight from other, just add a normal level black color shadow around the text. Also still there is a box bottom of the video, please remove it and place the content properly inside the video. Dont add that kind of boxes bottom of the video in the future videos as well. Also i can see a box with ‘The point’ title , remove that title from the box. Please upate the existing skills about those thigs . Also I need to add another major enhancement for this, I need add another skill or any other things to the agent as finally when agent giving a final video to me, he should give me some hashtags, video descriptions and video names and any other thigs that i need to consider when I publishing this video on the you tube. The agent should do a proper reaserach about what he is created for me on that one as well when he giving those to me the agent should have a proper skill or ability for that, please consider about that one and make it happen”

| Requested outcome | Timecode / spoken phrase | Scene and component or asset | Planned edit | Claim, rights, timing or continuity impact | Before/after check |
| --- | --- | --- | --- | --- | --- |
| No caption black box | Entire Short | `CaptionTrack` in `components.tsx` | Remove page backing and border; keep white/yellow words with black text shadow | No timing or claim impact | Inspect lightest scene at full resolution and caption QC |
| No bottom box | Entire Short | s1–s7 `StickyNote` footer and presenter layouts | Remove all footer components/slots; reserve lower frame for captions and platform UI | No claim or rights impact | Inspect all seven scene middles and frame guard |
| Remove generic header | ~5–45 s, presenter detail cards | `Callout` in `components.tsx` | Remove “THE POINT” label above the colored card | No claim or timing impact | Inspect representative detail shots |
| Research publishing details | Final handoff | New `youtube-publishing-handoff` skill and episode file | Verify current topic and YouTube metadata guidance; provide titles, description, hashtags, comment, cover frame, and checks | Does not publish; source links retained | Review final file against claims and platform guidance |
| Clear background behind question | Opening and ending | s1 and s7 `setting` | Use a plain palette-matched setting so room lines do not cross the opening prompt | No factual or timing impact | Inspect 2.5 s and final question frame |

The current narration, cast, factual claims, and approved claim ledger are unchanged. The second revision uses the existing 54.381-second narration and word timing. Final second-revision MP4: `out/final-rutgers-human-instructors-2026-12.mp4`, SHA-256 `3F50DC8BCEBAE5F4C5AC682B0A92EA91EEE7B0D612FFAC1DEB6DF6831CB05C91`. QC: **PASS**, 54.366 s, 1080×1920, 30 fps, H.264/AAC; `spec-checks`, decoded-frame checks, and six-cut audit passed. Opening and ending checked at full resolution. Creator review: **pending**.
