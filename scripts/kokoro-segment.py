#!/usr/bin/env python3
"""Synthesize the episode-D narration one sentence at a time with Kokoro.

Writes out/segments/sentence-NN.wav, out/segments/manifest.json and the
concatenated out/narration-seg.wav with a fixed 180 ms gap. Sentence lengths
are exact, which is what timing.ts needs; Kokoro still supplies no word times.
"""

import hashlib
import importlib.metadata
import json
import os
import wave

import numpy as np
from kokoro_onnx import Kokoro

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL = os.path.join(ROOT, "models", "kokoro", "kokoro-v1.0.onnx")
VOICES = os.path.join(ROOT, "models", "kokoro", "voices-v1.0.bin")
SEGMENTS = os.path.join(ROOT, "out", "segments")
OUTPUT = os.path.join(ROOT, "out", "narration-seg.wav")
MANIFEST = os.path.join(SEGMENTS, "manifest.json")
VOICE = "af_sarah"
SPEED = 1.0
GAP_MS = 180

INPUT = os.path.join(ROOT, "out", "narration-input.json")


def load_input():
    """Sentences come from `npx tsx scripts/prepare-narration.ts [--episode <dir>]` (script beats + pronunciation overrides)."""
    if not os.path.exists(INPUT):
        raise SystemExit("out/narration-input.json is missing. Run: npx tsx scripts/prepare-narration.ts")
    with open(INPUT, encoding="utf-8") as f:
        data = json.load(f)
    if not data.get("sentences"):
        raise SystemExit("narration-input.json has no sentences")
    return data


def trim_silence(audio, sample_rate, guard_sec=0.02):
    """Trim leading/trailing silence so a sentence starts at its acoustic onset."""
    peak = float(np.max(np.abs(audio))) if len(audio) else 0.0
    if peak <= 0:
        return audio
    threshold = max(peak * 0.02, 10.0 / 32768.0)
    loud = np.flatnonzero(np.abs(audio) >= threshold)
    if len(loud) == 0:
        return audio
    guard = int(guard_sec * sample_rate)
    start = max(0, int(loud[0]) - guard)
    end = min(len(audio), int(loud[-1]) + guard + 1)
    trimmed = audio[start:end]
    return trimmed if len(trimmed) >= int(0.1 * sample_rate) else audio


def write_wav(path, audio, sample_rate):
    pcm = np.clip(audio, -1.0, 1.0)
    pcm16 = (pcm * 32767.0).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sample_rate)
        w.writeframes(pcm16.tobytes())


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    if not os.path.exists(MODEL) or not os.path.exists(VOICES):
        raise SystemExit("Kokoro model files are missing")
    os.makedirs(SEGMENTS, exist_ok=True)
    narration = load_input()
    INPUT_SPEED = float(narration.get("speed", 1.0))
    sentences = narration["sentences"]
    kokoro = Kokoro(MODEL, VOICES)
    available = set(kokoro.get_voices())
    if VOICE not in available:
        raise SystemExit(f"voice {VOICE} is not available")

    entries = []
    chunks = []
    sample_rate = None
    for index, item in enumerate(sentences, start=1):
        sentence = item["text"]
        audio, sr = kokoro.create(item["synthText"], voice=VOICE, speed=float(INPUT_SPEED), lang="en-us")
        if sample_rate is None:
            sample_rate = sr
        elif sr != sample_rate:
            raise SystemExit("Kokoro returned a different sample rate")
        raw = len(audio) / sr
        audio = trim_silence(audio, sr)
        path = os.path.join(SEGMENTS, f"sentence-{index:02d}.wav")
        write_wav(path, audio, sr)
        seconds = len(audio) / sr
        print(f"sentence {index:02d} seconds={seconds:.3f} (trimmed {raw - seconds:.3f}) text={sentence[:50]}")
        entries.append(
            {
                "index": index - 1,
                "file": os.path.relpath(path, ROOT).replace("\\", "/"),
                "text": sentence,
                "synthText": item["synthText"],
                "startSec": round(sum(e["seconds"] for e in entries) + (index - 1) * GAP_MS / 1000, 6),
                "seconds": round(seconds, 6),
                "sha256": sha256(path),
            }
        )
        chunks.append(np.clip(audio, -1.0, 1.0).astype(np.float32))
        print(f"sentence {index:02d} seconds={seconds:.3f} text={sentence[:60]}")

    gap = np.zeros(int(GAP_MS / 1000 * sample_rate), dtype=np.float32)
    joined = []
    for i, chunk in enumerate(chunks):
        joined.append(chunk)
        if i < len(chunks) - 1:
            joined.append(gap)
    audio = np.concatenate(joined)
    # Keep a little silence after the last word so the video does not stop on the final syllable.
    TAIL_SEC = float(os.environ.get("NARRATION_TAIL_SEC", "1.2"))
    audio = np.concatenate([audio, np.zeros(int(TAIL_SEC * sample_rate), dtype=np.float32)])
    write_wav(OUTPUT, audio, sample_rate)

    manifest = {
        "episodeId": narration["episodeId"],
        "scriptSha256": narration["scriptSha256"],
        "engine": "kokoro-onnx",
        "engineVersion": importlib.metadata.version("kokoro-onnx"),
        "voice": VOICE,
        "speed": INPUT_SPEED,
        "sampleRate": sample_rate,
        "gapMs": GAP_MS,
        "tailSec": TAIL_SEC,
        "sentences": entries,
        "output": os.path.relpath(OUTPUT, ROOT).replace("\\", "/"),
        "durationSec": round(len(audio) / sample_rate, 6),
        "outputSha256": sha256(OUTPUT),
    }
    with open(MANIFEST, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
        f.write("\n")
    print(f"sentences={len(entries)} sampleRate={sample_rate} gapMs={GAP_MS}")
    print(f"wrote {OUTPUT} duration={manifest['durationSec']:.3f}s")
    print(f"wrote {MANIFEST}")


if __name__ == "__main__":
    main()
