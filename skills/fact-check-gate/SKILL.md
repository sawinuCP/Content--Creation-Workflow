---
name: fact-check-gate
description: "Prepares the human gate 0 decision sheet for the claim ledger and records approve, remove, or rephrase decisions."
metadata:
  version: "3.0.0"
  v3: true
  state: "CLAIMS_DRAFT"
  outputs: "ClaimDecision[] for gate 0"
---

# Objective
Give the human a short, explicit decision for every claim before a script can be written.

## Mission
Give the human a short, explicit decision for every claim before a script can be written.

## Inputs
- Verified claim ledger
- Verifier notes and risk levels

## Process
1. List every claim with its status, risk, source count, and one-line evidence summary.
2. Recommend approve, remove, or rephrase for each claim.
3. Call out any high-risk claim, contested claim, or claim with no source.
4. Do not proceed until the human records decisions for every claim.

## Outputs
Return only the declared output (ClaimDecision[] for gate 0). Do not change project state; the workflow engine owns transitions.

## Guardrails
- Gate 0 is human; the model cannot approve its own claims.
- A removed claim must not appear in the script.
- A rephrased claim must stay inside the source's scope.
- No script generation while any claim is unverified.

## References
- [gate0.md](references/gate0.md)
- Channel voice: `config/channel.json`
- Theme and safe zones: `config/theme.json`

## Examples
- [good example](examples/good.json)
