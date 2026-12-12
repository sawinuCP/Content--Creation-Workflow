# Live Test Plan — six-node Claude run (NOT run this round)

This plan covers only: **idea → brief → claims draft → script → humour → storyboard**.
It does **not** generate voice, render video, fetch stock footage, or run the full catalog.
No live call is made by this document; a human must set the key and give an explicit go-ahead.

## Prerequisites

- `ANTHROPIC_API_KEY` set in the current shell only (never committed).
- `LLM_MODE=record` set for the session.
- Docker is not required for these stages.
- Start from a clean project root so recorded JSON is attributable.

```powershell
$env:ANTHROPIC_API_KEY = "<session key>"
$env:LLM_MODE = "record"
```

## Budget maths (per-stage budgets from scripts/estimate-cost.js)

Token budgets are the estimator's `DEFAULT_BUDGETS` rows; prices come from `config/models.json`
and are applied with the same formula the estimator uses:

```
cost = inputTokens/1_000_000 * inputPerMTok
     + outputTokens/1_000_000 * outputPerMTok
```

| # | Transition | Route / model | Estimator budget row | Input tok | Output tok | Stage cost |
| --- | --- | --- | --- | ---: | ---: | ---: |
| 1 | idea → brief | `brief` / claude-haiku-5-5 | `brief` | 4,000 | 2,000 | $0.0014 |
| 2 | brief → claims draft | `claims` / claude-sonnet-5-5 | `brief` (no `claims` row) | 4,000 | 2,000 | $0.0280 |
| 3 | claims draft → script | `script` / claude-sonnet-5-5 | `script` | 8,000 | 4,000 | $0.0560 |
| 4 | script → humour | `creative` / claude-sonnet-5-5 | `visual` (no `creative` row) | 2,000 | 1,000 | $0.0140 |
| 5 | humour → storyboard | `storyboard` / claude-sonnet-5-5 | `storyboard` | 6,000 | 3,000 | $0.0420 |

**Estimate for the six nodes idea → brief → claims → script → humour → storyboard: $0.1414.**
The sum is `0.0014 + 0.0280 + 0.0560 + 0.0140 + 0.0420 = 0.1414`.

Notes on provenance:
- Rows 1, 3, 5 use the budgets `scripts/estimate-cost.js` prints for `brief`, `script`, and `storyboard`
  (`docs/AUDIT_EVIDENCE/v6/estimate-cost.txt`).
- The estimator models neither `claims` nor `creative`, so rows 2 and 4 borrow its closest row
  (`brief` 4000/2000 and `visual` 2000/1000), priced with the real routes from `config/models.json`
  (`claims` → sonnet, `creative` → sonnet). The borrow is explicit so the number can be audited.
- The estimator's whole-episode illustration is **$0.1162** for a different nine-stage mix. Every
  stage above is below that figure (largest: script $0.0560 < $0.1162).

## Budget cap

```
cap = max(1.00, 2 * 0.1414) = $1.00
```

The cap is **$1.00** because the six-node estimate ($0.1414) is below $0.40. The cap is ≥ 2× the
estimate ($0.2828). If the estimate ever exceeds $0.40, the cap becomes 2× the estimate instead of $1.00.

Per-stage ceiling: **each stage must cost < $0.1162** (the whole-episode estimate). The largest stage
is script at $0.0560, so the rule holds. Any stage that exceeds its table value by more than 2× must
stop the run for review.

## Stage outputs

| Stage | Skill | Output |
| --- | --- | --- |
| idea → brief | `creative-brief` | brief JSON + focused questions |
| brief → claims draft | `claim-scout` | `claims/claim-ledger.json` draft |
| claims draft → script | `grounded-scriptwriter` | script JSON (`script/script-vNNN.json`) |
| script → humour | `humour-punchup` | humour pass (≤20% spoken words, banned phrases removed) |
| humour → storyboard | `storyboard-director` | storyboard JSON (scene, pose, background, safe zones) |

Gate 0 (`CLAIMS_DRAFT → CLAIMS_VERIFIED`) is a **human** step: the run pauses after the claims draft
and waits for `approveClaims` before any script is generated. The plan never auto-approves claims.

## Stop conditions

- If `ANTHROPIC_API_KEY` is unset, abort before the first call.
- If `LLM_MODE` is not `record`, abort.
- If any stage's recorded usage exceeds 2× its table cost, abort and inspect the prompt.
- If cumulative spend reaches $1.00, abort.
- If gate 0 is not approved by a human, stop; do not generate a script.

## Verification after a run (when authorised)

```powershell
node scripts/estimate-cost.js        # compare the printed budgets
Get-ChildItem <project>\claims,<project>\script -Recurse
```

Validate the humour pass keeps jokes at or below 20% of spoken words, the claims ledger has no
unsupported entries, and the storyboard respects `config/theme.json` safe zones. **Do not run this
plan in the current round.**
