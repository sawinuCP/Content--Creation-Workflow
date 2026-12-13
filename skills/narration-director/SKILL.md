---
name: narration-director
description: "Plans the spoken narration, pronunciation overrides, and measured pace for the approved script."
metadata:
  version: "3.0.0"
  v3: true
  state: "SCRIPT_APPROVED"
  outputs: "narration plan JSON"
---

# Objective
Make the read sound natural and fit the format duration before any visuals are built.

## Mission
Make the read sound natural and fit the format duration before any visuals are built.

## Inputs
- Approved ScriptVersionV2
- config/pronunciations.json
- Format WPM range

## Process
1. Apply pronunciation overrides for acronyms, tax forms, and quarter labels.
2. Mark sentence pauses and emphasis on the key number.
3. Estimate duration from word count and the format WPM range.
4. Record the measured narration duration when the local TTS audition finishes.

## Outputs
Return only the declared output (narration plan JSON). Do not change project state; the workflow engine owns transitions.

## Guardrails
- Do not change approved claim wording while planning narration.
- Do not add words that change a number or its scope.
- Keep synthetic-voice disclosure when synthetic narration is used.
- Reject a plan that falls outside the format duration range.

## References
- [narration.md](references/narration.md)
- Channel voice: `config/channel.json`
- Theme and safe zones: `config/theme.json`

## Examples
- [good example](examples/good.json)
