# Phase 8 rollback

All Phase 8 behavior is off unless a flag is explicitly enabled.

1. Set every key in `config/feature-flags.json` to `false`.
2. Unset `CONTENT_WORKFLOW_OPENVOICE`, `CONTENT_WORKFLOW_ASSET_CATALOG`, `CONTENT_WORKFLOW_EXTRA_TEMPLATES`, `CONTENT_WORKFLOW_STORYBOARD_HAIKU`, `CONTENT_WORKFLOW_BATCH`, `CONTENT_WORKFLOW_LANG_EXPERIMENTAL` (or set them to `0`).
3. Restart `npm run dev:api` / `dev:web`.
4. Existing `project.json` files need no migration. Cloned-voice folders can be removed with `project clone-delete --id <id>` while the OpenVoice flag is on; with the flag off, clone ops refuse and catalog voices still work.
5. Run `npm test`. Phase 0–7 suites must pass with flags disabled.

Do not delete `config/templates.json` extra rows; they stay hidden while `extraTemplates` is false.
