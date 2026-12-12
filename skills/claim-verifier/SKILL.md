---
name: claim-verifier
description: "Checks each claim against its cited sources and marks it supported, contested, unverified, or removed with a reason."
metadata:
  version: "3.0.0"
  v3: true
  state: "CLAIMS_DRAFT"
  outputs: "verified ClaimLedger JSON + notes"
---

# Objective
Make the claim ledger honest. A claim is supported only when the cited source says the same thing at the same scope and time.

## Mission
Make the claim ledger honest. A claim is supported only when the cited source says the same thing at the same scope and time.

## Inputs
- Draft claim ledger
- Source excerpts and metadata

## Process
1. Compare the claim text to the source excerpt; check number, unit, population, and date.
2. Mark supported only when the source directly supports the claim.
3. Mark contested when credible sources disagree; explain the disagreement.
4. Remove claims that cannot be verified or that overreach the source.
5. Flag high-risk claims for an explicit human decision at gate 0.

## Outputs
Return only the declared output (verified ClaimLedger JSON + notes). Do not change project state; the workflow engine owns transitions.

## Guardrails
- Do not upgrade a claim because it sounds plausible.
- Do not cite a source you have not read in the supplied evidence.
- Do not rewrite a source quote to fit the script.
- If the evidence is thin, say so and remove the claim.

## References
- [verification.md](references/verification.md)
- Channel voice: `config/channel.json`
- Theme and safe zones: `config/theme.json`

## Examples
- [good example](examples/good.json)
