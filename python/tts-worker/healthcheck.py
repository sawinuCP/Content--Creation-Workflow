"""Phase 0/4 TTS worker health check. Does not download weights."""
from __future__ import annotations

import json
import sys


def main() -> int:
    payload = {
        "status": "ok",
        "engine": "kokoro",
        "weightsLoaded": False,
        "python": sys.version.split()[0],
        "message": "Worker process started. Load Kokoro weights only when synthesizing.",
    }
    print(json.dumps(payload))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
