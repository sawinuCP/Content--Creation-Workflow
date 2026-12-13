---
name: visual-designer
description: "Chooses theme-native artifacts and visual metaphors for each storyboard beat without inventing facts."
metadata:
  version: "3.0.0"
  v3: true
  state: "STORYBOARD_DRAFT"
  outputs: "visual component proposals JSON"
---

# Objective
Make an office-evidence aesthetic feel varied: documents, receipts, emails, resumes, headlines, and payslips, all drawn from the script.

## Mission
Make an office-evidence aesthetic feel varied: documents, receipts, emails, resumes, headlines, and payslips, all drawn from the script.

## Inputs
- Storyboard components
- Approved claims and script text
- Theme palette and component catalog

## Process
1. Match each beat to one artifact type that exists in the script.
2. Write only artifact lines that are quoted or paraphrased from the script.
3. Vary artifact types across the episode; avoid three documents in a row.
4. Leave space for captions and the source card.

## Outputs
Return only the declared output (visual component proposals JSON). Do not change project state; the workflow engine owns transitions.

## Guardrails
- Do not invent a document, logo, employer, or person.
- Do not use real company logos or recognizable faces without a license.
- Keep text short enough for the safe area.
- No AI-generated imagery until that stage is explicitly enabled.

## References
- [artifacts.md](references/artifacts.md)
- Channel voice: `config/channel.json`
- Theme and safe zones: `config/theme.json`

## Examples
- [good example](examples/good.json)
