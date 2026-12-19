# Researched short-script proposal format

The agent writes an episode-specific `script-proposal.json`, validates it with `npx tsx scripts/scriptProposal.ts --check <file> --out <review.md>`, and gives the generated Markdown to the creator. The JSON is a **research and writing draft**, not an Episode D storyboard. Keep sources and claim labels outside the narration. Do not place API keys in either file.

```json
{
  "schemaVersion": "1.0",
  "status": "DRAFT",
  "episodeId": "descriptive-id",
  "title": "Video title",
  "topic": "Specific user idea or question",
  "audience": "Who this is for",
  "angle": "One focused, answerable viewer question",
  "storytellingStyle": "For example: explanatory, investigative, observational comedy, human story",
  "tone": "Topic-appropriate emotional direction",
  "hook": "Exact first spoken line",
  "takeaway": "The answer or earned ending",
  "targetDurationSec": 58,
  "narrationWpm": 145,
  "pauseSeconds": 3,
  "sources": [
    { "id": "s1", "title": "Original report or document", "url": "https://example.org/source", "role": "primary", "publishedAt": "2026-12-18", "eventAt": "2026-12-17", "dataPeriod": "If applicable, the dataset coverage" }
  ],
  "claims": [
    { "id": "c1", "text": "A factual assertion used in narration", "kind": "factual", "sourceIds": ["s1"] }
  ],
  "scenes": [
    {
      "id": "hook", "kind": "hook", "narration": "The complete spoken sentence for this beat.",
      "onScreenText": "Short readable phrase", "purpose": "Why this beat exists",
      "visualIdea": "What the viewer should see", "motionIdea": "Suggested movement tied to meaning",
      "emotionalTone": "Curiosity", "emphasis": "A word or phrase for captions",
      "soundIdea": "Optional restrained sound suggestion", "claimIds": ["c1"],
      "delivery": [{ "tone": "curious", "speed": 0.92, "pauseAfterMs": 260 }]
    }
  ]
}
```

Use **3–16 scenes**; the single-scene snippet above only shows the field shape. `kind` must be an Episode D beat kind (`hook`, `context`, `fact`, `story`, `payoff`, `question`, etc.). Finish each scene's narration with sentence punctuation so sentence indexes remain stable for local TTS. Scene visuals, motion, mood, and sound are suggestions for the video director; their field names are **not** copied into `storyboard.json`.

Optional `delivery` needs **one entry per spoken sentence in that scene**, not one per beat. `speed` (0.7–1.2) and `pauseAfterMs` (0–1200, between sentences) are executed by the local Kokoro pipeline after approval; it applies at least 320 ms between sentence clips. `tone` is an editorial note for audition and human listening review, not an emotion parameter in Kokoro. If omitted, the approved Episode D script uses the scene's `emotionalTone` as a note and defaults to speed 1 and a 360 ms inter-sentence pause. Voice selection can be added in the approved `script.json` as `narrationDirection.voice` after auditioning an installed Kokoro voice. Re-measure duration after any delivery change.

Optional `blendVoice` plus `blendWeight` (greater than 0 and at most 0.35) blends a modifier style with that base voice for one sentence. This changes timbre, not guaranteed emotion. Optional `phonemes` must be a complete Kokoro phoneme sequence for the whole sentence, checked against the installed tokenizer and auditioned; inline `[word](/ipa/)` markup is not supported by this installed ONNX path. Keep the approved narration text unchanged for captions and regenerate timing after either change.

Use `factual` for a checkable assertion and attach a real source ID. Use `interpretation`, `anecdote`, or `fiction` for other content and make their nature clear in the narration where needed. The checker confirms links exist, not that the cited page supports the assertion. Put event/data period and publication date in different source fields. If a source lacks a date, omit the field and describe the uncertainty in the review conversation.

Estimate duration with a defensible speaking rate and pauses, then revise wording if the checker reports a large mismatch. The final runtime comes from the rendered Kokoro WAV, not the estimate. After the creator approves exact wording, set `status` to `APPROVED` and generate Episode D `script.json` with `--episode-script`; keep the proposal and review Markdown beside it. Create the separate claim ledger and storyboard through the existing approval workflow.

A complete, validated [plain-language example](../../tests/fixtures/script-proposals/plain-language.json) is available for the field structure. It is an editorial example, not an approved production episode.
