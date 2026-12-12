# Hand-edited reference short rubric

This repo does not store a binary MP4. `packages/media-production-tool/src/reference.test.ts` renders a **10 second** 540×960 preview (slow-push-in → dissolve → static) and probes duration ±250ms.

Score a local playthrough of that file (or a final 1080×1920 from the same manifest) against:

1. Duration is 10s ±250ms; picture is 9:16.
2. Hook overlay is readable in the first second.
3. Dissolve does not shorten the show (two 5s scenes still total 10s).
4. Captions stay in the safe area and match the spoken words.
5. Audio is not silent and is not clipping.
6. Dual-decoder QC (FFmpeg decode + ffprobe) passes.
