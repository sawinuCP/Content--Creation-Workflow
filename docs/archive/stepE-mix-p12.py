#!/usr/bin/env python3
"""Build the Step E audible mix from config/audio.json and measure it.

Inputs (placeholders are clearly labelled in out/mix-index.txt):
  out/narration-episode-d.wav   real Kokoro narration (Step D)
  out/music-bed.wav             placeholder: 220 Hz sine, full narration length
  out/sfx.wav                   placeholder: three 1200 Hz pings

Output:
  out/mix-final.wav             ducked, loudness-normalised mix
  out/mix-index.txt             config, commands, measurements
"""

import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def run(args, check=True):
    p = subprocess.run(args, capture_output=True, text=True, cwd=ROOT)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(args))
        print(p.stdout)
        print(p.stderr)
        raise SystemExit(p.returncode)
    return p


def probe_duration(path):
    p = run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
             "-of", "default=noprint_wrappers=1:nokey=1", path])
    return float(p.stdout.strip())


def ebur128(path):
    p = run(["ffmpeg", "-hide_banner", "-nostats", "-i", path,
             "-af", "ebur128=peak=true", "-f", "null", "-"])
    text = p.stderr
    # The summary lines are last; progress lines also contain "I:"/"LRA:".
    i_matches = re.findall(r"I:\s*(-?\d+(?:\.\d+)?)\s*LUFS", text)
    peak_matches = re.findall(r"Peak:\s*(-?\d+(?:\.\d+)?)\s*dBFS", text)
    lra_matches = re.findall(r"LRA:\s*(-?\d+(?:\.\d+)?)\s*LU", text)
    return {
        "integratedLufs": float(i_matches[-1]) if i_matches else None,
        "truePeakDbfs": float(peak_matches[-1]) if peak_matches else None,
        "lra": float(lra_matches[-1]) if lra_matches else None,
    }


def loudnorm_measure(path, target_i, target_tp):
    p = run(["ffmpeg", "-hide_banner", "-nostats", "-i", path,
             "-af", f"loudnorm=I={target_i}:TP={target_tp}:LRA=11:print_format=json",
             "-f", "null", "-"])
    text = p.stderr
    start = text.rfind("{")
    end = text.rfind("}")
    if start == -1 or end == -1:
        raise SystemExit("could not parse loudnorm JSON")
    return json.loads(text[start:end + 1])


