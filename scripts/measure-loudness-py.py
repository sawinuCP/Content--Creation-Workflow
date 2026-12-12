#!/usr/bin/env python3
import subprocess
import os
import sys

repo = r"C:\MIHA\Content Creation Workflow"
ffmpeg = r"C:\ffmpeg\bin\ffmpeg.exe"
audit_dir = os.path.join(repo, "docs", "AUDIT_EVIDENCE")
v9_dir = os.path.join(audit_dir, "v9")

os.makedirs(v9_dir, exist_ok=True)

def run_ebur128(audio_file):
    """Run FFmpeg ebur128 with peak=true and return raw output."""
    wav_file = os.path.join(v9_dir, os.path.basename(audio_file))
    # Convert to wav if needed, or use directly
    out_file = os.path.join(v9_dir, "ebur128-" + os.path.basename(audio_file).replace(".", "-") + ".txt")
    
    cmd = [
        ffmpeg,
        "-i", audio_file,
        "-af", "ebur128=peak=true",
        "-f", "null",
        "-"
    ]
    try:
        result = subprocess.run(cmd, capture_output=True, text=True, cwd=repo, timeout=30)
        with open(out_file, "w") as f:
            f.write("STDOUT:\n" + result.stdout)
            f.write("STDERR:\n" + result.stderr)
        return result.stdout, result.stderr
    except Exception as e:
        with open(out_file, "w") as f:
            f.write(f"Error: {e}")
        return "", str(e)

# Generate a 1kHz sine wave test tone (1 second)
print("Generating 1kHz test tone...")
tone_cmd = [
    ffmpeg,
    "-f", "lavfi",
    "-i", "sine=frequency=1000:duration=1",
    "-ar", "44100",
    "-ac", "1",
    "-c:a", "pcm_s16le",
    os.path.join(v9_dir, "test-tone-1khz.wav")
]
subprocess.run(tone_cmd, cwd=repo, timeout=15, capture_output=True)

print("Measuring 1kHz test tone with ebur128 peak=true...")
stdout, stderr = run_ebur128(os.path.join(v9_dir, "test-tone-1khz.wav"))
print("=== STDOUT ===")
print(stdout)
print("=== STDERR ===")
print(stderr)

# Generate silence (black frame + audio)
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
subprocess.run(silence_cmd, cwd=repo, timeout=15, capture_output=True)

print("Measuring silence with ebur128 peak=true...")
stdout2, stderr2 = run_ebur128(os.path.join(v9_dir, "test-silence.wav"))
print("=== STDOUT ===")
print(stdout2)
print("=== STDERR ===")
print(stderr2)