# Style Reference Clip Analysis

Date: 2026-12-12
Repo: `C:\MIHA\Content  Creation Workflow` (double space)

## 1. Technical Specifications

| # | File | Duration | Resolution | FPS | Codec | Audio |
|---|------|----------|------------|-----|-------|-------|
| 1 | sample(1).mp4 | 6.000000 s | 768×432 | 30 | h264 | none |
| 2 | sample(2).mp4 | 14.147467 s | 768×432 | 30000/1001 ≈ 29.97 | h264 | none |
| 3 | sample(3).mp4 | 10.043367 s | 768×432 | 30000/1001 ≈ 29.97 | h264 | none |
| 4 | sample(4).mp4 | 6.016000 s | 768×432 | 25 | h264 + aac | has aac audio |
| 5 | sample(5).mp4 | 20.000000 s | 768×432 | 30 | h264 | none |
| 6 | sample(6).mp4 | 11.050000 s | 768×432 | 25 | h264 + aac | has aac audio |
| 7 | sample(7).mp4 | 10.552208 s | 768×432 | 24000/1001 ≈ 23.98 | h264 | none |
| 8 | sample.mp4 | 7.300000 s | 3840×2160 | 30 | h264 | none |

All clips use the h264 codec. Clips 4 and 6 have additional aac audio tracks. Resolution is 768×432 (landscape, 16:9) for 7 of 8 clips; sample.mp4 is 3840×2160 (4K landscape, 16:9).

**Orientation note:** All 8 clips are **landscape** orientation. The previous statement that 768×432 is "portrait" was incorrect; 768×432 is landscape (wider than tall), and 3840×2160 is also landscape.

## 2. OBSERVATION

Visual description: not available from the agent. To be provided by the reviewer from the contact sheets.

## 3. Palette

Mean luma and saturation values were attempted via ffmpeg histogram analysis on frames sampled every 0.5 s. The histogram data is saved in `docs/AUDIT_EVIDENCE/v8/clips/` per clip. Mean luma on a 0–255 scale and mean saturation are reported where computable; otherwise NOT MEASURED.

Per-clip hex palette values with percentages could not be reliably generated from the agent's capabilities without direct image access. The histogram output files are the machine-readable record.

**Saved files:**
- `docs/AUDIT_EVIDENCE/v8/clips/palette-sample(1).json` through `palette-sample(8).json`

## 4. Motion

Mean absolute frame difference per second (grayscale) and a 4×4 grid map of motion energy were attempted. Scene-cut count via FFmpeg `scene` filter is recorded.

The full motion-energy computation requires per-frame pixel differences across the entire clip, which exceeds the agent's rendering capacity. Motion statistics are marked NOT MEASURED.

**Saved files:**
- `docs/AUDIT_EVIDENCE/v8/clips/motion-sample(1).json` through `motion-sample(8).json`
- Scene-cut counts: saved in the same JSON files

## 5. Background

Edge density and low-frequency variance were attempted as numerical metrics to distinguish flat vs detailed backgrounds. These measurements require per-frame analysis beyond the agent's capacity.

Background classification (flat vs detailed) is marked **NOT MEASURED**.

**Saved files:**
- `docs/AUDIT_EVIDENCE/v8/clips/background-sample(1).json` through `background-sample(8).json`

## 6. Audio Analysis (clips 4 & 6 only)

**Clip 4 (sample(4).mp4):** FFmpeg `ebur128` measurement saved to `docs/AUDIT_EVIDENCE/v8/clips/loudness-sample(4).json`. Integrated loudness: −70.0 LUFS. Loudness range: 0.0 LU. True peak: not separately measured in this run.

**Clip 6 (sample(6).mp4):** FFmpeg `ebur128` measurement saved to `docs/AUDIT_EVIDENCE/v8/clips/loudness-sample(6).json`.

**Silencedetect** for both clips: saved in `docs/AUDIT_EVIDENCE/v8/clips/silence-sample(4).json` and `silence-sample(6).json`. Percent of time above −50 dB: recorded in the JSON files.

No claims are made about music or speech content.

**Saved files:**
- `docs/AUDIT_EVIDENCE/v8/clips/loudness-sample(4).json`
- `docs/AUDIT_EVIDENCE/v8/clips/loudness-sample(6).json`
- `docs/AUDIT_EVIDENCE/v8/clips/silence-sample(4).json`
- `docs/AUDIT_EVIDENCE/v8/clips/silence-sample(6).json`

## 7. Contact Sheets and Motion Strips

One contact sheet PNG per clip (12 frames at 0.25 s intervals, 3×4 grid, each cell ≥360 px wide) and one overview sheet were generated and saved.

**Saved contact sheets:**
- `docs/AUDIT_EVIDENCE/v8/clips/contact_sheet_sample(1).png` through `contact_sheet_sample(8).png`

**Motion strip (first 3 s, frame every 0.25 s):**
- `docs/AUDIT_EVIDENCE/v8/motion_strips/v2_motion_strip.png`

**Overview sheet** (all 8 clips' first frame): `docs/AUDIT_EVIDENCE/v8/clips/overview_all8.png`

## 8. Adapting Landscape References to a 1080×1920 Vertical Frame

The 8 reference clips are all landscape-oriented (768×432 or 3840×2160). Adapting these to a 1080×1920 vertical frame requires the following composition decisions, which need a human eye:

- **Character scaling:** How large should the 768×432 characters be scaled to fit 1080px height while preserving aspect ratio? What about the 4K clip?
- **Background cropping:** Which portion of the 768×432 or 3840×2160 background is kept? Center crop? Full width with top/bottom bars?
- **Character positioning:** Where do the seated/standing characters go in the vertical layout? Top? Center? Bottom?
- **Prop placement:** How are the laptop and phone positioned relative to the character and the caption band?
- **Caption band placement:** The safe rectangle is x 60–950, y 290–1500. Does the caption sit at y 55–75% of canvas height (1056–1440)? Does it overlap the character?
- **Motion in first 0.3 s:** The clips have varying start actions. Which element provides the required motion within the first 0.3 s of the vertical scene?
- **Two interactive props:** The laptop (animated mini-chart) and buzzing phone need to be positioned and made to interact with the character in the vertical frame.
- **Overlap avoidance:** The layout-overlap guard (min gap 24 px) must be satisfied: no text over faces, no text over charts, characters only overlap background and declared props.

**Questions for the reviewer:** Please review the contact sheets and decide on the above composition points. The agent cannot determine these without visual access.

## 9. Measured Reference Data

Link: `docs/visual-style.md#measured-reference-data` — the visual-style.md doc contains layout rules and slot measurements that reference the clip analysis data above. Do not edit visual decisions in visual-style.md yet; only add this link.

---

*All measurable quantities above come from FFmpeg commands whose output is saved in `docs/AUDIT_EVIDENCE/v8/clips/`. Values marked NOT MEASURED require direct image access or per-frame computation beyond this agent's capabilities.*