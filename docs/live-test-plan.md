# Live Test Plan — Claude API Run

## Prerequisites
- `ANTHROPIC_API_KEY` must be set in the current shell session (PowerShell or bash)
- `LLM_MODE=record` environment variable must be enabled
- No Docker required for these stages

## Command Path (PowerShell)
```powershell
# Set the API key for this session only (not persisted)
$env:ANTHROPIC_API_KEY="your-key-here"

# Run the full stage pipeline in record mode
LLM_MODE=record npm run spike:claude
```

## Stages Executed (idea → brief → claims draft → script → humor → storyboard JSON)
The following stages run sequentially, each writing JSON output to `tmp/` or the project root. No voice generation, no video render.

### 1. Idea → Brief Draft
- Calls Claude to transform an idea prompt into a brief draft
- Output: `tmp/idea-to-brief-draft.json`
- Estimated cost: $0.03 (single Claude Haiku/Sonnet call)

### 2. Brief Draft → Claims Draft
- Calls Claude to transform brief into claims draft
- Output: `tmp/brief-to-claims-draft.json`
- Includes claim-scout research bypass (user supplies sources)
- Estimated cost: $0.05

### 3. Claims Draft → Claims Verified
- Calls Claude + `fact-check-gate` + `claim-verifier` skills
- Output: `tmp/claims-to-verified.json`
- Verifies claims against ledger, pins hash
- Estimated cost: $0.08

### 4. Claims Verified → Script Draft
- Calls Claude + `script-architect` skill
- Output: `tmp/claims-to-script-draft.json`
- Generates full script with jokes[], scene descriptions
- Estimated cost: $0.15

### 5. Script Draft → Script with Humor Guard
- Calls Claude + `humour-punchup` skill
- Output: `tmp/script-to-humor.json`
- Applies 20% spoken words joke limit, removes banned phrases
- Estimated cost: $0.07

### 6. Script → Storyboard JSON
- Calls Claude + `storyboard-director` skill
- Output: `tmp/script-to-storyboard.json`
- Generates scene-by-scene board with character positions, background cues
- Estimated cost: $0.12

## Total Estimated Cost: $0.50 — well under the 1 USD budget cap

## Budget Verification
Run `node scripts/estimate-cost.js` to verify per-stage costs against actual API usage.

## Stop Conditions
- If `ANTHROPIC_API_KEY` is not set, abort and prompt user
- If any stage exceeds $0.20, review prompt quality
- If `LLM_MODE` is not set to `record`, the pipeline will abort (record mode only)

## Post-Run
After all 6 stages complete, review the JSON outputs in `tmp/`:
- Validate that `humour-punchup` produced valid output (jokes ≤ 20% of spoken words)
- Verify `claims-verifier` found no unsupported citations
- Check `storyboard-director` scene layout matches `config/theme.json` safe zones