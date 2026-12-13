# Cost per episode — reconciled

Date: 2026-12-12
Prices: `config/models.json` (USD per **1,000,000** tokens).
Estimator: `scripts/estimate-cost.js` (same formula in `scripts/estimate-cost.ts`).

## Formula

```
cost = inputTokens  / 1_000_000 * inputPerMTok
     + outputTokens / 1_000_000 * outputPerMTok
     + cacheReadTokens / 1_000_000 * cacheReadPerMTok
```

## A. Whole-episode illustration (what `estimate-cost.js` prints)

Nine illustrative stages, with the model route from `config/models.json`:

| Stage | Model | Input tok | Output tok | Cost |
| --- | --- | ---: | ---: | ---: |
| brief | claude-haiku-5-5 | 4,000 | 2,000 | $0.0014 |
| research | claude-haiku-5-5 | 4,000 | 1,000 | $0.0009 |
| script | claude-sonnet-5-5 | 8,000 | 4,000 | $0.0560 |
| narrationPlan | claude-haiku-5-5 | 3,000 | 1,000 | $0.0008 |
| storyboard | claude-sonnet-5-5 | 6,000 | 3,000 | $0.0420 |
| visual | claude-sonnet-5-5 | 2,000 | 1,000 | $0.0140 |
| chart | claude-haiku-5-5 | 1,000 | 500 | $0.0003 |
| compliance | claude-haiku-5-5 | 1,000 | 500 | $0.0003 |
| risk | claude-haiku-5-5 | 1,000 | 500 | $0.0003 |
| **Whole-episode total** | | | | **$0.1162** |

Command and real output: `docs/AUDIT_EVIDENCE/v7/estimate-cost.txt`.

## B. Text-only six-node path (live-test-plan)

The live test plan covers idea → brief → claims → script → humour → storyboard. It is a
*different stage mix* from A: it prices `claims` with the sonnet route and borrows the
estimator's `brief` budget (4000/2000) and `visual` budget (2000/1000) for the two passes
the estimator does not model.

| Transition | Model | Input tok | Output tok | Cost |
| --- | --- | ---: | ---: | ---: |
| idea → brief | claude-haiku-5-5 | 4,000 | 2,000 | $0.0014 |
| brief → claims draft | claude-sonnet-5-5 | 4,000 | 2,000 | $0.0280 |
| claims → script | claude-sonnet-5-5 | 8,000 | 4,000 | $0.0560 |
| script → humour | claude-sonnet-5-5 | 2,000 | 1,000 | $0.0140 |
| humour → storyboard | claude-sonnet-5-5 | 6,000 | 3,000 | $0.0420 |
| **Text-only subtotal** | | | | **$0.1414** |

Cap: `max(1.00, 2 × 0.1414) = $1.00` because $0.1414 < $0.40.

## C. Why $0.1162, $0.1414 and "every stage < $0.1162" do not contradict

- **$0.1162** is the sum of nine *illustrative* stages (A).
- **$0.1414** is the sum of five text-only transitions (B), where claims and humour are
  priced separately and claims runs on sonnet. Different scope, different total.
- **"every stage < $0.1162"** is a per-stage ceiling applied to the five transitions in B
  only. The largest of them is script at **$0.0560**, which is below $0.1162. It is not a
  claim that any stage of A is below the whole of A; it is a guardrail that no single
  text stage can exceed the whole-episode illustration.

No number was previously wrong by a factor of 1000; the earlier error was the per-K vs
per-M token price confusion, already corrected in `scripts/estimate-cost.js`.

## D. Measured cost

Not available yet: no live Claude call has been made. Rows 2.11 and 11.08 are
`PARKED_API` until the user provides a key and a spending limit. The budget cap is
enforced in the client (usage ledger) and fails closed.
