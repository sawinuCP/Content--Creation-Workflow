# Research: free / open-source routes to more realistic, cinematic visuals

## Decision update — 2026-12-17: Remotion-first, no new AI models

The original survey below is retained as background research. Its proposed image,
video, face, depth and speech models are **out of scope for the current work**.
The owner wants to improve the existing Remotion workflow with simple, locally
executable tools, and to keep the hand-written fixture inputs until an AI key is
available. This update supersedes the adoption order in section 10.

| Actual need | Use now | Add another framework? |
| --- | --- | --- |
| Scene timing, captions, camera moves, springs, paths, grading, overlays and transitions | Remotion and the existing TypeScript kit. Remotion documents `spring()`, `interpolate()`, SVG path interpolation, transitions and motion blur. | No. Improve the scene plan and implementation before adding packages. |
| Real-world video or photography | User-supplied local media, licensed footage, or original camera footage, composited in Remotion. Its video component can render exact source frames; FFmpeg already handles probing, normalization and final mux. | No new framework. Realism requires real source imagery; a CSS effect on SVG people cannot create photorealistic actors. |
| 3D objects, perspective and physically plausible lighting | Prototype with Three.js through `@remotion/three` **only for a scene that needs actual 3D**. Its canvas is synchronized to `useCurrentFrame()`. | Conditional. Three.js is MIT; its additional dependencies and software-GL render cost must be measured in the pinned Docker worker. Do not add it globally yet. |
| Complex hand-authored 3D character performance or product shots | Pre-rendered Blender assets can be imported as footage if such shots become a repeated requirement. | Conditional and later. Blender has a headless render CLI, but asset authoring, rigging and render time add a separate production pipeline. |
| Deterministic 2D animation or vector characters | Keep the existing Remotion components. | No GSAP, Rive, Motion Canvas or MoviePy now: each duplicates timing or rendering ownership without solving the current visual-source gap. |

**Implementation order for this repo:** (1) make render/QC truthfully accept or reject
the current cinematic look; (2) validate composition and motion against actual
scene content, excluding decorative motion; (3) support local footage/stills with
provenance and a deliberate per-scene choice; (4) improve narration-led emotion
and visual selection in fixture data; (5) test varied episodes. Keep the renderer
in Remotion and the audio/QC steps in FFmpeg. Do not promise photorealistic humans
from the present SVG rig. A 30-video benchmark should follow a passing small
offline sample and should measure each distinct output rather than just count MP4s.