def main():
    cfg = json.load(open(os.path.join(ROOT, "config", "audio.json"), encoding="utf-8"))
    narration = os.path.join(ROOT, "out", "narration-episode-d.wav")
    music = os.path.join(ROOT, "out", "music-bed.wav")
    sfx = os.path.join(ROOT, "out", "sfx.wav")
    mixed = os.path.join(ROOT, "out", "mixed.wav")
    final = os.path.join(ROOT, "out", "mix-final.wav")

    if not os.path.exists(narration):
        raise SystemExit(f"missing narration: {narration}")
    dur = probe_duration(narration)
    dur_s = f"{dur:.6f}"
    print(f"narration={narration} duration={dur_s}s")

    # Placeholder music bed: 220 Hz sine for the full narration length.
    run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
         "-f", "lavfi", "-i", f"sine=frequency=220:sample_rate=48000:duration={dur_s}",
         "-c:a", "pcm_s16le", music])

    # Placeholder SFX: three 1200 Hz pings (0.2 s, 10 s, 20 s), padded to length.
    run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
         "-f", "lavfi", "-i", "sine=frequency=1200:sample_rate=48000:duration=0.15",
         "-filter_complex",
         f"[0:a]asplit=3[a][b][c];[a]adelay=200|200[x];[b]adelay=10000|10000[y];"
         f"[c]adelay=20000|20000[z];[x][y][z]amix=inputs=3:duration=longest,"
         f"apad=whole_dur={dur_s}[out]",
         "-map", "[out]", "-c:a", "pcm_s16le", sfx])

    music_gain = 10 ** (cfg["musicLevelDb"] / 20)
    sfx_gain = 10 ** (cfg["sfxLevelDb"] / 20)
    duck_ratio = max(1.5, 10 ** (cfg["musicDuckDepthDb"] / 20))

    # Same structure as packages/media-production-tool/src/mix.ts audioMixFilter().
    bed_only = (
        f"[1:a]aresample=48000,volume={music_gain:.4f},"
        f"aformat=sample_fmts=fltp:channel_layouts=mono[mus];"
        f"[2:a]aresample=48000,volume={sfx_gain:.4f},"
        f"aformat=sample_fmts=fltp:channel_layouts=mono[sfx];"
        f"[mus][sfx]amix=inputs=2:duration=first[bed]"
    )
    voice_norm = (
        "[0:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=mono[voice]"
    )
    duck = (
        f"{voice_norm};[bed][voice]sidechaincompress=threshold=0.08:ratio={duck_ratio:.2f}:"
        f"attack=20:release=250[ducked];[voice][ducked]amix=inputs=2:duration=first[a]"
    )
    run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
         "-i", narration, "-i", music, "-i", sfx,
         "-filter_complex", bed_only + ";" + duck,
         "-map", "[a]", "-ar", "48000", "-c:a", "pcm_s16le", mixed])

    target_i = cfg["targetLufs"]
    target_tp = cfg["truePeakDb"] - 0.5  # margin under the ceiling
    measured = loudnorm_measure(mixed, target_i, target_tp)
    run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
         "-i", mixed,
         "-af",
         f"loudnorm=I={target_i}:TP={target_tp}:LRA=11:"
         f"measured_I={measured['input_i']}:measured_TP={measured['input_tp']}:"
         f"measured_LRA={measured['input_lra']}:measured_thresh={measured['input_thresh']}:"
         f"offset={measured['target_offset']}:linear=true",
         "-ar", "48000", "-c:a", "pcm_s16le", final])

    # Ducking depth: integrated loudness of the bed alone minus the ducked bed.
    bed_un = os.path.join(ROOT, "out", "bed-unducked.wav")
    bed_dk = os.path.join(ROOT, "out", "bed-ducked.wav")
    run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
         "-i", narration, "-i", music, "-i", sfx,
         "-filter_complex", bed_only.replace("[bed]", "[b1]"), "-map", "[b1]",
         "-ar", "48000", "-c:a", "pcm_s16le", bed_un])
    run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
         "-i", narration, "-i", music, "-i", sfx,
         "-filter_complex", bed_only + ";" +
         f"{voice_norm};[bed][voice]sidechaincompress=threshold=0.08:"
         f"ratio={duck_ratio:.2f}:attack=20:release=250[d]",
         "-map", "[d]", "-ar", "48000", "-c:a", "pcm_s16le", bed_dk])

    final_m = ebur128(final)
    final_dur = probe_duration(final)

    lines = [
        "Step E audible mix — measured by scripts/stepE-mix.py",
        "",
        "PLACEHOLDERS: music-bed.wav is a 220 Hz sine; sfx.wav is three 1200 Hz pings.",
        "Narration is the real Kokoro output from Step D.",
        "",
        f"config/audio.json: {json.dumps(cfg, sort_keys=True)}",
        f"musicGainLin={music_gain:.4f} sfxGainLin={sfx_gain:.4f} duckRatio={duck_ratio:.2f}",
        "",
        f"narrationDurationSec={dur_s}",
        f"mixDurationSec={final_dur:.6f}",
        f"durationDeltaSec={abs(final_dur - dur):.6f}",
        f"targetLufs={target_i} targetTruePeakDb={cfg['truePeakDb']} appliedTp={target_tp}",
        f"finalIntegratedLufs={final_m['integratedLufs']}",
        f"finalTruePeakDbfs={final_m['truePeakDbfs']}",
        f"finalLra={final_m['lra']}",
        f"duckingDepthDb={ebur128(bed_un)['integratedLufs'] - ebur128(bed_dk)['integratedLufs']:.2f}"
        " (integrated LUFS of unducked bed minus ducked bed)",
        "",
        f"output={final}",
    ]
    out_path = os.path.join(ROOT, "out", "mix-index.txt")
    with open(out_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print("\n".join(lines))

    ok = (
        abs(final_m["integratedLufs"] - target_i) <= 1.5
        and final_m["truePeakDbfs"] <= cfg["truePeakDb"]
        and abs(final_dur - dur) <= 0.1
    )
    print(f"PASS={ok}")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
