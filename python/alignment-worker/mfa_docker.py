"""Montreal Forced Aligner via a pinned Docker image.

Mode is `off` | `on` | `auto` (config) or forced with CONTENT_WORKFLOW_MFA=1/0.
`auto` only attempts MFA when Docker is running, the image exists, and models are ready;
everything else falls back to the host energy aligner.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

DEFAULT_IMAGE = "mmcauliffe/montreal-forced-aligner:v3.4.4"
DEFAULT_ACOUSTIC = "english_mfa"
DEFAULT_DICTIONARY = "english_us_mfa"
ALIGNMENT_VERSION = "mfa-docker-v3.4.4"
VALID_MODES = {"off", "on", "auto"}


class MfaError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


def mfa_mode(cfg: dict | None = None) -> str:
    """Resolve off/on/auto. The env flag wins over the config file."""
    cfg = cfg or load_mfa_config()
    env = os.environ.get("CONTENT_WORKFLOW_MFA")
    if env == "1":
        return "on"
    if env == "0":
        return "off"
    mode = str(cfg.get("mode") or "auto").lower()
    return mode if mode in VALID_MODES else "auto"


def mfa_enabled(cfg: dict | None = None) -> bool:
    """Legacy health flag: true only when MFA is explicitly forced on."""
    return os.environ.get("CONTENT_WORKFLOW_MFA") == "1"


def should_attempt_mfa(cfg: dict | None = None) -> bool:
    cfg = cfg or load_mfa_config()
    mode = mfa_mode(cfg)
    if mode == "off":
        return False
    if mode == "on":
        return True
    # auto: only when every prerequisite is already present.
    return bool(preflight(cfg, require_models=True).get("ok"))


def load_mfa_config(repo_root: Path | None = None) -> dict:
    root = repo_root or Path(__file__).resolve().parents[2]
    cfg_path = root / "config" / "mfa.json"
    if not cfg_path.is_file():
        return {
            "mode": "auto",
            "image": DEFAULT_IMAGE,
            "imageDigest": "",
            "cpus": "3",
            "memory": "3g",
            "network": "none",
            "acousticModel": DEFAULT_ACOUSTIC,
            "dictionary": DEFAULT_DICTIONARY,
            "modelsRelDir": "models/mfa",
            "timeoutSec": 600,
        }
    return json.loads(cfg_path.read_text(encoding="utf-8"))


def content_root() -> Path:
    env = os.environ.get("CONTENT_WORKFLOW_ROOT")
    if env:
        return Path(env).resolve()
    return (Path(__file__).resolve().parents[2] / "ContentWorkflow").resolve()


def models_dir(cfg: dict | None = None) -> Path:
    cfg = cfg or load_mfa_config()
    rel = cfg.get("modelsRelDir") or "models/mfa"
    path = content_root() / rel
    path.mkdir(parents=True, exist_ok=True)
    return path


def models_ready(cfg: dict | None = None) -> bool:
    return (models_dir(cfg) / ".models-ready").is_file()


def image_ref(cfg: dict | None = None) -> str:
    cfg = cfg or load_mfa_config()
    image = cfg.get("image") or DEFAULT_IMAGE
    digest = str(cfg.get("imageDigest") or "").strip()
    if digest and "@" not in image:
        return f"{image}@{digest}"
    return image


# Kept for callers/tests that used the old helper name.
def _image_ref(cfg: dict | None = None) -> str:
    return image_ref(cfg)


def docker_available() -> tuple[bool, str | None]:
    try:
        proc = subprocess.run(
            ["docker", "info"],
            capture_output=True,
            text=True,
            timeout=20,
        )
        if proc.returncode != 0:
            return False, "DOCKER_DOWN"
        return True, None
    except FileNotFoundError:
        return False, "DOCKER_MISSING"
    except subprocess.TimeoutExpired:
        return False, "DOCKER_DOWN"


def image_present(ref: str) -> bool:
    try:
        proc = subprocess.run(
            ["docker", "image", "inspect", ref],
            capture_output=True,
            text=True,
            timeout=30,
        )
        return proc.returncode == 0
    except (FileNotFoundError, subprocess.TimeoutExpired):
        return False


def preflight(cfg: dict | None = None, require_models: bool | None = None) -> dict:
    cfg = cfg or load_mfa_config()
    mode = mfa_mode(cfg)
    ref = image_ref(cfg)
    base = {
        "mode": mode,
        "image": ref,
        "imageDigest": cfg.get("imageDigest") or "",
        "modelsDir": str(models_dir(cfg)),
        "modelsReady": models_ready(cfg),
    }
    if mode == "off":
        return {
            "ok": False,
            "code": "MFA_OFF",
            "message": "MFA is disabled (mode=off or CONTENT_WORKFLOW_MFA=0)",
            **base,
            "imagePresent": False,
        }
    ok, code = docker_available()
    if not ok:
        return {
            "ok": False,
            "code": code,
            "message": "Docker daemon is not available",
            **base,
            "imagePresent": False,
        }
    present = image_present(ref)
    if not present:
        return {
            "ok": False,
            "code": "MFA_IMAGE_MISSING",
            "message": f"Docker image not found: {ref}. Run: docker pull {ref}",
            **base,
            "imagePresent": False,
        }
    check_models = mode == "auto" if require_models is None else require_models
    if check_models and not base["modelsReady"]:
        return {
            "ok": False,
            "code": "MFA_MODELS_MISSING",
            "message": f"MFA models are not ready under {base['modelsDir']}. Run the one-time mfa-download step.",
            **base,
            "imagePresent": True,
        }
    return {
        "ok": True,
        "code": None,
        "message": "MFA docker ready",
        **base,
        "imagePresent": True,
    }


def _docker_path(path: Path) -> str:
    """Normalize a host path for Docker Desktop volume mounts on Windows."""
    return str(path.resolve())


def docker_run_args(
    cfg: dict,
    inner: str,
    mounts: list[tuple[Path, str]],
    *,
    network: str | None = None,
    name: str | None = None,
    workdir: str | None = None,
) -> list[str]:
    """Build a fixed docker-run argv (never a shell string)."""
    args = ["docker", "run", "--rm"]
    if name:
        args += ["--name", str(name)]
    cpus = cfg.get("cpus")
    if cpus:
        args += ["--cpus", str(cpus)]
    memory = cfg.get("memory")
    if memory:
        args += ["--memory", str(memory)]
    net = network if network is not None else (cfg.get("network") or "none")
    if net:
        args += ["--network", str(net)]
    for host, container in mounts:
        args += ["-v", f"{_docker_path(Path(host))}:{container}"]
    args += ["-e", "MFA_ROOT_DIR=/mfa"]
    if workdir:
        args += ["-w", workdir]
    args += [image_ref(cfg), "bash", "-lc", inner]
    return args


def _run_docker(cmd: list[str], timeout: int) -> subprocess.CompletedProcess:
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired as err:
        raise MfaError("MFA_TIMEOUT", f"MFA container exceeded {timeout}s") from err
    except FileNotFoundError as err:
        raise MfaError("DOCKER_MISSING", "docker executable not found") from err


def _write_corpus(work: Path, wav_path: Path, text: str, ffmpeg_path: str) -> Path:
    corpus = work / "corpus" / "speaker1"
    corpus.mkdir(parents=True, exist_ok=True)
    dest_wav = corpus / "utt001.wav"
    # MFA prefers 16 kHz mono PCM.
    proc = subprocess.run(
        [
            ffmpeg_path,
            "-y",
            "-i",
            str(wav_path),
            "-ac",
            "1",
            "-ar",
            "16000",
            "-c:a",
            "pcm_s16le",
            str(dest_wav),
        ],
        capture_output=True,
        text=True,
        timeout=60,
    )
    if proc.returncode != 0 or not dest_wav.is_file():
        raise MfaError("MFA_WAV_PREP", proc.stderr[-800:] or "Failed to prepare WAV for MFA")
    cleaned = re.sub(r"\s+", " ", text).strip()
    if not cleaned:
        raise MfaError("MFA_EMPTY_TEXT", "No speakable text for MFA")
    (corpus / "utt001.lab").write_text(cleaned + "\n", encoding="utf-8")
    return corpus.parent


def _parse_json_alignment(path: Path) -> list[dict]:
    data = json.loads(path.read_text(encoding="utf-8"))
    words: list[dict] = []

    def collect_entries(entries: list) -> None:
        for item in entries:
            if isinstance(item, (list, tuple)) and len(item) >= 3:
                start_s, end_s, text = item[0], item[1], item[2]
                token = str(text).strip()
                if not token or token in {"", "<unk>", "spn", "sil"}:
                    continue
                words.append(
                    {
                        "text": token,
                        "startMs": int(round(float(start_s) * 1000)),
                        "endMs": int(round(float(end_s) * 1000)),
                    }
                )

    if isinstance(data, dict):
        # Common MFA JSON shapes
        for utt in data.values() if not any(k in data for k in ("tiers", "words")) else [data]:
            if not isinstance(utt, dict):
                continue
            tiers = utt.get("tiers") or utt
            words_tier = tiers.get("words") if isinstance(tiers, dict) else None
            if isinstance(words_tier, dict) and "entries" in words_tier:
                collect_entries(words_tier["entries"])
            elif isinstance(words_tier, list):
                collect_entries(words_tier)
            elif isinstance(utt.get("words"), list):
                for w in utt["words"]:
                    if isinstance(w, dict) and "text" in w:
                        words.append(
                            {
                                "text": str(w["text"]),
                                "startMs": int(round(float(w.get("begin", w.get("start", 0))) * 1000)),
                                "endMs": int(round(float(w.get("end", 0)) * 1000)),
                            }
                        )
    return words


def _parse_textgrid(path: Path) -> list[dict]:
    text = path.read_text(encoding="utf-8", errors="replace")
    # Prefer "words" tier; fall back to first IntervalTier with text labels.
    tier_blocks = re.split(r"item \[\d+\]:", text)
    chosen = ""
    for block in tier_blocks:
        if re.search(r'name\s*=\s*"words"', block, re.I):
            chosen = block
            break
    if not chosen:
        for block in tier_blocks:
            if "IntervalTier" in block or 'class = "IntervalTier"' in block or "intervals [" in block:
                if re.search(r'text\s*=\s*".+"', block):
                    chosen = block
                    break
    if not chosen:
        chosen = text
    words: list[dict] = []
    for m in re.finditer(
        r"xmin\s*=\s*([0-9.]+)\s*xmax\s*=\s*([0-9.]+)\s*text\s*=\s*\"([^\"]*)\"",
        chosen,
        re.I | re.S,
    ):
        token = m.group(3).strip()
        if not token or token.lower() in {"sil", "spn", "<unk>"}:
            continue
        words.append(
            {
                "text": token,
                "startMs": int(round(float(m.group(1)) * 1000)),
                "endMs": int(round(float(m.group(2)) * 1000)),
            }
        )
    return words


def _find_alignment_artifact(out_dir: Path) -> Path | None:
    jsons = list(out_dir.rglob("*.json"))
    if jsons:
        return jsons[0]
    grids = list(out_dir.rglob("*.TextGrid"))
    if grids:
        return grids[0]
    return None


def download_models(cfg: dict | None = None) -> dict:
    """One-time model download. This is the only MFA step that needs network."""
    cfg = cfg or load_mfa_config()
    acoustic = cfg.get("acousticModel") or DEFAULT_ACOUSTIC
    dictionary = cfg.get("dictionary") or DEFAULT_DICTIONARY
    models = models_dir(cfg)
    marker = models / ".models-ready"
    if marker.is_file():
        return {
            "status": "ok",
            "alreadyReady": True,
            "modelsDir": str(models),
            "acousticModel": acoustic,
            "dictionary": dictionary,
            "image": image_ref(cfg),
        }
    pf = preflight(cfg, require_models=False)
    if not pf.get("ok"):
        raise MfaError(pf.get("code") or "MFA_PREFLIGHT", pf.get("message") or "MFA preflight failed")
    timeout = int(cfg.get("timeoutSec") or 600)
    inner = f"mfa model download acoustic {acoustic} && mfa model download dictionary {dictionary}"
    cmd = docker_run_args(
        cfg,
        inner,
        [(models, "/mfa")],
        network="bridge",
        name="cw-mfa-models",
    )
    proc = _run_docker(cmd, timeout)
    if proc.returncode != 0:
        raise MfaError(
            "MFA_MODEL_MISSING",
            (proc.stderr or proc.stdout or "Model download failed")[-1200:],
        )
    marker.write_text(f"{acoustic}\n{dictionary}\n", encoding="utf-8")
    return {
        "status": "ok",
        "alreadyReady": False,
        "modelsDir": str(models),
        "acousticModel": acoustic,
        "dictionary": dictionary,
        "image": image_ref(cfg),
    }


def ensure_models(cfg: dict) -> None:
    if models_ready(cfg):
        return
    download_models(cfg)


def align_with_mfa(
    wav_path: str,
    text: str,
    ffmpeg_path: str = "ffmpeg",
    cfg: dict | None = None,
) -> dict:
    cfg = cfg or load_mfa_config()
    require_models = mfa_mode(cfg) != "on"
    pf = preflight(cfg, require_models=require_models)
    if not pf["ok"]:
        raise MfaError(pf["code"] or "MFA_PREFLIGHT", pf["message"])
    ensure_models(cfg)
    acoustic = cfg.get("acousticModel") or DEFAULT_ACOUSTIC
    dictionary = cfg.get("dictionary") or DEFAULT_DICTIONARY
    timeout = int(cfg.get("timeoutSec") or 600)
    models = models_dir(cfg)
    work = Path(tempfile.mkdtemp(prefix="cw-mfa-"))
    try:
        corpus_root = _write_corpus(work, Path(wav_path), text, ffmpeg_path)
        out_dir = work / "aligned"
        out_dir.mkdir(parents=True, exist_ok=True)
        # Run align non-interactively. Output JSON when supported; TextGrid always available.
        inner = (
            f"mfa align /data/corpus {dictionary} {acoustic} /data/aligned "
            f"--clean --overwrite --output_format json || "
            f"mfa align /data/corpus {dictionary} {acoustic} /data/aligned --clean --overwrite"
        )
        cmd = docker_run_args(
            cfg,
            inner,
            [(corpus_root, "/data/corpus"), (out_dir, "/data/aligned"), (models, "/mfa")],
            network=cfg.get("network") or "none",
            name="cw-mfa-align",
        )
        proc = _run_docker(cmd, timeout)
        if proc.returncode != 0:
            raise MfaError(
                "MFA_ALIGN_FAILURE",
                (proc.stderr or proc.stdout or "mfa align failed")[-1500:],
            )
        artifact = _find_alignment_artifact(out_dir)
        if not artifact:
            raise MfaError("MFA_ALIGN_FAILURE", "No TextGrid/JSON alignment output produced")
        if artifact.suffix.lower() == ".json":
            words = _parse_json_alignment(artifact)
        else:
            words = _parse_textgrid(artifact)
        if not words:
            raise MfaError("MFA_ALIGN_FAILURE", "Alignment produced no word intervals")
        return {
            "status": "ok",
            "alignmentEngine": "mfa-docker",
            "alignmentVersion": ALIGNMENT_VERSION,
            "mfaAttempted": True,
            "mfaMode": mfa_mode(cfg),
            "image": image_ref(cfg),
            "imageDigest": cfg.get("imageDigest") or "",
            "acousticModel": acoustic,
            "dictionary": dictionary,
            "gpuRequired": False,
            "warnings": [],
            "words": words,
        }
    finally:
        shutil.rmtree(work, ignore_errors=True)


def health_payload() -> dict:
    cfg = load_mfa_config()
    pf = preflight(cfg, require_models=False)
    return {
        "mfaEnabled": mfa_enabled(),
        "mfaMode": mfa_mode(cfg),
        "mfa": pf,
        "image": pf.get("image") or image_ref(cfg),
        "imageDigest": cfg.get("imageDigest") or "",
        "mfaAlignmentVersion": ALIGNMENT_VERSION,
    }
