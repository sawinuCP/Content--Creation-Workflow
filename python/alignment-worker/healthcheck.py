"""Phase 4 alignment worker stub."""
from __future__ import annotations

import json
import sys


def main() -> int:
    print(
        json.dumps(
            {
                "status": "ok",
                "engine": "alignment-stub",
                "python": sys.version.split()[0],
            }
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
