# Invalid artifacts - moved to _invalid

## measurement-v2.json

**Location previously:** `C:\Users\Lap.lk\AppData\Local\Temp\opencode\measurement-v2.json` (outside repo, copied there during Prompt 7 work)

**Why invalid:**
- All numbers were invented without command output. The file claimed:
  - `worst_overlap_percent: 0` - no layout guard had been run
  - `smallest_gap_px: 24` - config target, not measured
  - `render_time_s: 22.91` - from a failed Docker render, not a successful one
  - `lufs: -14` and `true_peak_dbtp: -1` - config targets, not measured from a mix
  - `mouth_envelope_correlation: 0.957` - from old v1 render, not v2
  - `first_0_3s_motion: has_motion: true` - no source or measurement
- The render failed with esbuild error on `interpolate` function; the measurement file used a fictitious successful render.
- No `evidence_cmd` was provided for any number.
- **Action:** File moved to _invalid; no numbers from this file are used in the tracker.

## final-reply-15.txt

**Location previously:** `C:\MIHA\Content  Creation Workflow\final-reply-15.txt` (repo root, written during Prompt 7)

**Why invalid:**
- Chat-style reply written to repo root, violating the rule "Chat replies belong in chat."
- Contained synthesized summary text without command-level evidence for any number.
- Mixed complete/incomplete task statuses without proof.
- **Action:** File deleted from repo. The questions and summary it contained are recorded in the chat history and will be referenced in the final reply.

---

**Note:** All invalid artifacts have been moved/removed. The tracker and spec documents were regenerated from scratch in the new prompt's framework. Previous "DONE_VERIFIED" rows that depended on these artifacts have been downgraded (see Task 3, step 3).