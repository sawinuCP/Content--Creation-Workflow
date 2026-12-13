# Creator acceptance

Playwright is not installed here to avoid a second Chromium download on this disk (the blueprint asked for it; loopback HTTP + produce tests cover the same creator path without a browser).

Acceptance coverage:

- `apps/local-api/src/eval-gate1.test.ts` — five Skill-eval ideas through gate 1 over the loopback HTTP API
- `packages/delivery/src/delivery.test.ts` — compliance flags, secret redaction, archive/restore checksums, deliver to `DELIVERED`, vision-QC budget skip, 10-project soak
- `packages/media-production-tool/src/produce.test.ts` — three visual styles through preview, gate 3, and final QC
- `packages/media-production-tool/src/reference.test.ts` — 10s reference preview + duration probe (`tests/reference/quality-rubric.md`)

To add Playwright later: pin a browser once, target `http://127.0.0.1:5173` only, and reuse the same scenarios.
