# ADR 0006 — Phase 8 optional enhancements (flagged)

- Status: Accepted
- Date: 2026-12-03

## Decision

Ship Phase 8 as **opt-in flags**, all default `false` in `config/feature-flags.json`. Existing Phase 0–7 projects must open and render with every flag off.

| Flag / env | Enhancement | License note |
|---|---|---|
| `openVoiceV2` / `CONTENT_WORKFLOW_OPENVOICE` | Consented clone *interface* | OpenVoice V2 is MIT (re-check weights before download). **Weights are not downloaded in this repo.** Placeholder clone only. |
| `assetCatalog` / `CONTENT_WORKFLOW_ASSET_CATALOG` | Shared tagged catalog + dHash | Local files only; same ledger license rules |
| `extraTemplates` / `CONTENT_WORKFLOW_EXTRA_TEMPLATES` | Extra Remotion-contract styles | Same 4.0.548 visual contract; FFmpeg compositor |
| `storyboardHaikuAb` / `CONTENT_WORKFLOW_STORYBOARD_HAIKU` | Haiku storyboard + A/B overlay scorer | Uses existing Anthropic terms; cheaper model |
| `batchApi` / `CONTENT_WORKFLOW_BATCH` | 50% batch pricing + reconcile | Anthropic Message Batches [C8]; standard rates otherwise |
| `experimentalLanguages` / `CONTENT_WORKFLOW_LANG_EXPERIMENTAL` | es / pt-BR gated | MeloTTS MIT / Piper GPL-3.0 engine — not wired until a listening benchmark |

## Rollback

Set the env var to `0` or leave `feature-flags.json` false. See `docs/phase8-rollback.md`.
