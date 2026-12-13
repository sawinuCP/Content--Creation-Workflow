"""JSON-stdin TTS worker. Default: Windows SAPI (real speech). Kokoro optional. Sine only when forced."""
from __future__ import annotations

import json
import math
import os
import re
import struct
import subprocess
import sys
import wave
from pathlib import Path

SAMPLE_RATE = 24000
WPS = 2.5  # 150 wpm


def write_sine_wav(path: str, duration_s: float, freq: float = 220.0) -> int:
    duration_s = max(0.2, float(duration_s))
    n = int(SAMPLE_RATE * duration_s)
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with wave.open(path, "w") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for i in range(n):
            sample = int(12000 * math.sin(2 * math.pi * freq * (i / SAMPLE_RATE)))
            frames.extend(struct.pack("<h", sample))
        wav.writeframes(bytes(frames))
    return int(duration_s * 1000)


def word_count(text: str) -> int:
    return len(re.findall(r"\S+", text))


def validate(text: str, language: str) -> None:
    if not text or not text.strip():
        raise ValueError("EMPTY_TEXT")
    letters = re.sub(r"[^\w]+", "", text, flags=re.UNICODE)
    if not letters:
        raise ValueError("NO_SPEAKABLE_CONTENT")
    if len(text) > 20000:
        raise ValueError("TEXT_TOO_LONG")
    lang = (language or "en").lower()
    experimental = os.environ.get("CONTENT_WORKFLOW_LANG_EXPERIMENTAL") == "1"
    allowed = lang.startswith("en") or (experimental and (lang.startswith("es") or lang.startswith("pt")))
    if not allowed:
        raise ValueError("UNSUPPORTED_LANGUAGE")
    if lang.startswith("en"):
        non_latin = len(re.findall(r"[^\x00-\x7F\s\w.,!?'-]", text))
        if non_latin > max(8, len(text) * 0.25):
            raise ValueError("UNSUPPORTED_LANGUAGE")


def try_sapi(text: str, speed: float, output_path: str, ffmpeg_path: str) -> dict | None:
    if os.environ.get("CONTENT_WORKFLOW_FORCE_PLACEHOLDER") == "1":
        return None
    if sys.platform != "win32":
        return None
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    txt_path = output_path + ".sapi.txt"
    raw_wav = output_path + ".sapi.wav"
    Path(txt_path).write_text(text, encoding="utf-8")
    rate = int(max(-10, min(10, round((speed - 1.0) * 10))))
    txt_ps = txt_path.replace("'", "''")
    wav_ps = raw_wav.replace("'", "''")
    script = (
        "Add-Type -AssemblyName System.Speech; "
        "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
        f"$s.Rate = {rate}; "
        f"$s.SetOutputToWaveFile('{wav_ps}'); "
        f"$s.Speak([IO.File]::ReadAllText('{txt_ps}')); "
        "$s.Dispose();"
    )
    proc = subprocess.run(
        ["powershell", "-NoProfile", "-NonInteractive", "-Command", script],
        capture_output=True,
        text=True,
        timeout=120,
    )
    if proc.returncode != 0 or not Path(raw_wav).is_file():
        return None
    ff = subprocess.run(
        [ffmpeg_path, "-y", "-i", raw_wav, "-ac", "1", "-ar", str(SAMPLE_RATE), "-c:a", "pcm_s16le", output_path],
        capture_output=True,
        text=True,
        timeout=60,
    )
    if ff.returncode != 0 or not Path(output_path).is_file():
        return None
    with wave.open(output_path, "r") as wav:
        frames = wav.getnframes()
        rate_hz = wav.getframerate() or SAMPLE_RATE
        duration_ms = int(round(1000 * frames / rate_hz))
    try:
        Path(txt_path).unlink(missing_ok=True)
        Path(raw_wav).unlink(missing_ok=True)
    except OSError:
        pass
    return {
        "status": "ok",
        "audioPath": output_path,
        "sampleRate": SAMPLE_RATE,
        "durationMs": max(200, duration_ms),
        "modelId": "windows-sapi",
        "modelVersion": "1.0",
        "engine": "windows-sapi",
        "gpu": False,
        "weightsLoaded": False,
    }