Primary documentation checked for this update:
[Remotion animation](https://www.remotion.dev/docs/interpolate),
[SVG paths](https://www.remotion.dev/docs/paths/interpolate-paths),
[motion blur](https://www.remotion.dev/docs/motion-blur),
[video import](https://www.remotion.dev/docs/media/video),
[Three.js integration](https://www.remotion.dev/docs/three),
[Three.js license](https://threejs.org/license/), and
[Blender command-line render](https://docs.blender.org/manual/en/latest/advanced/command_line/render.html).

### Current architecture and implementation backlog

The offline route is `scripts/make.ts` -> `scripts/episode-d.ts` -> fixture
script/storyboard/timing -> Kokoro WAV -> Remotion Docker episode composition ->
FFmpeg audio mux -> decoded-frame checks -> local package. `scripts/make.ts`
still refuses an original idea without `--dry`; the old local API mock path does
not produce a Remotion episode. The fixtures are deterministic stand-ins for
model outputs. Existing spring, arrows, count-ups, confetti, shake and a
3-second spec motion budget are present. Actual video pixels are also checked
by `scripts/motionPixels.ts`; decorative grain and captions are excluded.

| ID | Priority | Finding and root cause | Next acceptance condition |
| --- | --- | --- | --- |
| R1 | Critical | The previous frame checker compared full-frame cinematic backgrounds and the fixture watermark to plain paper, falsely failing most samples. | Foreground safe zones and a real debug badge are checked independently; validate on exported fixtures. |
| R2 | High | Caption page crossfades centered two text blocks over each other. The how-to fixture shows unreadable doubled words at 19.24 s. | At most one caption page is visible per frame; first-word highlight stays within one frame of speech. |
| R3 | High | `Sting` uses 72 px text in a half-width hero slot and lays its underline beside the text. The how-to fixture clips “conversation” at 39.65 s. | Text wraps inside the slot without clipping in a new MP4. |
| R4 | High | The quality report's old static detector treated subtle grain as meaningful motion. The semantic pixel detector finds a 2.8 s unchanged stretch in the how-to fixture, around 27.7 s. A separate 1.5 s whole-video gate contradicted the task's 3 s guard and the planner's 3 s budget. | Enforce 3 s over the video and 1.5 s in the opening hook on decoded pixels. Treat shorter still stretches as an editorial improvement opportunity; use a contextual scene change, action or graphic reveal rather than constant random shake. |
| R5 | High | The current SVG rig cannot satisfy a photorealistic-human target. More camera and grade effects will not change its anatomy or material detail. | Add an optional local, licensed real-footage/still shot type to the Remotion scene contract with source provenance and deliberate storyboard selection. |
| R6 | High | Idea-to-video in `make.ts` is fixture-only; `--dry` simulates gate-0 approval, so human review and arbitrary-script capability are unproven. | Connect the existing mock stage output to the Remotion episode schema, then retain gate 0 and preview approval as real stop points. |
| R7 | Medium | Caption and font checks use hand-built seven-word chunks instead of the exact pages Remotion renders. | Chromium measures the same caption pages and font settings used by the renderer. |
| R8 | Medium | Global `out/narration-seg.wav` and `out/mix-final.wav` are shared between episodes. Hash checks help freshness, but concurrent runs can still interfere. | Give each run episode-scoped audio paths and test two alternating fixtures. |
| R9 | Later | A 30-video benchmark would currently amplify the same defects and cost substantial local render time. | First pass three varied offline fixtures and inspect each output; then run 30 unique fixture scripts with per-video QC and review records. |

No new runtime framework is required for R1-R4, R6-R8. R5 needs source media;
the first adapter can be implemented with existing Remotion and FFmpeg. Three.js
is justified only if a concrete scene needs a true 3D object or depth mesh.

### Verified implementation checkpoint

The offline `episode-f-howto` fixture was rendered through `scripts/episode-d.ts`
with mock inputs and no AI key. Its final 1080x1920, 30 fps, 47.5 s MP4 passed
all 24 decoded-frame samples, including caption, contrast and safe-zone checks.
Pixel motion analysis found a maximum 17 still samples at 6 fps (under the
18-sample / 3 s general limit) and 7 still samples in the hook (under the
9-sample / 1.5 s hook limit). The run was certified in `out/last-run.json`.
This establishes R1-R3 and the motion-check correction in R4 for one fixture;
it does not establish the realism target or broad script coverage.

### 2026-12-18 implementation and animation assessment

The episode contract now accepts optional per-scene `media` under an episode's
`media/` directory. Each asset must declare its source and license, is staged
into the network-isolated Remotion bundle, and contributes its bytes to the
freshness hash and package asset ledger. Video sources must cover the scene's
duration; source audio is muted so the authored narration and mix retain timing.
The asset layer sits behind graphic overlays and captions. This enables real
photography or footage when the creator supplies a usable, licensed source;
it cannot synthesize a realistic actor on its own. Existing iStock style
references are not treated as publishable episode media.

`make.ts --dry --idea "..."` can now create an editable rule-based mock script,
storyboard and claim ledger. Its priority families are US jobs, pay, layoffs
and AI; unrelated topics use a general explanatory structure. The planner
makes no factual research claims and every output remains watermarked and
`doNotPublish`. `--plan-only` stops after creating the draft. The full path
passed one 36.8 s job-offer episode with 18 decoded-frame samples, a 2.8 s
longest still stretch, a 1080x1920 H.264/AAC MP4, loudness QC and a ten-file
local package. Thirty distinct ideas, including six general topics, pass
script/storyboard/narration-contract planning; this is **not** a 30-video
benchmark. The sequential renderer is available in `scripts/benchmark-mock.ts
--render`, with individual logs and frame reports.

The contact sheet for that first mock episode is readable but still resembles
an illustrated explainer. Better spring curves or more frequent zooms would
not fix that style gap. The useful Remotion improvements are: choose footage
or photography deliberately at the storyboard level; tie reveals and camera
changes to spoken beats; vary the actual subject, setting and shot scale; and
keep captions stable. Remotion's frame-driven `spring()` and `interpolate()`
provide deterministic movement; `TransitionSeries` and custom presentations
can improve cuts; `OffthreadVideo` extracts exact frames from local footage.
Motion blur should be limited to short transitions or hero movements because
multi-sample effects add render work and do not create missing visual detail.
Current custom transitions and camera push already cover the basic use case,
so no extra animation framework is justified now. True depth, complex actor
performance and photorealism require source assets (or a later 3D production
pipeline), not a new 2D animation library.

A subsequent frame review of the 36 s resume fixture confirms the composition
limit: at roughly 20-24 s the two comparison labels occupy the left side of a
mostly empty grid, and the closing question retains large areas of uninformative
background. The caption band stays legible, but neither the generic mock prose
nor those labels create a context-specific visual story. This is a storyboard
and source-asset problem. The batch render can validate technical robustness;
it cannot certify cinematic quality or factual suitability.

Sources checked for this animation decision:
[frame-driven animation](https://www.remotion.dev/docs/troubleshooting/css-animations),
[spring](https://www.remotion.dev/docs/spring),
[TransitionSeries](https://www.remotion.dev/docs/transitions/transitionseries),
[custom presentations](https://www.remotion.dev/docs/transitions/presentations/custom),
[motion blur](https://www.remotion.dev/docs/motion-blur), and
[exact-frame video import](https://www.remotion.dev/docs/offthreadvideo).

R5 has a media adapter and a one-second synthetic video import test, but still
needs creator-selected real assets and a reviewed shot plan. R6 has an honest
mock idea path and optional file-backed claim and preview review stops, not
model-level semantic understanding. R7 measures the renderer's caption page
algorithm with browser font widths. R8 now snapshots checked narration and mix
under `out/audio/<episodeId>/`, serializes workflow entry points while the
preparation scripts use shared scratch files, and retains a per-video run
record. An alternating-episode regression test confirms that a later audio
preparation cannot change an earlier snapshot. R9 remains open until 30 final
MP4s have individual QC and human visual review. The mock package and frame
checks are technical gates, not a substitute for watching each video for
narrative quality.

The three-topic render pilot covered a layoff question, workplace AI, and a
community garden. The AI and garden videos passed export and technical QC. The
first layoff export exposed an AAC true-peak overshoot (-0.8 dBTP against a
-1.0 dBTP ceiling), even though the pre-mux WAV met its target. The mixer now
leaves more peak headroom and the mux measures the decoded AAC. A later
job-offer render showed that whole-track attenuation could pass peak QC but
fail loudness QC; the mux now applies a lookahead limiter before AAC instead.
An MP4 remux test of that episode measured -2.9 dBTP and -14.3 LUFS; a full
workflow rerender then passed QC with the same measurements. The
layoff rerender passed final QC at -3.1 dBTP and
-15 LUFS. The 30-topic planner validation remains separate from the final
video benchmark. All mock drafts use cautious, generic explanatory text; they
are useful for render regression but require factual scripting and shot review
before publication.
The measurement follows FFmpeg's
[EBU R128 filter](https://ffmpeg.org/ffmpeg-filters.html#ebur128) on the
decoded final file, rather than trusting the WAV measurement alone.
The first expanded jobs fixture also found a 3.17 s static interval in its
question scene, one sample beyond the 3 s limit. `QuestionCard` now gains a
framed focus beat midway through the scene, and the frame report serializes
per-scene still counts and still-run timestamps so the visual failure can be
located. The resume rerender passed with a longest still stretch of 17 samples
at 6 fps, down from 19; its contact sheet was reviewed for placement and
readability. These pilot results do not establish 30-video coverage.

---

## Archived survey (superseded for implementation decisions)

The material below records the earlier broad survey. Its adoption sequence and
model recommendations are not the current project plan. Use the Remotion-first
decision and backlog above for implementation.

Date of original research: 2026-12-17. Scope of original survey: web research only.
Audience: solo creator, no budget, Windows 10/11, GPU unknown (probably consumer or none), TypeScript + Remotion 4.0.548 + Docker render + Kokoro TTS, 1080x1920 shorts of 15-55 s for a US audience, public repo (no weights, no big media).

## 0. How to read this document, and its limits

- Method: web search plus page fetches of model cards, READMEs, docs and vendor blogs. The sandbox could not call the GitHub API and could only open pages that surfaced in search results, so **I could not read "last commit" dates directly**. Where a date is given it is a release/announcement date taken from a page, and the source is named. Anything marked **[unverified]** came from a single secondary source, from memory, or from a page that contradicted another.
- Many "benchmark" pages are SEO blogs. I used them only for orders of magnitude and flagged single-run numbers. Primary sources (model cards, license PDFs, vendor docs) are preferred and labeled.
- Hardware numbers are for NVIDIA GPUs. AMD/Intel/Windows-native behaviour is mostly undocumented in what I found **[unverified]**.
- Not legal advice. "Commercial OK" below means "the license text or card I read allows it", not a guarantee about likeness, trademark, or platform AI-labeling rules.

## 1. Summary table

Effort: S = under a day, M = 1-3 days, L = a week or more. "Verdict" is for THIS project (solo, no budget, Windows, offline-first).

| # | Option | What it gives | Hardware needed | License / commercial use of outputs | Integration effort | Verdict |
|---|---|---|---|---|---|---|
| A | Remotion-native cinematic layer (camera moves, grain, vignette, LUT, light leak, motion blur, kinetic type) | Biggest perceived-quality jump per hour of work; no AI | CPU only (Docker render you already have) | Remotion free for individuals and companies up to 3 people; no model licenses | S | **Do first** |
| B | Free stock video (Pexels, Pixabay, Coverr, NASA, Archive.org, Commons) + keyword/CLIP selection | Real people and real places, real camera motion | CPU only; disk for a local cache | Per-source terms (section 5); API keys free for Pexels/Pixabay/Coverr(demo tier) | M | **Do second** |
| C | Local still images (Z-Image-Turbo, FLUX.2 klein 4B, FLUX.1 schnell) + depth parallax | Custom scenes and characters with cinematic push/orbit moves | 6-8 GB VRAM workable (about 15-20 s/image); CPU-only impractical | Apache-2.0 for those three; depth model Small is Apache-2.0 | M | **Do third** (best generative value per cost) |
| D | Better TTS (Chatterbox Turbo, Orpheus, Qwen3-TTS) | Tags / emotion; more natural read | 4-12 GB VRAM; Chatterbox Nano CPU | MIT / Apache-2.0 (check each checkpoint) | S-M, as an optional engine | Optional; keep Kokoro default |
| E | Image-to-video, Wan 2.2 (GGUF, ComfyUI) for 2-4 s hero shots | Real motion on a still: hair, water, camera drift | 12 GB VRAM realistic (about 5 min/clip on RTX 3060 with 4-step LoRA); 8 GB marginal; no CPU | Apache-2.0 | L (ComfyUI service, queueing, upscaling) | Only if you have 12 GB+ and accept 2-5 s clips |
| F | LTX-2.x video + audio | Fast, native audio, multi-shot | 16 GB+ and 64 GB RAM recommended by NVIDIA; community Q4 GGUF fits 12 GB at about 4.7 min on a 3060 (single run) | LTX community license: free under US$10M revenue, must label AI output | L | Watch, do not adopt first |
| G | HunyuanVideo 1.5 | High per-frame quality | 14 GB+ with offload; Linux/CUDA-centric official path | Custom Tencent license, excludes EU/UK/South Korea | L | Skip |
| H | Talking heads: LivePortrait / MuseTalk / LatentSync / EchoMimicV3 / InfiniteTalk | Lip-sync and expressive faces from a still | 4-8 GB (LivePortrait, MuseTalk, LatentSync 1.5) up to 12-18 GB+ (EchoMimicV3, LatentSync 1.6, InfiniteTalk) | Mixed: InsightFace parts non-commercial; Wav2Lip non-commercial | L | Defer; not needed for a faceless format |
| I | DepthFlow (BrokenSource) | One-command 2.5D parallax video | GPU shader; "8k50fps on RTX 3060-class" claim | **AGPL-3.0** (tool); outputs are yours | S as external CLI | Prototype tool only; prefer in-Remotion parallax |
| J | CogVideoX, Mochi, SVD | Legacy open video | 7-22 GB+ | CogVideoX 5B restrictive license; Mochi Apache-2.0; SVD non-commercial unless you buy a license | - | Skip (superseded) |

## 2. What is realistic and what is hype

Realistic for a no-budget solo creator on a consumer PC:
1. Real stock footage plus strong Remotion grading and camera work looks more "cinematic" than any local text-to-video clip you can afford to generate.
2. Local still generation is cheap and good (Z-Image-Turbo, FLUX.2 klein). Turning stills into short camera moves via depth parallax is near-free.
3. Local video generation exists and works, but clips are about 5 s (often 2-4 s on weak GPUs), 480p-720p native, and quality is below Veo/Runway-class cloud models. One 2026 review says open output is fine for social B-roll but "not yet for professional ads or cinematic work" (https://insiderllm.com/guides/local-ai-video-generation/, retrieved 2026-12-16).

Hype or traps:
- "Runs on 8 GB" claims for 14B video models generally mean 480p, heavy quantization, offload to 32 GB system RAM, 20-30 min per 5 s clip without speed-up LoRAs (https://dev.to/jovan_chan_9500711396d4e6/wan-21-22-and-27-for-local-ai-video-generation-which-gpu-can-actually-run-it-2026-guide-12ka). The fast numbers use distilled "Lightning"/"Rapid" 4-step variants, which follow motion prompts poorly (https://lilting.ch/en/articles/wan22-comfyui-rtx4060-i2v).
- **CPU-only video generation is not viable.** The only data points found: Wan 2.2 GGUF on an Apple M1 Max took 82 minutes for a 2 s clip (https://lilting.ch/en/articles/ltx2-wan22-mac-local-video-gen via search snippet; the 82 min figure is repeated on the lilting page I fetched); SadTalker on CPU took about 85 minutes for an 11 s talking head (https://sadtalker.ai/open-source-lip-sync-models). I found no credible CPU-only benchmark for Wan/LTX/Hunyuan.
- Minute-long single-take "AI actors" (InfiniteTalk and similar) need Wan-14B-class compute; colors drift after about a minute from one photo.
- "Character consistency" across many AI video clips is unsolved in open models at consumer level. Practical consistency = same reference image(s) plus a still-image workflow, not video models.
- Several 2026 blog posts list Wan 2.5/2.6/2.7 and "Wan 3.0" as API-only; one guide says 2.7 was released 2026-04-22 and implies Apache terms but does not confirm. **[conflicting, unverified]**. Plan on Wan 2.2 (Apache-2.0, 2025-07-28) as the open baseline.

## 3. Open-weight video models (item 1)

Common runtime: ComfyUI (portable build for Windows, GGUF loader nodes, `--lowvram`), scriptable via HTTP (https://docs.comfy.org/development/comfyui-server/api-examples.md): POST `/prompt`, listen on `/ws`, read `/history/{id}`, fetch `/view`. Good fit for a Node pipeline (a small TS client; no Python in the repo).

### 3.1 Wan 2.2 (Alibaba) - best open option for low VRAM
- Released 2025-07-28 (model card https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B). License Apache-2.0 (same card).
- TI2V-5B: text+image to video, 720p/24 fps, official claim "5 s 720p in under 9 minutes on a single consumer GPU", official command says 24 GB (4090 class) with offload (same card). Community says 8 GB with fp8/GGUF in ComfyUI (https://builderai.tools/blog/best-open-source-video-generation-stack-2026), but the only 8 GB test I found called early 5B fp8 output "distorted with little motion" (lilting 4060 article).
- A14B (MoE, 480p/720p): official pipeline wants 80 GB; GGUF Q4_K_M DiT about 9.65 GB (QuantStack, per builderai); T5 text encoder can sit in system RAM (needs 32 GB RAM, +20-30 s per clip, saves about 9 GB VRAM per the dev.to guide).
- Measured/claimed times (each is a single source, treat as +/-2x):
  - RTX 3060 12 GB, A14B Q4 + 4-step LoRA, 5 s clip: **5.1 min**; RTX 3090 24 GB: 1.9 min (insiderllm, "single runs").
  - RTX 4060 8 GB, Phr00t Rapid-AllInOne 14B (22 GB file), 480x480, 33 frames (about 2 s), 4 steps, `--lowvram`, 32 GB RAM: **111 s** (lilting). My extrapolation to 81 frames/5 s at 480x832 is roughly 6-12 min **[estimate, not measured]**.
  - No speed-up LoRA: 8 GB about 20-30 min per 5 s; 12 GB about 18-22 min (480p); 24 GB 720p 3-5 min (dev.to guide, secondary).
- Output is 480p-720p. For 1080x1920 you must upscale (see 3.5); expect softness. Clips are 2-5 s: fit a short as 6-10 cut shots, not one long take.

### 3.2 LTX-2 / LTX-2.3 / LTX-2.5 (Lightricks)
- LTX-2 weights Jan 2026 (paper arXiv 2601.03233, "Published Jan 6", per https://huggingface.co/Lightricks/LTX-2.5); LTX-2.5 about Aug 2026 (builderai) **[date from one secondary source]**.
- Native synchronized audio + video, up to 4K via upscaling, 121 frames about 5 s, multi-shot in 2.5 (HF card). Frame count must satisfy `n % 8 == 1`; sizes divisible by 32.
- Hardware: NVIDIA's own ComfyUI guide lists **16 GB VRAM minimum, RTX 5070 Ti recommended, 64 GB RAM** (https://www.nvidia.com/en-gb/geforce/news/rtx-ai-video-generation-guide). Community Q4_K_M GGUF 11.5-12.2 GB file, needs 16-20 GB per the uploader's table (https://huggingface.co/agosh/LTX-2.5-Comfy-GGUF); insiderllm measured Q4 at **4.7 min (RTX 3060) / 1.6 min (3090)** with `--reserve-vram 2` and says LTX trades per-frame detail for speed.
- License (primary: https://static.lightricks.com/legal/ltx-2-open-weights-license-0.X.pdf): free for entities under US$10M annual revenue; Lightricks claims no rights in outputs; **machine-generated content must be clearly labeled**; derivatives (fine-tunes, distills) must carry the same license. Labeling is compatible with platform AI-disclosure toggles but must be remembered.
- Verdict: interesting for audio+video, but heavier than Wan on RAM and moving fast. Not first choice.

### 3.3 HunyuanVideo 1.5 (Tencent)
- Released 2025-11-20; 8.3B params; 14 GB min with offload; 480p/720p, 1080p via SR model; step-distilled 480p I2V "within 75 s on a 4090" (builderai, insiderllm).
- License: Tencent Hunyuan Community License; **excludes EU, UK, South Korea** and has use restrictions (https://reapi.ai/blog/best-open-source-ai-video-models-local-gpu-2026). Official path targets Linux + CUDA. Verdict: skip.

### 3.4 Others
- FramePack (lllyasviel): 13B-class, **6 GB VRAM**, long clips, but 23.6 min per clip on RTX 3060 in insiderllm's test; license not stated in sources I read **[unverified]**.
- CogVideoX-5B: 7 GB (INT8) to 10 GB (BF16) via Diffusers; 8 fps, "choppy" (insiderllm); restrictive license for 5B. Mochi 1 preview: Apache-2.0 but 22-60 GB. SVD/SVD-XT: 25 frames at 576x1024, 4 s max, "faces and people may not generate properly", research/non-commercial unless you buy a Stability license (https://huggingface.co/stabilityai/stable-video-diffusion-img2vid-xt/blob/main/README.md). All three: skip.
- LongCat-Video (Meituan, MIT) and SkyReels-V2/V3: exist, no usable low-VRAM numbers found **[unverified]**.

### 3.5 Upscaling / interpolation
Needed to get 480p/16-24 fps into 1080x1920. Options seen in the ecosystem: Real-ESRGAN-style upscalers and RIFE interpolation as ComfyUI nodes. I did not verify licenses or speeds for these **[unverified]**; test before committing.

## 4. Free image generation, consistency, 2.5D parallax (item 2)

### 4.1 Image models (outputs usable commercially)
Source for the license matrix: https://invideo.io/blog/open-source-image-models-licenses/ (secondary, retrieved 2026-10-26), cross-checked with VentureBeat.
| Model | License | Notes |
|---|---|---|
| FLUX.2 klein **4B** | Apache-2.0 | Released about 2026-01-15; about 13 GB VRAM design target (VentureBeat https://venturebeat.com/technology/black-forest-labs-launches-open-source-flux-2-klein-to-generate-ai-images-in); up to 4 reference images for editing = the most practical open character-consistency tool; "under a second" on high-end GPU. Smaller GPUs via quantization **[unverified]** |
| FLUX.2 klein 9B, FLUX.2 dev | FLUX Non-Commercial | Do not use for a revenue-intended channel without a paid BFL license |
| FLUX.1 schnell | Apache-2.0 | Older, 4-step |
| FLUX.1 dev | Non-commercial for weights; outputs clause is arguable | Avoid (https://localaimaster.com/blog/local-image-model-licenses-commercial-use) |
| Z-Image-Turbo (6B) | Apache-2.0 | FP8 6.15 GB / GGUF Q4_K_M 4.98 GB; 1024x1024 in about 15-20 s on RTX 4060 8 GB / 3060 12 GB, 2.3 s on 4090 (https://runaihome.com/blog/z-image-turbo-16gb-vram-home-lab-image-gen-2026/). No negative prompts (CFG 1). Slightly weaker than klein on Western portrait realism in one community score |
| SDXL | CreativeML OpenRAIL++-M, commercial OK with use restrictions | Huge LoRA ecosystem; weaker prompt-following; per-image time not verified |
| SD3.5 | Community license, under US$1M revenue | Avoid |
| Qwen-Image (20B) | Apache-2.0 | Needs quantized builds; heavy |

### 4.2 Character consistency, honestly
- Best low-cost approach in 2026: a reference sheet of the character (generated once, kept outside git) fed as reference images to FLUX.2 klein 4B (multi-reference), or a small LoRA trained on 15-30 images of that character. LoRA training needs more VRAM/time than inference **[no numbers verified]**.
- **IP-Adapter FaceID, InstantID, PuLID** depend on InsightFace face-recognition models, which I believe are non-commercial-research only **[unverified; I could not open the InsightFace license]**. For a monetized channel, avoid them unless you verify. Plain IP-Adapter (non-face) and reference-image editing models avoid this issue.
- Likeness: generating a lookalike of a real person is a platform/legal risk independent of the model license.

### 4.3 Depth and 2.5D parallax (highest value per dollar)
- Depth Anything V2 (https://raw.githubusercontent.com/DepthAnything/Depth-Anything-V2/main/README.md): **Small (24.8M params) Apache-2.0**; Base/Large/Giant CC-BY-NC-4.0. Small runs on CPU in seconds per image **[speed not in README, expected but unmeasured]**. Released 2024-06-14. Use Small only, to keep commercial clearance. (Depth Anything 3 exists; I did not verify its licenses.)
- DepthFlow (https://pypi.org/project/depthflow/): v1.0.1 released 2026-08-25, **AGPL-3.0**, "up to 8k50fps rendering with an RTX 3060-class GPU" (vendor claim), `pip install depthflow`. The tool's license does not cover your rendered video, but linking it into your own code would pull AGPL obligations. Run it only as a separate CLI to prototype; do not vendor it.
- Better for this repo: do parallax **inside Remotion** with `@remotion/three`: a plane mesh with a depth displacement map and a camera dolly driven by `useCurrentFrame()`. Docs: https://www.remotion.dev/docs/three (needs `three @react-three/fiber @remotion/three`, set `chromiumOptions.gl = "angle"` for server-side render). Caveat: WebGL in your Docker renderer without a GPU runs on software GL and can be slow **[not covered by Remotion docs I read; test]**. A cheaper alternative with no WebGL: 3-5 pre-separated layers (foreground/mid/background) moved at different speeds in plain CSS transforms. Layer separation can be done offline with a depth threshold plus inpainting (this is the hard, artifact-prone step).
- Honest limits: parallax from one still works for 2-4 s moves of up to about 5-10% camera shift; beyond that, disocclusion stretching shows. People in the foreground look "paper-cutout" unless separated. Use it for environments and objects, not hero faces.

## 5. Free stock footage and APIs (item 4)

| Source | Commercial use | API key / cost | Rate limit | Obligations (from docs read) |
|---|---|---|---|---|
| Pexels | Yes; "free to use for anything within guidelines" (license page not re-read; **[license details from memory]**: no attribution required for content, cannot sell unaltered copies, do not imply endorsement by depicted people) | Free account, key instant (https://www.pexels.com/api/documentation/?language=javascript) | 200 req/hour, 20,000/month; unlimited free if you meet API terms (help page https://help.pexels.com/hc/en-us/articles/900005852323) | API terms: credit Pexels and photographers; cannot copy Pexels' core product; video search `GET /v1/videos/search`, supports `orientation=portrait`, `size`, `per_page<=80`; files have `width,height,fps,link` |
| Pixabay | Yes, Pixabay Content License (summary page not read) | Free key after signup (https://pixabay.com/api/docs/) | 100 req/60 s | Show Pixabay attribution where results are displayed; cache 24 h; no permanent hotlinking, download what you use; no mass downloads; full-resolution originals need approval; video endpoint `/api/videos/` returns large/medium/small/tiny |
| Coverr | Yes, personal and commercial (https://coverr.co/license) | Free **Demo** tier, key via their auth page; Pro is paid | Not stated | Demo tier: visible "Videos by Coverr" link per app or per post; no raw re-uploads; no AI training/evaluation; no bulk download |
| NASA Image and Video Library | Generally not copyrighted in US; third-party content excepted; no implied endorsement; logos/people restrictions; the page also contains a clause about AI applications, read it directly (https://www.nasa.gov/multimedia/guidelines/index.html) | Search API needs no key **[from memory, unverified]** | - | Acknowledge NASA as source; check per-asset credit |
| Internet Archive (Prelinger, public-domain collections) | Per-item: public domain vs CC vs unknown. Check each item's license field | No key **[from memory]** | - | Never assume the whole collection is PD |
| Wikimedia Commons | Per-file license (PD, CC BY, CC BY-SA ...); attribution/share-alike apply | No key; set a descriptive User-Agent **[policy page failed to load; from memory]** | Be polite | Store license + author + URL per clip; CC BY-SA content in a video raises share-alike questions, prefer PD/CC0/CC BY |

Notes:
- All of these sites are for human attribution; keep a `provenance.json` per render (source, URL, license, author, retrieved date) and paste credits into the post description. That costs nothing and removes most risk.
- Identifiable people in stock footage: commercial use of recognisable faces next to claims/opinions can still raise right-of-publicity issues; prefer shots without identifiable faces for sensitive scripts.
- Content ID: stock clips used by thousands of channels can trigger false claims on YouTube; Coverr explicitly forbids registering content as your own.

### 5.1 Picking clips from script text
Proven baseline (MoneyPrinterTurbo): an LLM extracts search keywords per scene, then take the top N clips by API relevance (https://www.github.com/harry0703/MoneyPrinterTurbo/blob/main/README-en.md). Upgrade: **CLIP re-ranking**.
1. For each scene: query Pexels/Pixabay with 2-3 keyword variants (portrait orientation, HD), get 20-40 candidates.
2. Download only the small preview/thumbnail frame (Pexels/Pixabay provide image previews), embed with CLIP, embed the scene sentence, rank by cosine similarity; fetch the top 1-2 videos.
3. Penalize repeats and previously used clip ids; trim to the scene duration.
CLIP in Node: `openai-clip-js` is a JS/ONNX port with Node examples (https://github.com/josephrocca/openai-clip-js; license not stated on the page **[unverified]**); Transformers.js and `open_clip` are the other routes. Model is about 150-350 MB, runs on CPU, no GPU needed. CLIP is weak on counting, negation, abstract concepts, and on-screen text, so keep a manual override per scene in the script JSON.

## 6. Talking heads and expressive faces (item 3)

Summary from https://sadtalker.ai/open-source-lip-sync-models (retrieved 2026-12-16, a competitor-ish secondary page), https://talking-avatar.dev/alternatives/7-best-wav2lip-alternatives-2026 and https://laptop251.com/which-ai-lip-sync-tool-runs-on-your-pc/; primary READMEs could not be opened:

| Tool | Does | VRAM | License notes |
|---|---|---|---|
| LivePortrait | Animates a still from a **driving video** (not audio); expressive head/eye motion | about 4.5 GB (RTX 3060 test); Windows one-click package exists | Code MIT; **InsightFace models non-commercial** and must be replaced for commercial use |
| MuseTalk 1.5 | Mouth-only lip sync on existing video, 256x256 face region, "30 fps on V100" | 4-7.6 GB | Code MIT; bundled Whisper/VAE/DWPose/S3FD have own terms |
| LatentSync 1.5/1.6 | Sharper mouth dubbing, 512x512 in 1.6 | **8 GB (1.5) / 18 GB (1.6)** | Code Apache-2.0; weights OpenRAIL++; may pull InsightFace |
| SadTalker | Photo + audio to head | 3.2-8.5 GB; CPU 85 min for 11 s | Apache-2.0; code unchanged since 2023-2024; dated look |
| Hallo2/3 | Long portrait video | A100/H100 class; Hallo3 weights 52 GB | MIT code, NC upscaler; Hallo3 builds on CogVideoX (license) |
| EchoMimicV3 | Photo + audio + text to video | 12 GB (Flash) | Apache-2.0; needs Wan2.1 1.3B base |
| InfiniteTalk (MeiGen-AI) | Long audio-driven talking video with body motion | built on Wan2.1-14B; fp8 and `--num_persistent_param_in_dit 0` low-VRAM modes; no figure | Apache-2.0; README dated 2025-08-19, later news 2026-05-21 (https://github.com/MeiGen-AI/InfiniteTalk) |
| Wav2Lip | Old lip sync, 96x96 face | about 10.7 GB | **Non-commercial** (LRS2 data). Do not use |

Verdict: for a stylized/faceless short, skip. If a presenter is wanted, the least-bad free stack is a FLUX.2 klein portrait + MuseTalk or LatentSync 1.5 + Kokoro/Chatterbox audio, accepting 512-px faces upscaled and a "slightly uncanny" look. Treat output quality as unproven until you run your own test clip. Disclose AI avatars; they are also where likeness/platform policy risk is highest.

## 7. TTS and alignment (item 5)

Sources: https://www.cekura.ai/blogs/open-source-tts, https://builderai.tools/blog/open-weight-text-to-speech-models-2026 (July 2026), https://localaimaster.com/blog/best-local-tts-models, https://pypi.org/project/chatterbox-tts/. All secondary except PyPI.

| Model | License (code/weights) | Prosody/emotion | Hardware |
|---|---|---|---|
| Kokoro-82M (current) | Apache-2.0 / Apache-2.0 | Preset voices (28 in the ONNX v1.0 pack: 11 US-F, 9 US-M, 4 UK-F, 4 UK-M), speed control; no emotion tags | CPU fine; ONNX q8 92 MB (https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX-timestamped); `kokoro-js` runs in Node |
| Chatterbox Turbo / Multilingual v3 | MIT / MIT; **audio carries a PerTh watermark** | `[laugh]`, `[cough]` tags (Turbo), `exaggeration` knob | Turbo 350M, GPU recommended, about 4-6 GB; Nano (110M) CPU about 3x real time on 8 cores (cekura). PyPI 0.1.7 released 2026-03-26. One source says the project was "retired Aug 2026"; **conflicting/unverified**, check the repo before depending on it |
| Orpheus 3B | Apache-2.0 tag; Llama-3.2 base may add Llama terms | Emotion tags | 8-12 GB VRAM; llama.cpp route exists; not CPU-practical |
| Qwen3-TTS 0.6B/1.7B | Apache-2.0 | VoiceDesign (describe the voice in text) | 4-8 GB; official examples CUDA-only |
| F5-TTS | MIT code / **CC-BY-NC-4.0 weights** | - | Avoid for monetized output |
| XTTS-v2 | **CPML non-commercial** | - | Avoid |
| OpenAudio/Fish S1-mini | Apache code / **CC-BY-NC-SA** weights | - | Avoid |
| Dia2 | Apache tag, card says "research and educational use" | speaker tags | Ambiguous; avoid |
| Piper | GPL-3.0 (new repo) | none | CPU, low quality |

Recommendation: keep Kokoro as the default (zero-GPU, Apache). Add an optional engine interface so Chatterbox or Qwen3-TTS can be swapped in per script when a GPU is present. Do not expect "emotion" from Kokoro; get drama from script pacing, pauses (insert silence), speed variance per sentence, and sound design instead. Watermark in Chatterbox audio is inaudible but present; mention it in your provenance notes.

Alignment/captions:
- **WhisperX** (https://raw.githubusercontent.com/m-bain/whisperX/v3.8.6/README.md): `pip install whisperx`; CPU supported with `--compute_type int8 --device cpu`; wav2vec2 forced alignment gives word-level times; default alignment models for en/fr/de/es/it. Claim of 70x realtime is GPU/batched. License text not shown on the page (I recall BSD-2 **[unverified]**). Use it on Kokoro output (clean audio) in `--align-only` style: you already have the transcript, so you only need alignment, not recognition.
- Cheaper: Kokoro ONNX "timestamped" variant (https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX-timestamped) apparently exposes timing, but the page does not describe what the timestamps are **[unverified]**; inspect its output before relying on it.
- Montreal Forced Aligner: I did not retrieve its docs; Windows install via conda is the usual route **[unverified]**. No reason to prefer it over WhisperX for English-only short scripts.
- MoneyPrinterTurbo uses TTS-provided timestamps by default (edge) and offers faster-whisper as an alternative (README above): same idea.

## 8. Remotion-only cinematic techniques (item 6)

Your pinned version 4.0.548 has all of the following (versions from docs):
- **Effects library** (`@remotion/effects`, from v4.0.464): includes `blur`, LUT support (`/luts` docs), light leak, noise, etc. (https://www.remotion.dev/docs/effects.md). I could only confirm `blur` and "LUTs" exist from the page I read; check https://remotion.dev/effects for grain/vignette/chromatic aberration availability **[unverified]**.
- **Light leaks**: `lightLeak()` from `@remotion/effects/light-leak`, v4.0.500+, uses WebGL2/WebGPU, drive `progress` from `useCurrentFrame`, use inside `<TransitionSeries.Overlay>` for transitions (https://www.remotion.dev/docs/light-leaks). Caveat: WebGL in the Docker renderer.
- **Motion blur**: `<HtmlInCanvasMotionBlur>` in `@remotion/motion-blur`, `shutterAngle` and `samples`; documented as expensive; preview needs Chrome HTML-in-canvas; `<CameraMotionBlur>` and `<Trail>` are not recommended by the docs (https://www.remotion.dev/docs/motion-blur-guide). Budget 2-4x render time on moving shots.
- **Three.js**: `@remotion/three` `<ThreeCanvas>`, use `angle` GL renderer; video textures via `@remotion/media` `<Video headless>` plus `onVideoFrame` into a `CanvasTexture`; `invalidate()` needed from v4.0.550 (https://www.remotion.dev/docs/videos/as-threejs-texture). Your 4.0.548 sits just below 4.0.550: expect to bump the version if you texture video in Three.
- **Camera language with plain transforms** (no deps, deterministic, fastest to render): slow push-in (1.00 to 1.08 scale over the shot), small handheld drift with `@remotion/noise` (`noise2D` on translate/rotate, amplitude about 0.3-0.8 percent), rack-style focus using blur plus scale, speed ramps through `interpolate` on frame mapping, whip-pan transitions, match cuts between scenes.
- **Look**: color grade via CSS `filter` (contrast/saturate/sepia) or a LUT effect; 2-3 percent animated film grain (pre-baked grain PNG sequence or SVG `feTurbulence` seeded by frame), vignette (radial gradient), letterboxed bars are NOT wanted on vertical, bloom via blurred highlight copy with `mix-blend-mode: screen`. Keep grain deterministic (seed = frame) so renders are repeatable.
- **Lottie** (`@remotion/lottie`) and **Rive** (`@remotion/rive`) exist for vector animation overlays; free Lottie files have per-file licenses, check each. I did not verify the current Rive packaging **[unverified]**.
- **Kinetic typography**: Remotion's captions packages plus your own spring-based word reveals. For TikTok-style highlighted captions, MoneyPrinterTurbo, short-video-maker and OpenMontage all do word-level caption timing from Whisper/TTS (see section 9).
- **Remotion license**: Free License covers individuals and companies of up to 3 people; larger orgs need a Company License (https://www.remotion.dev/docs/license/pricing.md, retrieved 2026-12-17). Fine for a solo creator; revisit if the project becomes a company.

Why this tier first: it changes every video, costs CPU time only, has no model licenses, and addresses the most visible "flat cartoon / slideshow" problem (static framing, no grain, no motion blur, no light).

## 9. Prior art (item 7)

| Project | Visuals | Takeaways | License / activity |
|---|---|---|---|
| MoneyPrinterTurbo | LLM-derived keywords then Pexels/Pixabay/Coverr stock; optional own media; edge-TTS subtitle timing or faster-whisper; TTS options include Kokoro, Chatterbox | Stock-first pipelines are the robust baseline; min spec "4 cores, 4 GB RAM, no GPU". Quality complaint in the wild: clips often loosely related to narration | License not named on README page; 120.4k stars, last push 2026-09-04 (https://pixo.video/blog/open-source-ai-video-pipelines, retrieved 2026-12-16) |
| short-video-maker (gyoridavid) | Kokoro narration, Whisper captions, Pexels background, **Remotion** composition | Same stack as yours; useful for caption styling and Docker packaging; Windows unsupported (Docker only) | MIT; v1.3.0 README (https://unpkg.com/short-video-maker@1.3.0/README.md) |
| ShortGPT | Pexels + Bing images, EdgeTTS/ElevenLabs, engines per format | Engine-per-format design; older | License not stated on the page I read; **[unverified]** activity |
| OpenMontage | Agent-driven; Remotion or HTML/GSAP; free stock (Pexels/Pixabay/Unsplash keyed; Archive.org/NASA/Commons keyless); CLIP-searchable corpus for documentary montage; optional local Wan/Hunyuan/LTX/CogVideo; Piper offline TTS | Best architecture ideas: scored provider selection, provenance/decision audit trail, resumable checkpoints with approval gates, pre-compose validation and post-render review with ffprobe/frame sampling, "slideshow risk" scoring | **AGPL-3.0**: read, do not copy code; 56.1k stars, last push 2026-08-22 (pixo; README https://raw.githubusercontent.com/OpenMontageInc/OpenMontage/main/README.md) |
| Others named in sources | ViMax (HKU) multi-agent, Pixelle-Video | Not evaluated | - |

Lessons (pixo and READMEs): orchestration and review gates matter more than the choice of generator; one-click full automation often is not publishable because pacing, sync and consistency break; some projects go stale, so keep your own pipeline thin and engine-swappable.

## 10. Recommended adoption order (cheapest and highest impact first)

Principles for all steps: offline-first (all network calls are in a separate, optional `fetch-assets` stage that writes to a gitignored cache; the render stage reads only local files); never auto-publish; no weights or media in git (add `.gitignore` entries for `assets-cache/`, `models/`, `*.gguf`, `*.safetensors`, `*.mp4`, `*.wav` above a small size, plus a pre-commit size guard); every external asset gets a record in a `provenance.json` (source URL, license, author, date, SHA-256, model name/seed for generated media).

1. **Cinematic Remotion layer (days, CPU only).** Add a `Shot` wrapper with named camera presets (push-in, drift, pull-out, whip), seeded handheld noise, grain, vignette, grade/LUT, optional light-leak between scenes, optional motion blur on fast moves (time it first). Replace static SVG poses with layered parallax in the same wrapper. Acceptance test: render a 20 s sample and compare render time before/after; set a per-video budget.
2. **Stock-footage asset provider (1-3 days).** TS module: `search(sceneText) -> candidates`, keyword variants, Pexels first (best vertical support, simple limits), Pixabay fallback, Coverr optional, public-domain NASA/Archive.org for specific topics. Cache downloads, log provenance, add scene-level manual override. Add CLIP re-ranking as step 2 of this item only if keyword selection disappoints. Include credits text in the output metadata.
3. **Local stills + depth parallax (3-5 days).** A separate optional CLI stage: generate backgrounds/character poses with Z-Image-Turbo or FLUX.2 klein 4B through ComfyUI's HTTP API (or stable-diffusion.cpp-style CLI; not verified for these models), compute Depth Anything V2 **Small** depth maps, write `scene-001.png` + `scene-001.depth.png` to the cache. Remotion renders them as a displaced plane or 3-5 layers with the camera presets from step 1. Keep a character reference sheet outside git. Expect 15-20 s per image on 8 GB, minutes more for batches.
4. **Optional TTS engine switch (1-2 days).** Keep Kokoro; add an engine interface and a Chatterbox Turbo or Qwen3-TTS adapter for machines with a GPU. Add WhisperX alignment (CPU int8) or confirm Kokoro timestamps for caption timing. Write pacing controls into the script schema (pause, speed, emphasis).
5. **Hero-shot image-to-video (only with 12 GB+ GPU).** Wan 2.2 A14B Q4 GGUF + 4-step LoRA via ComfyUI: 2-4 s clips from the stills of step 3, then upscale to 1080 wide; use as 1 in 4 shots, with stills/stock for the rest. Budget about 5 min per clip on a 3060-class card (single-run figure). Measure on the owner's actual GPU before promising anything.
6. **Defer or skip:** talking heads (revisit only if the format needs a presenter), LTX-2.x (revisit when 16 GB+ GPU and the license/labeling are acceptable), HunyuanVideo, CogVideoX, Mochi, SVD, DepthFlow in production (AGPL).

Hardware decision tree for the owner:
- No GPU or under 6 GB: steps 1, 2 and Kokoro only. Stills are possible only via slow CPU paths I could not verify. Stock plus Remotion polish is the whole plan, and it is a good plan.
- 8 GB NVIDIA: steps 1-4. Z-Image-Turbo Q4/FP8 stills at about 15-20 s each. Wan 5B/14B-rapid short clips are experimental.
- 12 GB: add step 5 at 480p-class, 2-4 s.
- 16-24 GB: LTX/Wan at 720p; still plan for 1-5 min per clip and upscaling.

Quick self-check script suggestion (not implemented): `scripts/hw-check` printing GPU, VRAM, RAM, free disk, and which tiers are usable, so the pipeline picks providers automatically.

## 11. Open questions and things I could not verify

- Last-commit dates for all repos (GitHub API and repo pages not reachable here); release dates given where found.
- InsightFace license text, and whether any current LivePortrait/PuLID builds ship commercial-clean face detectors.
- Pexels and Pixabay full license pages (API pages read; content license summaries partly from memory).
- NASA API keyless status, Internet Archive and Wikimedia API terms and rate limits (pages failed or were not retrieved).
- Wan 2.5-2.7 licensing; Chatterbox maintenance status; Kokoro timestamp semantics; MFA docs; Depth Anything 3 license; Real-ESRGAN/RIFE license and speed; Remotion grain/vignette effect names; WebGL performance in the Docker renderer without a GPU.
- All per-clip timings are single reports from blogs, not reproducible benchmarks. Measure on the real machine.

## 12. Source index (all retrieved 2026-12-15 to 2026-12-17 unless noted)

Video models: https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B, https://huggingface.co/Lightricks/LTX-2.5, https://static.lightricks.com/legal/ltx-2-open-weights-license-0.X.pdf, https://huggingface.co/agosh/LTX-2.5-Comfy-GGUF, https://www.nvidia.com/en-gb/geforce/news/rtx-ai-video-generation-guide, https://insiderllm.com/guides/local-ai-video-generation/, https://lilting.ch/en/articles/wan22-comfyui-rtx4060-i2v, https://dev.to/jovan_chan_9500711396d4e6/wan-21-22-and-27-for-local-ai-video-generation-which-gpu-can-actually-run-it-2026-guide-12ka, https://builderai.tools/blog/best-open-source-video-generation-stack-2026, https://reapi.ai/blog/best-open-source-ai-video-models-local-gpu-2026, https://techiehub.blog/best-open-source-ai-video-generator/, https://huggingface.co/stabilityai/stable-video-diffusion-img2vid-xt/blob/main/README.md.
Images/depth: https://invideo.io/blog/open-source-image-models-licenses/, https://venturebeat.com/technology/black-forest-labs-launches-open-source-flux-2-klein-to-generate-ai-images-in, https://runaihome.com/blog/z-image-turbo-16gb-vram-home-lab-image-gen-2026/, https://localaimaster.com/blog/local-image-model-licenses-commercial-use, https://raw.githubusercontent.com/DepthAnything/Depth-Anything-V2/main/README.md, https://pypi.org/project/depthflow/, https://docs.comfy.org/development/comfyui-server/api-examples.md.
Talking heads: https://sadtalker.ai/open-source-lip-sync-models, https://talking-avatar.dev/alternatives/7-best-wav2lip-alternatives-2026, https://laptop251.com/which-ai-lip-sync-tool-runs-on-your-pc/, https://tomodahinata.com/en/blog/ai-lip-sync-talking-head-model-selection-guide-2026, https://github.com/MeiGen-AI/InfiniteTalk.
Stock: https://www.pexels.com/api/documentation/?language=javascript, https://help.pexels.com/hc/en-us/articles/900005852323, https://pixabay.com/api/docs/, https://coverr.co/license, https://coverr.co/api/docs/, https://www.nasa.gov/multimedia/guidelines/index.html, https://github.com/josephrocca/openai-clip-js.
TTS/alignment: https://www.cekura.ai/blogs/open-source-tts, https://builderai.tools/blog/open-weight-text-to-speech-models-2026, https://localaimaster.com/blog/best-local-tts-models, https://pypi.org/project/chatterbox-tts/, https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX-timestamped, https://raw.githubusercontent.com/m-bain/whisperX/v3.8.6/README.md.
Remotion: https://www.remotion.dev/docs/three, https://www.remotion.dev/docs/videos/as-threejs-texture, https://www.remotion.dev/docs/light-leaks, https://www.remotion.dev/docs/motion-blur-guide, https://www.remotion.dev/docs/effects.md, https://www.remotion.dev/docs/license/pricing.md.
Prior art: https://www.github.com/harry0703/MoneyPrinterTurbo/blob/main/README-en.md, https://unpkg.com/short-video-maker@1.3.0/README.md, https://raw.githubusercontent.com/OpenMontageInc/OpenMontage/main/README.md, https://docsearch.algolia.com/mcp/docs/repo/rayventura/shortgpt, https://pixo.video/blog/open-source-ai-video-pipelines.
