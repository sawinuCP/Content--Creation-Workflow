# Invalidation map

What must **not** be reused when an input changes. The guiding rule is
**fail closed**: if a run cannot prove its inputs are identical to the ones
recorded with the video, it refuses to reuse the video.

## Render / video path

Every rendered video is recorded in `out/last-run.json`. `make`,
`make --skip-render`, `episode-d` and `which-video` all call
`lastRunProblems()` (`scripts/renderImage.ts`), which requires **all four** of
these to match before a video counts as fresh:

| Input changed | What is hashed | Enforced by | Test |
|---|---|---|---|
| Video bytes (replaced / edited / truncated) | `videoSha256` over the mp4 | `lastRunProblems` | `renderImage.test.ts` "replaced video file" |
| Kit or renderer code (`packages/composition-templates/src/kit`, `containers/remotion-renderer/**`) | `kitHash` = `renderInputsHash`; also baked into the image tag | `episode-d` builds/reuses only the matching image; `lastRunProblems` compares the hash | `renderImage.test.ts` "kit changed", "changes when a kit file changes" |
| Script, storyboard, claims, effective timing file | `inputsSha256` (`episodeInputsHash`) | `episode-d` records it; `--skip-render` and `which-video` recompute it | `renderImage.test.ts` "storyboard changed" |
| Theme palette (`config/themes/<theme>.json`) | `inputsSha256` | same | covered by the same unit tests |
| Narration (`out/narration-seg.wav`) | `inputsSha256` | same | `renderImage.test.ts` "narration or mix changed" |
| Final mix (`out/mix-final.wav`) | `inputsSha256` | same | `renderImage.test.ts` "narration or mix changed" |

A run record written before input tracking existed (no `episodeDir` /
`inputsSha256`) is reported as **not provably fresh** and must be re-rendered.
That is deliberate: an old record cannot prove a video matches a newer
storyboard.

## Script → timing → narration

| Input changed | Guard | Enforced by |
|---|---|---|
| Spoken text of the script | The effective timing file records `scriptSha256` of the spoken text; a mismatch throws `StaleTimingError` instead of silently using old timings | `packages/composition-templates/src/kit/episodeLoad.ts` (`spokenSha256`) |
| Narration audio | Re-derived lip-sync (`mouthFrames`) and the `narration-seg.wav` hash in `inputsSha256` | `scripts/episode-d.ts` |

## Claims → gate 0

| Input changed | Guard | Enforced by |
|---|---|---|
| Claim ledger after approval | `ClaimApproval` pins `claimLedgerSha256`; `gate0Findings` rejects a modified ledger | `packages/shorts-v3/src/gate0.ts`; `docs/guard-map.md` R-009 |

Caveat: `make --dry` writes a **fixture** approval for the current ledger on
every run, so it does not exercise the human gate. The hash pinning is real and
unit-tested; the dry path is explicitly labelled as a dry run.

## What is *not* covered yet

- The model-generated idea/brief/claims draft stages do not have a persisted
  input hash (the dry path never calls them).
- `specSha256` is recorded for audit but is not needed for freshness: every
  input that feeds the spec is already in `inputsSha256`.
