"""Unit tests for MFA parsers (no Docker required)."""
from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from mfa_docker import _parse_json_alignment, _parse_textgrid


class ParseTests(unittest.TestCase):
    def test_textgrid_words_tier(self):
        tg = """File type = "ooTextFile"
Object class = "TextGrid"

item [1]:
    class = "IntervalTier"
    name = "words"
    intervals [1]:
        xmin = 0.0
        xmax = 0.25
        text = "Hello"
    intervals [2]:
        xmin = 0.25
        xmax = 0.60
        text = "world"
    intervals [3]:
        xmin = 0.60
        xmax = 0.70
        text = ""
"""
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "utt.TextGrid"
            path.write_text(tg, encoding="utf-8")
            words = _parse_textgrid(path)
        self.assertEqual(len(words), 2)
        self.assertEqual(words[0]["text"], "Hello")
        self.assertEqual(words[0]["startMs"], 0)
        self.assertEqual(words[1]["endMs"], 600)

    def test_json_entries(self):
        payload = {
            "utt001": {
                "tiers": {
                    "words": {
                        "entries": [
                            [0.0, 0.2, "One"],
                            [0.2, 0.5, "two"],
                            [0.5, 0.55, ""],
                        ]
                    }
                }
            }
        }
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "utt.json"
            path.write_text(json.dumps(payload), encoding="utf-8")
            words = _parse_json_alignment(path)
        self.assertEqual([w["text"] for w in words], ["One", "two"])
        self.assertEqual(words[1]["endMs"], 500)


if __name__ == "__main__":
    unittest.main()
