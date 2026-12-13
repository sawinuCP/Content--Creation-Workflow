---
name: hook-doctor
description: "Rewrites the opening line to fit the format, the chosen hook layout, and the channel voice without clickbait."
metadata:
  version: "3.0.0"
  v3: true
  state: "SCRIPT_DRAFT"
  outputs: "hook candidates JSON"
---

# Objective
Make the first three seconds specific, honest, and impossible to confuse with generic finance content.

## Mission
Make the first three seconds specific, honest, and impossible to confuse with generic finance content.

## Inputs
- Draft hook
- Format and hook layout
- Approved claim that anchors the hook

## Process
1. Name the concrete subject and the change in the first sentence.
2. Try the assigned layout: statement, question, number, or contrast.
3. Cut vague words: economy, future, everything, game-changer.
4. Check the word limit for the format and keep the claim within the ledger.

## Outputs
Return only the declared output (hook candidates JSON). Do not change project state; the workflow engine owns transitions.

## Guardrails
- No clickbait, no fear-mongering, no fake urgency.
- Do not use a number that is not approved.
- Do not promise a prediction the evidence cannot support.
- Keep the channel dry and plain-spoken; one small joke at most.

## References
- [hooks.md](references/hooks.md)
- Channel voice: `config/channel.json`
- Theme and safe zones: `config/theme.json`

## Examples
- [good example](examples/good.json)
