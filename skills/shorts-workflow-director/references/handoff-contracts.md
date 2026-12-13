# NextStepRecommendation

Return JSON only:

```json
{
  "schemaVersion": "1.0",
  "state": "BRIEF_DRAFT",
  "blocking": ["brief.message is empty"],
  "nextHumanAction": "Fill required brief fields, then approve the brief",
  "nextSkill": "creative-brief"
}
```

Never claim a tool ran. Never change state.
