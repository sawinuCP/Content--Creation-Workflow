#!/usr/bin/env python3
"""Generate episode D narration with Kokoro (kokoro-onnx) plus four 15 s voice samples.

Writes:
  out/narration-episode-d.wav
  out/narration-source.json
  out/voice-samples/voice_1..4.wav + index.txt

The model files live in models/kokoro/ (git-ignored) and are downloaded from
https://github.com/thewh1teagle/kokoro-onnx/releases (tag model-files-v1.0).
"""

import hashlib
import importlib.metadata
import json
import os
import time
import wave

import numpy as np
from kokoro_onnx import Kokoro

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL = os.path.join(ROOT, "models", "kokoro", "kokoro-v1.0.onnx")
VOICES = os.path.join(ROOT, "models", "kokoro", "voices-v1.0.bin")
OUT = os.path.join(ROOT, "out")
SAMPLES = os.path.join(OUT, "voice-samples")

TEXT = (
    "Employers attributed almost twenty-one thousand job cuts to AI last month. "
    "Sounds like the robots are winning. But total layoffs actually dropped forty-one "
    "percent from a year ago. So what gives? In one survey, fifty-nine percent of HR "
    "leaders admitted they overstated AI's role. Because 'the algorithm did it' sounds "
    "better than 'we over-hired.' Still, new grads feel it. Recent graduates face "
    "five-point-six percent unemployment, versus four-point-one overall. So AI may matter "
    "for hiring, but the label isn't the same as the cause. Next time you see an AI "
    "layoff number, ask who's counting, and what they're selling. What's the vaguest "
    "layoff reason you've heard?"
)

SAMPLE_VOICES = ["af_sarah", "am_michael", "bf_emma", "bm_george"]


def sha256(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def write_wav(path: str, audio: np.ndarray, sample_rate: int) -> None:
    pcm = np.clip(audio, -1.0, 1.0)
    pcm16 = (pcm * 32767.0).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sample_rate)
        w.writeframes(pcm16.tobytes())


def to_15s(audio: np.ndarray, sample_rate: int) -> np.ndarray:
    target = int(15 * sample_rate)
    if len(audio) >= target:
        return audio[:target]
    return np.concatenate([audio, np.zeros(target - len(audio), dtype=audio.dtype)])


def main() -> None:
    if not os.path.exists(MODEL) or not os.path.exists(VOICES):
        raise SystemExit(f"Missing model files in {os.path.dirname(MODEL)}")
    os.makedirs(SAMPLES, exist_ok=True)

    print(f"engine=kokoro-onnx version={importlib.metadata.version('kokoro-onnx')}")
    print(f"model={MODEL} sha256={sha256(MODEL)}")
    print(f"voices={VOICES} sha256={sha256(VOICES)}")

    t0 = time.time()
    kokoro = Kokoro(MODEL, VOICES)
    voices = list(getattr(kokoro, "get_voices", lambda: [])())
    voice = "af_sarah" if "af_sarah" in voices else (voices[0] if voices else "af_sarah")

    t1 = time.time()
    audio, sample_rate = kokoro.create(TEXT, voice=voice, speed=1.0, lang="en-us")
    gen_seconds = time.time() - t1
    duration = len(audio) / sample_rate
    wav_path = os.path.join(OUT, "narration-episode-d.wav")
    write_wav(wav_path, audio, sample_rate)

    source = {
        "engine": "kokoro-onnx",
        "engineVersion": importlib.metadata.version("kokoro-onnx"),
        "status": "real",
        "command": "python scripts/kokoro-narrate.py",
        "voice": voice,
        "sampleRate": sample_rate,
        "durationSec": round(duration, 3),
        "realTimeFactor": round(gen_seconds / duration, 4) if duration else None,
        "model": {
            "path": "models/kokoro/kokoro-v1.0.onnx",
            "sha256": sha256(MODEL),
            "sourceUrl": "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx",
        },
        "voices": {
            "path": "models/kokoro/voices-v1.0.bin",
            "sha256": sha256(VOICES),
            "sourceUrl": "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin",
        },
        "text": TEXT,
    }
    with open(os.path.join(OUT, "narration-source.json"), "w", encoding="utf-8") as f:
        json.dump(source, f, indent=2)
        f.write("\n")

    print(f"available_voices={','.join(voices)}")
    print(f"wrote {wav_path} duration={duration:.3f}s sample_rate={sample_rate}hz")
    print(f"generation_seconds={gen_seconds:.2f} real_time_factor={source['realTimeFactor']}")
    print(f"load_seconds={t1 - t0:.2f}")

    index_lines = [
        f"engine=kokoro-onnx version={source['engineVersion']}",
        f"model_sha256={source['model']['sha256']}",
        f"voices_sha256={source['voices']['sha256']}",
        "sample,voice,seconds,text",
    ]
    for i, sample_voice in enumerate(SAMPLE_VOICES, start=1):
        v = sample_voice if sample_voice in voices else voice
        t = time.time()
        sample_audio, sr = kokoro.create(TEXT, voice=v, speed=1.0, lang="en-us")
        sample = to_15s(sample_audio, sr)
        path = os.path.join(SAMPLES, f"voice_{i}.wav")
        write_wav(path, sample, sr)
        index_lines.append(f"voice_{i}.wav,{v},{len(sample) / sr:.3f},{TEXT[:40]}")
        print(f"wrote {path} voice={v} duration={len(sample) / sr:.3f}s create_seconds={time.time() - t:.2f}")

    with open(os.path.join(SAMPLES, "index.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(index_lines) + "\n")
    print(f"wrote {os.path.join(SAMPLES, 'index.txt')}")


if __name__ == "__main__":
    main()
