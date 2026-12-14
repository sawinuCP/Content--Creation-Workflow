#!/usr/bin/env python3
"""Render the five episode sound cues with Earshot (CPU, no model, no network).

Install once (outside the repo's node tooling):
    python -m venv .venv-earshot
    .venv-earshot\\Scripts\\pip install "earshot @ git+https://github.com/Leonxlnx/earshot"
Run:
    python scripts/make-sfx.py            (uses .venv-earshot if present, else earshot on PATH)
Writes out/sfx/<cue>.wav and out/sfx/manifest.json. Fixed design ids and --seed 1
make the result repeatable.
"""
import json
import os
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "out", "sfx")
# cue name (kit CUE_NAMES) -> Earshot catalogue design id
DESIGNS = {
    "pop": "pop/mouth",
    "whoosh": "whoosh/airy",
    "ping": "notify/single",
    "record-scratch": "record/scratch",
    "paper": "paper/rip",
}


def find_earshot():
    for rel in (".venv-earshot/Scripts/earshot.exe", ".venv-earshot/bin/earshot"):
        p = os.path.join(ROOT, rel)
        if os.path.exists(p):
            return p
    return shutil.which("earshot")


def main():
    exe = find_earshot()
    if not exe:
        print("earshot not found. See the install lines at the top of this file.", file=sys.stderr)
        return 1
    os.makedirs(OUT, exist_ok=True)
    manifest = {"tool": "earshot", "seed": 1, "cues": {}}
    for cue, design in DESIGNS.items():
        path = os.path.join(OUT, f"{cue}.wav")
        run = subprocess.run([exe, "make", "--sound", design, "--seed", "1", "-o", path], capture_output=True, text=True)
        if run.returncode != 0 or not os.path.exists(path):
            print(f"FAILED {cue} ({design}): {run.stderr.strip()}", file=sys.stderr)
            return 1
        manifest["cues"][cue] = {"design": design, "file": os.path.relpath(path, ROOT).replace("\\", "/"), "report": (run.stdout.strip().splitlines() or [""])[0]}
        print(f"ok {cue}: {manifest['cues'][cue]['report']}")
    with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    return 0


if __name__ == "__main__":
    sys.exit(main())