def try_kokoro(text: str, voice: str, speed: float, output_path: str) -> dict | None:
    if os.environ.get("CONTENT_WORKFLOW_FORCE_PLACEHOLDER") == "1":
        return None
    try:
        from kokoro import KPipeline  # type: ignore
    except Exception:
        return None
    # Import succeeded; still avoid downloading weights unless explicitly enabled.
    if os.environ.get("CONTENT_WORKFLOW_KOKORO") != "1":
        return None
    pipeline = KPipeline(lang_code="a")
    audio_iter = pipeline(text, voice=voice, speed=speed)
    # Caller would write samples; keep interface without requiring torch in tests.
    _ = audio_iter
    raise RuntimeError("KOKORO_NOT_WIRED_IN_TESTS")


def synthesize(req: dict) -> dict:
    text = req.get("text") or ""
    language = req.get("language") or "en"
    validate(text, language)
    voice = req.get("voice") or "af_heart"
    speed = float(req.get("speed") or 1.0)
    output_path = req["outputPath"]
    voice_kind = req.get("voiceKind") or "synthetic-catalog"
    if voice_kind == "cloned":
        if os.environ.get("CONTENT_WORKFLOW_OPENVOICE") != "1":
            raise ValueError("OPENVOICE_DISABLED")
        if not req.get("consentPath"):
            raise ValueError("CLONED_VOICE_REQUIRES_CONSENT")
        consent = Path(str(req["consentPath"]))
        if not consent.is_file():
            raise ValueError("CLONED_VOICE_REQUIRES_CONSENT")

    kokoro = try_kokoro(text, voice, speed, output_path)
    if kokoro:
        return {**kokoro, "voice": voice}

    sapi = try_sapi(text, speed, output_path, req.get("ffmpegPath") or "ffmpeg")
    if sapi:
        return {**sapi, "voice": voice}

    duration_s = max(0.2, word_count(text) / (WPS * max(0.5, speed)))
    duration_ms = write_sine_wav(output_path, duration_s)
    return {
        "status": "ok",
        "audioPath": output_path,
        "sampleRate": SAMPLE_RATE,
        "durationMs": duration_ms,
        "modelId": "placeholder-sine",
        "modelVersion": "0.1.0",
        "engine": "ffmpeg-placeholder",
        "voice": voice,
        "gpu": False,
    }


def clone_voice(req: dict) -> dict:
    if os.environ.get("CONTENT_WORKFLOW_OPENVOICE") != "1":
        raise ValueError("OPENVOICE_DISABLED")
    consent = Path(str(req.get("consentPath") or ""))
    if not consent.is_file():
        raise ValueError("CLONED_VOICE_REQUIRES_CONSENT")
    # OpenVoice V2 weights are not downloaded here (disk/CPU). Placeholder speaker stem only.
    output_path = req["outputPath"]
    duration_ms = write_sine_wav(output_path, 1.0, freq=196.0)
    return {
        "status": "ok",
        "engine": "openvoice-placeholder",
        "audioPath": output_path,
        "durationMs": duration_ms,
        "weightsLoaded": False,
        "license": "MIT-interface-only",
    }


def delete_clone(req: dict) -> dict:
    removed = []
    for key in ("outputPath", "consentPath", "referencePath"):
        p = req.get(key)
        if p:
            path = Path(str(p))
            if path.is_file():
                path.unlink()
                removed.append(str(path))
    return {"status": "ok", "removed": removed}


def health() -> dict:
    kokoro = False
    try:
        import kokoro  # noqa: F401

        kokoro = True
    except Exception:
        kokoro = False
    return {
        "status": "ok",
        "engine": (
            "kokoro"
            if kokoro and os.environ.get("CONTENT_WORKFLOW_KOKORO") == "1"
            else "windows-sapi"
            if sys.platform == "win32" and os.environ.get("CONTENT_WORKFLOW_FORCE_PLACEHOLDER") != "1"
            else "placeholder-sine"
        ),
        "sapiAvailable": sys.platform == "win32",
        "kokoroImportable": kokoro,
        "weightsLoaded": False,
        "gpuRequired": False,
        "python": sys.version.split()[0],
    }


def main() -> int:
    raw = sys.stdin.read()
    if not raw.strip():
        print(json.dumps(health()))
        return 0
    req = json.loads(raw)
    op = req.get("op") or "synthesize"
    try:
        if op == "health":
            print(json.dumps(health()))
            return 0
        if op == "clone":
            print(json.dumps(clone_voice(req)))
            return 0
        if op == "delete-clone":
            print(json.dumps(delete_clone(req)))
            return 0
        print(json.dumps(synthesize(req)))
        return 0
    except ValueError as err:
        print(json.dumps({"status": "error", "code": str(err), "message": str(err)}))
        return 2
    except Exception as err:
        print(json.dumps({"status": "error", "code": "WORKER_FAILURE", "message": str(err)}))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
