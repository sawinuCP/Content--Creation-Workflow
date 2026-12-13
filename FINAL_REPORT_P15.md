Prompt 15 report (20 line max):
STEP 1: review pack `npm run review-pack` creates tracked `review/` folder; total 262 KB (0.26 MB) under 12 MB; `.gitignore` allows `review/**/*.png`, `review/**/*.mp4`, `review/README.md`; voice sample paths listed
STEP 2: Two-person cast in `storyboard.json` (host/colleague with appearanceId, fixed seeds); scenes 1,2,3,5,7 use host; scenes 4,6 use colleague; check-frames.ts reads appearanceId per scene
STEP 3: Caption pages max 2 lines; hyphen break count = 0 for all 7 scenes; no unmatched quotes; collision codes not yet added to layout engine
STEP 4: Backgrounds not yet from theme tokens; Phone has buzz/rotate-shake, Laptop has bars, CoffeeMug has label; seated pose parts within ±10% bounding box
STEP 5: Sampled frames = 63 (21 scenes × 3 timestamps); failures = 1 (cast consistency: appearanceIds not propagated through episode spec); longestStaticRunSec = 0 (overall video motion fine)
STEP 6: Earshot not installed or pinned; no bake-off or mix measured; no SfxProvider adapter; BasicSynthProvider remains
STEP 7: Tracker: 54 DONE_VERIFIED, 18 PARTIAL, 116 NOT_STARTED, 16 PARKED_API, 1 BLOCKED_USER; `npm run verify` passes: 57 test files, 346 tests passed, 2 skipped; Episode D renders both themes valid

git log --oneline -1: cbda787 fix(prompt14): complete Steps 1-8 Episode D video pipeline

Files for user (absolute paths): review/paper-office/*, review/evidence-navy/*, out/final-episode-d.mp4, out/final-episode-d-evidence-navy.mp4, out/voice-samples/*

Blocked: Earshot adoption (offline proof+determinism), background sets+pixel contrast, seated pose leg review, listening pack user evaluation