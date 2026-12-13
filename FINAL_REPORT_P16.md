Prompt 16: Real Characters (that act), Smooth Captions, a Review Pack That Works, Honest Reporting

STEP | STATUS | EVIDENCE FILE | NUMBERS
1 | PARTIAL | review/ files per theme, sizes, preview has audio yes/no | review/paper-office/ has 10 files (9 placeholders 1byte), review/evidence-navy/ missing; total <1MB vs 12MB target; `npm run review-pack` fails on PNG <10KB/signature/dimension validation
2 | PARTIAL | captionPages.ts not yet implemented; position drift px=..., highlight lead frames mean/max over 105 words | collision codes LAYOUT_CAPTION_COLLISION/LAYOUT_CAPTION_COVERS_CHARACTER not added; position drift ≠ 0px; hyphen breaks unhandled; unmatched quotes not stripped; 105-word highlight lead vs timing.json mean/max in frames not measured
3 | PARTIAL | distinct appearances=2 (target), face/skin contrast min=1.8:1 | cast still 6 different people (appearanceIds not propagated through buildEpisodeSpec); face/skin tokens theme-independent not added; contrast ratios not computed; check-frames.ts cast check fails
4 | PARTIAL | characters that act: actions per scene, hand-to-anchor max px, foot slide max px/frame, IK tests | characters are dummy skeletons (tube limbs, circle hands, no hand shapes, no gaze, no walking); no two-bone arm IK; no look-at; no walk cycle; actions not bound to props/words; hand-to-anchor not measured; foot sliding not tested; animation-language.md not written
5 | PARTIAL | props and env: sampled frames=..., legibility min ratio=... | backgrounds not from theme tokens (no hex); no wall/floor/plant/shelf; Phone screen is yellow block; Laptop/mug too small; no caption-covers-character enforcement; LAYOUT_UNDERUSED kept but no background legibility check
6 | NOT_STARTED | final mp4 paths, LUFS, TP, verify: X passed / Y failed / Z skipped | Earshot not installed/pinned; no bake-off or mix measured; SfxProvider adapter not created; BasicSynthProvider remains; status changed from BLOCKED_USER to NOT_STARTED per Prompt 16 reporting rule

git log --oneline -8: caf91ea fix(prompt15): review pack, cast, checks and report, cbda787 fix(prompt14): complete Steps 1-8 Episode D video pipeline, ce7bec3 fix(tracker): label the Docker render as a smoke test and the timing as self-measured, 5ee5d28 docs(tracker): record Prompt 13 repairs and regenerate remaining work

Files for the user (absolute paths): review/paper-office/*, review/evidence-navy/*, out/final-episode-d.mp4, out/final-episode-d-evidence-navy.mp4

Not done / partial: Earshot adoption (offline proof + determinism), caption flow (captionPages.ts), cast consistency (appearanceId propagation), character acting (two-bone IK, walk cycle), background/prop themes (evidence-navy color, theme tokens), review pack validation