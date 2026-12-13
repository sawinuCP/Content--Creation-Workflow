#!/usr/bin/env python3
"""Step 2: four 15 s US-English Kokoro voice samples with measured loudness.

Writes out/voice-samples/voice_1..4.wav and index.md (voice, gender, LUFS).
"""

import importlib.metadata
import json
import os
import re
import subprocess
import wave

import numpy as np
from kokoro_onnx import Kokoro

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL = os.path.join(ROOT, "models", "kokoro", "kokoro-v1.0.onnx")
VOICES = os.path.join(ROOT, "models", "kokoro", "voices-v1.0.bin")
OUT = os.path.join(ROOT, "out", "voice-samples")

# US English voices only: af_* female, am_* male.
SAMPLES = [
    ("voice_1.wav", "af_heart", "female"),
    ("voice_2.wav", "af_sarah", "female"),
    ("voice_3.wav", "am_michael", "male"),
    ("voice_4.wav", "am_adam", "male"),
]

TEXT = (
    "Employers attributed almost twenty-one thousand job cuts to AI last month. "
    "Sounds like the robots are winning. But total layoffs actually dropped forty-one "
    "percent from a year ago. So what gives?"
)


def write_wav(path, audio, sample_rate):
    pcm = np.clip(audio, -1.0, 1.0)
    pcm16 = (pcm * 32767.0).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sample_rate)
        w.writeframes(pcm16.tobytes())


def to_15s(audio, sample_rate):
    target = int(15 * sample_rate)
    if len(audio) >= target:
        return audio[:target]
    return np.concatenate([audio, np.zeros(target - len(audio), dtype=audio.dtype)])


def loudness(path):
    p = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", path,
         "-af", "ebur128=peak=true", "-f", "null", "-"],
        cwd=ROOT, capture_output=True, text=True,
    )
    i = re.findall(r"I:\s*(-?\d+(?:\.\d+)?)\s*LUFS", p.stderr)
    peak = re.findall(r"Peak:\s*(-?\d+(?:\.\d+)?)\s*dBFS", p.stderr)
    if not i or not peak:
        raise SystemExit(f"could not measure {path}")
    return float(i[-1]), float(peak[-1])


def main():
    if not os.path.exists(MODEL) or not os.path.exists(VOICES):
        raise SystemExit("Kokoro model files are missing")
    os.makedirs(OUT, exist_ok=True)
    for name in ("index.txt",):
        stale = os.path.join(OUT, name)
        if os.path.exists(stale):
            os.remove(stale)

    print(f"engine=kokoro-onnx version={importlib.metadata.version('kokoro-onnx')}")
    kokoro = Kokoro(MODEL, VOICES)
    available = set(kokoro.get_voices())

    rows = []
    for filename, voice, gender in SAMPLES:
        if voice not in available:
            raise SystemExit(f"voice {voice} is not in voices-v1.0.bin")
        audio, sr = kokoro.create(TEXT, voice=voice, speed=1.0, lang="en-us")
        sample = to_15s(audio, sr)
        path = os.path.join(OUT, filename)
        write_wav(path, sample, sr)
        lufs, peak = loudness(path)
        seconds = len(sample) / sr
        rows.append((filename, voice, gender, seconds, lufs, peak))
        print(f"wrote {filename} voice={voice} gender={gender} seconds={seconds:.3f} "
              f"lufs={lufs:.1f} truePeakDbfs={peak:.1f}")

    lines = [
        "# Kokoro voice samples (US English)",
        "",
        f"Engine: kokoro-onnx {importlib.metadata.version('kokoro-onnx')}  ",
        "Model: models/kokoro/kokoro-v1.0.onnx (git-ignored)  ",
        "Text: the first three sentences of the episode-D narration, 15 s trimmed  ",
        "Loudness: ffmpeg ebur128=peak=true, integrated LUFS / true peak dBFS",
        "",
        "| File | Voice | Gender | Seconds | LUFS | True peak (dBFS) |",
        "| --- | --- | --- | ---: | ---: | ---: |",
    ]
    for filename, voice, gender, seconds, lufs, peak in rows:
        lines.append(f"| {filename} | {voice} | {gender} | {seconds:.3f} | {lufs:.1f} | {peak:.1f} |")
    lines.append("")
    with open(os.path.join(OUT, "index.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"wrote {os.path.join(OUT, 'index.md')}")


if __name__ == "__main__":
    main()
