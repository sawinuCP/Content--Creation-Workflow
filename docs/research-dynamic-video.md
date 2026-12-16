# Research: more dynamic, viral-style shorts (2026-12-16)

Sources read: [Conthunt, How to edit YouTube Shorts](https://conthunt.app/blog/how-to-edit-youtube-shorts), [OpusClip, ideal Shorts length and retention](https://www.opus.pro/blog/ideal-youtube-shorts-length-format-retention). The OpusClip numbers are the author's own observations (no dataset or method is given), so they guide defaults but are not proof. Other pages found by search (air.io, teleprompter.com, miraflow.ai and more) were not opened.

## What the sources agree on
| Finding | Number given | What it means for this workflow |
|---|---|---|
| Something on screen changes (cut, caption, zoom, new element) | every 2.5 s; 2–4 s on top performers; 5–7 s at most for longer formats | Add a **motion budget** guard: no gap longer than 3 s without a visual event. Today scenes can hold still for 6–8 s. |
| First 3 seconds decide the video | 50–60% of drop-offs happen there; first cut around 1.5 s | Hook scene gets a forced early change (cut or zoom at ~1.5 s) and one large line that works with sound off. |
| Length | 15–30 s best; tutorials 25–40 s; educational 35–45 s; over 45 s drops off | Format config already has ranges; add a warning above 45 s. |
| Captions | burned-in captions: 15–25% higher retention | Already done. Add key-word emphasis (colour or scale on the important word). |
| Emphasis zoom | about 10% on the key word, reset when the point changes | Add a `punchIn` per beat. |
| Visual ask at the end | 50–60 s slot of a 60 s video | Keep CtaQuestion; also allow a clean no-ask loop ending. |
| Replays | even a 10% replay rate boosts distribution | Add a loop-friendly ending option (last frame matches first). |
| Cut the first draft | trim about 30% | Script guard: warn when words per second is flat low. |

## What "dynamic" needs in our engine (gaps)
1. **Every scene is an office.** The backdrop is always `OfficeBackdrop`. Needed: a `setting` per scene (data void, graph paper, city street, home, phone-screen world, abstract gradient, split screen, full-bleed infographic) chosen by the storyboard, with the theme controlling colours and fonts only.
2. **Characters are always present and always the same two people.** Needed: scenes with no character (pure infographic or kinetic text), one-character close-ups, and object-only scenes.
3. **Little motion variety.** Today: fade/slide-in and a push-in. Needed: spring physics, kinetic typography (words pop in with the voice), path-drawing lines and arrows, number count-ups, shape morphs, parallax layers, camera moves (pan, push, whip), transitions between scenes (wipe, slide, zoom through), particles/confetti for payoffs, screen shake for shock beats, motion blur.
4. **Fixed 7-scene storyboard.** Validation requires `fixture: true` and exactly 7 scenes. Needed: any number of scenes (4–14), any mix of types.
5. **One script tested.** Needed: at least 5 scripts of different genres (data explainer, myth vs fact, how-to checklist, story/anecdote, comparison) run through the same pipeline.
6. **Stale-video confusion.** Fixed (see below).

## Tools that exist for this (Remotion 4.x, same version as our pinned image)
Remotion ships official packages for these jobs: `@remotion/transitions` (scene transitions), `@remotion/shapes` and `@remotion/paths` (shapes and path drawing), `@remotion/noise` (organic movement), `@remotion/motion-blur`, `@remotion/lottie` (play Lottie JSON animations), `@remotion/light-leaks`, `@remotion/three` (3D). The official `remotion/docs/api` page I fetched lists only CLI and config, so each package's version and API must be checked against 4.0.548 before use. Adding any of them is a new dependency: **needs your approval**, and the Docker image's `package.json` must list it.

## Why the same video kept appearing (fixed, commit d06f573)
1. The renderer image has the kit code **baked in at build time**. A run with `--skip-build`, or a failed build, reused the old image, so new code never reached the video.
2. A failed run left the previous `final-episode-d.mp4` in place, so the old video looked like the new one.
3. The Episode D storyboard does not use any new component, hair style or backdrop, so even a correct render looks the same.
Fixes: image tag carries a hash of the kit (rebuilds automatically; `--skip-build` refuses a stale image), failed runs delete the old video, `out/last-run.json` records a hash of the episode inputs (script, storyboard, timing, narration, mix, theme) as well as the kit plus `npm run which-video`, `make` and `--skip-render` all stop if the video is not fresh, and the mp4 metadata carries a build id.
