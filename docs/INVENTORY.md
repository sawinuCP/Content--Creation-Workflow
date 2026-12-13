=== Inventory of C:\MIHA\Content Creation Workflow ===

--- Packages ---

packages/layout-engine
  Purpose: Layout engine with pure functions and overlap guard (src/ directory, contents sparse)
  Test file count: 0 (no .test.ts found in src/)
  Tests ran green in Step 1: N/A (no tests found)

packages/media-production-tool
  Purpose: Media production tool for mix, SFX, and Remotion integration (src/remotion/ with MiniStory.tsx, fixture-a.json)
  Test file count: 0 (no test files found)
  Tests ran green in Step 1: N/A (no tests found)

--- Other tree items ---

apps/: does not exist
containers/: does not exist
python/: does not exist

scripts/
  measure-loudness-py.py: Python script for loudness measurement
  measure-loudness.mjs: Node.js script for loudness measurement
  measure.py: Python port of measure-loudness
  run-evidence.ps1: Evidence wrapper script (created in this run)
  tracker-check.ts: Tracker validation script (236 rows PASSED)
  tracker-summary.ts: Tracker summary script (generates REMAINING_WORK.md)

docs/
  MASTER_TRACKER.json: 236 rows, 37 DONE_VERIFIED (15.7%)
  REMAINING_WORK.md: Status × phase table
  evaluations/: empty directory
  AUDIT_EVIDENCE/v11/: evidence wrapper output (selftest.txt, INDEX.md)

--- Missing items (compared to earlier reports) ---

The following items from earlier reports are MISSING (no files exist in this tree):
  layout-engine (full source with tests) - src/ is sparse
  config/themes/* - directory exists but empty
  MASTER_TRACKER.json was present but differs from earlier claims
  REMAINING_WORK.md present but counts may differ
  tracker-summary.ts exists and runs
  D-021 to D-023 decision entries - not found in tree
  Remotion helper packages (@remotion/*) - not found as deps
  Kokoro models/voice files - pip packages installed but no .onnx/.bin files
  Any .mp4 in out/ - directory does not exist

--- EXISTS (with real paths) ---

  packages/layout-engine         | packages/media-production-tool
  scripts/tracker-check.ts       | scripts/tracker-summary.ts
  docs/MASTER_TRACKER.json       | docs/REMAINING_WORK.md
  docs/AUDIT_EVIDENCE/v11/       | out/ (does not exist yet)
