#!/usr/bin/env python3
import subprocess
import os
import sys

repo = r"C:\MIHA\Content Creation Workflow"
ffmpeg = r"C:\ffmpeg\bin\ffmpeg.exe"
audit_dir = os.path.join(repo, "docs", "AUDIT_EVIDENCE")
v9_dir = os.path.join(audit_dir, "v9")

os.makedirs(v9_dir, exist_ok=True)

# Generate 1kHz test tone (1 second)
print("Generating 1kHz test tone...")
tone_cmd = [
    ffmpeg,
    "-f", "lavfi",
    "-i", "sine=frequency=1000:duration=1",
    "-ar", "44100",
    "-ac", "1",
    "-c:a", "pcm_s16le",
    os.path.join(v9_dir, "test-tone.wav")
]
r = subprocess.run(tone_cmd, cwd=repo, capture_output=True, text=True, timeout=15)
print("Generate stderr:", r.stderr[:200] if r.stderr else "none")

# Check if file exists
tone_file = os.path.join(v9_dir, "test-tone.wav")
print("Tone file exists:", os.path.exists(tone_file))

# Measure with ebur128 peak=true
if os.path.exists(tone_file):
    print("\nMeasuring 1kHz test tone with ebur128 peak=true...")
    cmd = [
        ffmpeg,
        "-i", tone_file,
        "-af", "ebur128=peak=true",
        "-f", "null",
        "-"
    ]
    result = subprocess.run(cmd, cwd=repo, capture_output=True, text=True, timeout=30)
    print("=== STDOUT ===")
    print(result.stdout)
    print("=== STDERR (first 500 chars) ===")
    print(result.stderr[:500] if result.stderr else "none")
else:
    print("Tone file not found, cannot measure")

# Generate silence test
print("\nGenerating silence test tone...")
silence_cmd = [
    ffmpeg,
    "-f", "lavfi",
    "-i", "color=black:d=1",
    "-ar", "44100",
    "-ac", "1",
    "-c:a", "pcm_s16le",
    os.path.join(v9_dir, "test-silence.wav")
]
r2 = subprocess.run(silence_cmd, cwd=repo, capture_output=True, text=True, timeout=15)
print("Silence generate stderr:", r2.stderr[:200] if r2.stderr else "none")

silence_file = os.path.join(v9_dir, "test-silence.wav")
if os.path.exists(silence_file):
    print("\nMeasuring silence with ebur128 peak=true...")
    cmd2 = [
        ffmpeg,
        "-i", silence_file,
        "-af", "ebur128=peak=true",
        "-f", "null",
        "-"
    ]
    result2 = subprocess.run(cmd2, cwd=repo, capture_output=True, text=True, timeout=30)
    print("=== STDOUT ===")
    print(result2.stdout)
    print("=== STDERR (first 500 chars) ===")
    print(result2.stderr[:500] if result2.stderr else "none")
else:
    print("Silence file not found, cannot measure")