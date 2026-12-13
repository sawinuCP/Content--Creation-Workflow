---
name: humour-punchup
description: "Adds a humorous punchline at the end of the script, keeping it non-partisan, office-appropriate, and within the 80/20 useful/funny ratio."
metadata:
  version: "3.0.0"
  v3: true
  state: "SCRIPT_DRAFT"
  outputs: "punched-up script JSON"
---

# Objective
Add a light humorous punchline at the script's end, keeping it non-partisan, office-appropriate, and within the 80/20 useful/funny ratio.

## Mission
Inject a brief, office-appropriate funny moment that landes without breaking the "Evidence + Office" theme or introducing partisan framing.

## Inputs
- ScriptVersionV2
- Channel config (banned phrases, tone guidelines)
- Theme config (safe zones, contrast)

## Process
1. Review the script's payoff/context scene for a natural hook.
2. Draft a short punchline (max 2 sentences) that plays on office life, numbers, or workplace expectations — without targeting individuals, political figures, or protected groups.
3. Check the punchline against the banned-phrase list and the wording guard rules (no absolute certainty, no personal advice, no clickbait).
4. Ensure the punchline fits within the format duration (≤8s spoken).
5. Return the amended script with the punchline appended as a caption/narration tag.

## Outputs
Return only the declared output (punched-up script JSON with `punchline` field added). Do not change project state; the workflow engine owns transitions.

## Guardrails
- No personal financial advice (`ADVICE_FINANCIAL`).
- No personal legal advice (`ADVICE_LEGAL`).
- No personal career advice (`ADVICE_CAREER`).
- No absolute certainty language (guaranteed, risk-free, 100% safe).
- No partisan framing (radical left/right, election, vote, traitor).
- No clickbait phrases (you won't believe, shocking, they don't want you to know).
- No banned phrases from channel config.
- Punchline must stay under 8s at the format WPM.

## References
- [banned phrases](references/banned-phrases.md)
- Wording guard codes: `WORDING_ABSOLUTE`, `WORDING_PARTISAN`, `WORDING_CLICKBAIT`
- Number guard: every number in punchline must be sourced in the claim ledger.

## Examples
- [good example](examples/good.json)
- [near-miss example](examples/near-miss.json)
- [failure example](examples/failure.json)