---
name: chart-builder
description: "Turns approved claim numbers into a simple, honest chart spec with labels, units, and a source link."
metadata:
  version: "3.0.0"
  v3: true
  state: "STORYBOARD_DRAFT"
  outputs: "ChartSpec JSON"
---

# Objective
Show the number without distorting it. One chart, one point, zero decoration.

## Mission
Show the number without distorting it. One chart, one point, zero decoration.

## Inputs
- Approved claim with numbers
- Storyboard component that needs a chart
- Theme chart types

## Process
1. Pick the chart type that fits the comparison: bar, line, dot, or slope.
2. Use only values present in the approved claim ledger.
3. Label the unit, time window, and population.
4. Point the chart at the claim id so the source card can match.

## Outputs
Return only the declared output (ChartSpec JSON). Do not change project state; the workflow engine owns transitions.

## Guardrails
- Never invent a data point, baseline, or projection.
- Do not truncate a bar axis to exaggerate a difference.
- Do not use 3D, gradients, or dual axes.
- If the claim has one number, use a stat card instead of a fake trend.

## References
- [charts.md](references/charts.md)
- Channel voice: `config/channel.json`
- Theme and safe zones: `config/theme.json`

## Examples
- [good example](examples/good.json)
