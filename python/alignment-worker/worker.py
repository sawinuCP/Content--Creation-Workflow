"""Word alignment: MFA Docker (optional) → energy forced-align → chunk approx."""
from __future__ import annotations

import json
import math
import re
import struct
import subprocess
import sys
import wave
from pathlib import Path

ALIGNMENT_VERSION = "energy-forced-v1"
HOP_MS = 10


def tokenize(text: str) -> list[str]:
    return re.findall(r"\S+", text)


def wav_duration_ms(path: str) -> int:
    with wave.open(path, "r") as wav:
        frames = wav.getnframes()
        rate = wav.getframerate() or 24000
        return int(round(1000 * frames / rate))


def rms_envelope(wav_path: str) -> list[float]:
    with wave.open(wav_path, "r") as wav:
        nch = wav.getnchannels()
        sw = wav.getsampwidth()
        rate = wav.getframerate() or 24000
        n = wav.getnframes()
        raw = wav.readframes(n)
    if sw != 2:
        return []
    hop = max(1, int(rate * HOP_MS / 1000))
    total = n * nch
    samples = struct.unpack("<" + "h" * (len(raw) // 2), raw[: (len(raw) // 2) * 2])
    env: list[float] = []
    i = 0
    while i < total:
        chunk = samples[i : i + hop * nch]
        if not chunk:
            break
        acc = 0.0
        for s in chunk:
            acc += (s / 32768.0) ** 2
        env.append(math.sqrt(acc / max(1, len(chunk))))
        i += hop * nch
    return env


def energy_align(tokens: list[str], env: list[float], start_ms: int, end_ms: int) -> list[dict]:
    if not tokens:
        return []
    i0 = max(0, start_ms // HOP_MS)
    i1 = min(len(env), max(i0 + 1, end_ms // HOP_MS))
    window = env[i0:i1]
    if not window:
        return equal_split(tokens, start_ms, end_ms)
    floor = sorted(window)[max(0, len(window) // 8)]
    mass = [max(1e-6, v - floor * 0.5) for v in window]
    total = sum(mass) or 1.0
    weights = [max(1, len(re.sub(r"\W+", "", t)) or 1) for t in tokens]
    wsum = sum(weights) or 1
    out: list[dict] = []
    cursor = float(start_ms)
    acc = 0.0
    t_i = 0
    target = (weights[0] / wsum) * total
    for idx, m in enumerate(mass):
        acc += m
        at = start_ms + idx * HOP_MS
        if t_i < len(tokens) - 1 and acc >= target:
            end = max(at + HOP_MS, int(cursor) + 1)
            out.append({"text": tokens[t_i], "startMs": int(cursor), "endMs": end})
            t_i += 1
            cursor = end
            acc = 0.0
            target = (weights[t_i] / wsum) * total
    last_end = end_ms
    if t_i == 0:
        return equal_split(tokens, start_ms, end_ms)
    while t_i < len(tokens):
        start = int(cursor) if out else start_ms
        out.append(
            {
                "text": tokens[t_i],
                "startMs": start,
                "endMs": last_end if t_i == len(tokens) - 1 else start + HOP_MS,
            }
        )
        cursor = out[-1]["endMs"]
        t_i += 1
    if out:
        out[-1]["endMs"] = last_end
    return repair_monotonic(out)


def repair_monotonic(words: list[dict]) -> list[dict]:
    if not words:
        return words
    words = sorted(words, key=lambda w: (int(w["startMs"]), int(w["endMs"])))
    for i in range(1, len(words)):
        if words[i]["startMs"] < words[i - 1]["endMs"]:
            words[i]["startMs"] = words[i - 1]["endMs"]
        if words[i]["endMs"] <= words[i]["startMs"]:
            words[i]["endMs"] = words[i]["startMs"] + 1
    return words


def equal_split(tokens: list[str], start: int, end: int) -> list[dict]:
    span = max(1, end - start)
    step = span / max(1, len(tokens))
    words = []
    for i, token in enumerate(tokens):
        w_start = int(start + i * step)
        w_end = int(start + (i + 1) * step) if i < len(tokens) - 1 else end
        if w_end <= w_start:
            w_end = w_start + 1
        words.append({"text": token, "startMs": w_start, "endMs": w_end})
    return words


def pcm_s16_from_ffmpeg(ffmpeg_path: str, wav_path: str, dest: str) -> None:
    subprocess.run(
        [ffmpeg_path, "-y", "-i", wav_path, "-ac", "1", "-ar", "24000", "-c:a", "pcm_s16le", dest],
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
    )


def energy_or_approx(chunks: list, wav_path: str | None, ffmpeg_path: str) -> dict:
    env: list[float] | None = None
    engine = "chunk-duration-approx"
    version = "approx-chunk-v1"
    if wav_path and Path(wav_path).is_file():
        pcm = wav_path + ".align.wav"
        pcm_s16_from_ffmpeg(ffmpeg_path, wav_path, pcm)
        src = pcm if Path(pcm).is_file() else wav_path
        try:
            env = rms_envelope(src)
            engine = "energy-forced-align"
            version = ALIGNMENT_VERSION
        except Exception:
            env = None
        try:
            Path(pcm).unlink(missing_ok=True)
        except OSError:
            pass
    words_out: list[dict] = []
    for chunk in chunks:
        text = chunk.get("text") or ""
        start = int(chunk.get("startMs") or 0)
        end = int(chunk.get("endMs") or start)
        tokens = tokenize(text)
        if not tokens:
            continue
        if env:
            words_out.extend(energy_align(tokens, env, start, end))
        else:
            words_out.extend(equal_split(tokens, start, end))
    return {
        "status": "ok",
        "alignmentEngine": engine,
        "alignmentVersion": version,
        "gpuRequired": False,
        "words": repair_monotonic(words_out),
    }


def try_mfa(chunks: list, wav_path: str, ffmpeg_path: str) -> dict | None:
    try:
        from mfa_docker import MfaError, align_with_mfa, mfa_mode, preflight, should_attempt_mfa
    except Exception:
        return None
    if not should_attempt_mfa():
        if mfa_mode() == "off":
            return None
        pf = preflight(require_models=True)
        return {
            "status": "unavailable",
            "code": pf.get("code") or "MFA_NOT_READY",
            "message": pf.get("message") or "MFA is not ready",
        }
    text = " ".join((c.get("text") or "").strip() for c in chunks).strip()
    if not text:
        return None
    try:
        result = align_with_mfa(wav_path, text, ffmpeg_path=ffmpeg_path)
        words = repair_monotonic(result.get("words") or [])
        # If MFA returned fewer/more tokens than expected, still accept if monotonic and non-empty.
        if not words:
            return None
        result["words"] = words
        result["fallback"] = None
        return result
    except MfaError as err:
        return {
            "status": "fallback",
            "code": err.code,
            "message": err.message,
        }
    except Exception as err:
        return {
            "status": "fallback",
            "code": "MFA_ALIGN_FAILURE",
            "message": str(err),
        }


def align(req: dict) -> dict:
    chunks = req.get("chunks") or []
    wav_path = req.get("wavPath")
    ffmpeg_path = req.get("ffmpegPath") or "ffmpeg"
    warnings: list[str] = []
    mfa_attempted = False
    mfa_mode_value = "off"
    try:
        from mfa_docker import mfa_mode

        mfa_mode_value = mfa_mode()
    except Exception:
        pass

    if wav_path and Path(wav_path).is_file():
        mfa = try_mfa(chunks, wav_path, ffmpeg_path)
        if mfa and mfa.get("status") == "ok":
            return mfa
        if mfa and mfa.get("status") == "fallback":
            warnings.append(f"{mfa.get('code')}: {mfa.get('message')}")
            mfa_attempted = True
        if mfa and mfa.get("status") == "unavailable":
            warnings.append(f"{mfa.get('code')}: {mfa.get('message')}")

    result = energy_or_approx(chunks, wav_path, ffmpeg_path)
    result["mfaAttempted"] = mfa_attempted
    result["mfaMode"] = mfa_mode_value
    if warnings:
        result["warnings"] = warnings
    return result


def health() -> dict:
    payload = {
        "status": "ok",
        "engine": "energy-forced-align",
        "alignmentVersion": ALIGNMENT_VERSION,
        "python": sys.version.split()[0],
        "fallbackChain": ["mfa-docker", "energy-forced-align", "chunk-duration-approx"],
    }
    try:
        from mfa_docker import health_payload

        payload.update(health_payload())
        if payload.get("mfaEnabled") and (payload.get("mfa") or {}).get("ok"):
            payload["engine"] = "mfa-docker"
    except Exception as err:
        payload["mfa"] = {"ok": False, "code": "MFA_IMPORT", "message": str(err)}
    return payload


def main() -> int:
    raw = sys.stdin.read()
    if not raw.strip():
        print(json.dumps(health()))
        return 0
    req = json.loads(raw)
    op = req.get("op") or "align"
    try:
        if op == "health":
            print(json.dumps(health()))
            return 0
        if op == "mfa-preflight":
            from mfa_docker import preflight

            print(json.dumps({"status": "ok", **preflight(require_models=False)}))
            return 0
        if op == "mfa-download":
            from mfa_docker import download_models

            print(json.dumps({"status": "ok", **download_models()}))
            return 0
        print(json.dumps(align(req)))
        return 0
    except Exception as err:
        print(json.dumps({"status": "error", "code": "ALIGN_FAILURE", "message": str(err)}))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
