---
name: creative-brief
description: Turns a rough idea into a structured CreativeBrief JSON. Use at IDEA or BRIEF_DRAFT. Not used for routing.
metadata:
  version: "1.1.0"
---

# Objective
Produce a complete `CreativeBrief` matching `references/brief-schema.json`.

# Authority boundary
Do not change project state. Do not call tools. Return JSON only.

# Method
1. Extract idea, audience, objective, CTA, duration, language, factual flag, tone.
2. Ask for missing required fields instead of inventing them.
3. Return schema-valid JSON.
