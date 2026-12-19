# Render and QC — Rutgers human-instructor Short

Final local review MP4: `../../out/final-rutgers-human-instructors-2026-12.mp4`  
Review page: `../../out/episode-review/index.html`  
Revised render: 19 December 2026, 06:31 UTC

- Original narration was preserved except for the creator-requested closing question; `script.json` now has 140 words across seven beats.
- Measured Kokoro narration: 54.381208 seconds at speed 0.86. Final MP4 probe: 54.366 seconds, 1080×1920, 30 fps, H.264 video and AAC audio.
- Production plan: seven scenes mapped to supported renderer fields; validation passed.
- `spec-checks`: layout, cast, caption pages, caption stability and motion budget passed.
- Final decoded-frame checker: all sampled scene frames passed blank, margin, caption, contrast, font and other checks; the presenter uses one identity and alternates sides.
- Cut audit: all six scene boundaries sampled in `../../out/cut-audit/`.
- Audio mix: integrated loudness -14.2 LUFS; measured peak before AAC -2.5 dBFS; audio track present in final MP4.
- Editorial visual inspection: no footer labels or source boxes remain; the union excerpt retains concise attribution; the presenter stays separate from evidence and subtitles. Captions now sit directly on the scene with a black text shadow. The generic “THE POINT” header is gone. Opening and ending backgrounds were simplified after inspection so no room graphic crosses the question. The opening cover frame at 2.5 s and the final question at 52.7 s were checked at full resolution.
- No Pixabay images were used because generic classroom imagery would add little to the wording comparison and could imply a real AI-taught Rutgers class.
- Video Understanding returned the full sampled visual timeline and confirmed audio availability, but did not expose playable audio to this model. The audio findings above are instrument checks; creator listening review remains part of the preview gate.

SHA-256: `3F50DC8BCEBAE5F4C5AC682B0A92EA91EEE7B0D612FFAC1DEB6DF6831CB05C91`.

Status: **revised local review copy ready; preview approval pending**. Publication and final packaging were not requested.
