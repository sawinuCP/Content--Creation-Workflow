# ADR 0005 — One media-production façade

- Status: Accepted
- Date: 2026-12-03

## Decision

The model (and CLI recovery) see one tool: `produce_short_video({ manifestPath, mode })`. `projectRoot` is injected by the runtime and never accepted from the model.

## Consequences

- Internal modules (normalize, compose, mix, encode, QC) are testable but not separately exposed to Claude.
- Manifests are compiled by code only; the LLM never writes production.json.
- Only `validate-only` | `preview` | `final` modes exist.
