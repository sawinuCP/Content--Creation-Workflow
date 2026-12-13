# v3 skills

The v3 channel uses twelve skills. Each skill is stage context for the model; the
workflow engine, not the skill, owns state transitions and gates.

## Contract

Every `skills/<name>/SKILL.md` has:

- YAML frontmatter: `name`, `description`, and `metadata` with `version: 3.x`,
  `v3: true`, `state`, and `outputs`.
- Required sections: `## Mission`, `## Inputs`, `## Process`, `## Outputs`,
  `## Guardrails`, `## References`, `## Examples`.
- A `references/` directory with at least the file linked from `## References`.
- An `examples/` directory with a good example.
- `eval-cases.json` with at least three cases, each with `id`, `input`, and `expect`.

The list of twelve lives in `config/skills.json`.

## The twelve skills

| Skill | State | Output |
|---|---|---|
| `channel-strategist` | `IDEA` | format, angle, duration, framing |
| `claim-scout` | `CLAIMS_DRAFT` | draft claim ledger |
| `claim-verifier` | `CLAIMS_DRAFT` | verified ledger + notes |
| `fact-check-gate` | `CLAIMS_DRAFT` | human gate 0 decisions |
| `script-architect` | `CLAIMS_VERIFIED` | `ScriptVersionV2` |
| `hook-doctor` | `SCRIPT_DRAFT` | hook candidates |
| `narration-director` | `SCRIPT_APPROVED` | narration plan |
| `storyboard-director` | `CAPTIONS_READY` | `StoryboardVersionV2` |
| `visual-designer` | `STORYBOARD_DRAFT` | artifact proposals |
| `chart-builder` | `STORYBOARD_DRAFT` | `ChartSpec` |
| `compliance-reviewer` | `QC_PASSED` | `RiskReport` + checklist |
| `package-builder` | `QC_PASSED` | `publish-pack.json` + inventory |

## Linting

```bash
npm run lint:skills
```

The linter checks the skill count, frontmatter, required sections, referenced files,
examples, eval cases, and unresolved `TODO`/`TBD`/`FIXME` markers. It reads files only;
it never calls a model or the network. `packages/shorts-v3/src/skills.test.ts` runs the
same linter in the test suite.
