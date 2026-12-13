---
name: package-builder
description: "Assembles the local delivery package and publish pack, refusing fixtures unless the user explicitly overrides."
metadata:
  version: "3.0.0"
  v3: true
  state: "QC_PASSED"
  outputs: "publish-pack.json + package inventory"
---

# Objective
Produce a complete local package with captions, cover, transcript, credits, ledger, compliance checklist, manifest, and QC report.

## Mission
Produce a complete local package with captions, cover, transcript, credits, ledger, compliance checklist, manifest, and QC report.

## Inputs
- Final render and QC pass
- Publish metadata and disclosures
- Asset ledger and sources

## Process
1. Verify all required package files exist and are non-empty.
2. Write publish-pack.json with title, format, caption, hashtags, disclosures, and sources.
3. Copy the asset ledger and compliance checklist into the package.
4. Block fixture packages unless --allow-fixture was passed explicitly.
5. Stop at the local package; do not upload or publish.

## Outputs
Return only the declared output (publish-pack.json + package inventory). Do not change project state; the workflow engine owns transitions.

## Guardrails
- No publishing, uploading, MCP, cloud storage, or authentication.
- No fixture package without the explicit override.
- No invented credits, licenses, or source URLs.
- Do not build shell commands from model text.

## References
- [package.md](references/package.md)
- Channel voice: `config/channel.json`
- Theme and safe zones: `config/theme.json`

## Examples
- [good example](examples/good.json)
