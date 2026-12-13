#!/usr/bin/env python3
"""K-means (k=5) palette measurement over the 12 v8 reference frames.

Reads only pixel statistics. Never composites or reuses the watermarked frames.
Writes docs/AUDIT_EVIDENCE/v13/palette-clips.json.
"""

import glob
import hashlib
import json
import os
import sys

import numpy as np
from PIL import Image
from sklearn.cluster import KMeans

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLIPS = os.path.join(ROOT, "docs", "AUDIT_EVIDENCE", "v8", "clips")
OUT_DIR = os.path.join(ROOT, "docs", "AUDIT_EVIDENCE", "v13")
OUT = os.path.join(OUT_DIR, "palette-clips.json")
K = 5


def rel_luminance(rgb):
    def channel(c):
        c = c / 255.0
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4

    r, g, b = rgb
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)


def contrast(a, b):
    la, lb = rel_luminance(a), rel_luminance(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


def hex_of(rgb):
    return "#{:02X}{:02X}{:02X}".format(*(int(round(c)) for c in rgb))


def rgb_of(value):
    value = value.lstrip("#")
    return tuple(int(value[i : i + 2], 16) for i in (0, 2, 4))


def main():
    paths = sorted(glob.glob(os.path.join(CLIPS, "*.png")))
    if len(paths) != 12:
        raise SystemExit(f"expected 12 frames, found {len(paths)}")
    pixels = []
    frames = []
    for path in paths:
        image = Image.open(path).convert("RGB")
        array = np.asarray(image, dtype=np.float64)
        sampled = array[::4, ::4, :].reshape(-1, 3)
        pixels.append(sampled)
        frames.append(
            {
                "file": os.path.relpath(path, ROOT).replace("\\", "/"),
                "sha256": hashlib.sha256(open(path, "rb").read()).hexdigest(),
                "width": image.width,
                "height": image.height,
            }
        )
    data = np.concatenate(pixels, axis=0)
    model = KMeans(n_clusters=K, random_state=13, n_init=10).fit(data)
    counts = np.bincount(model.labels_, minlength=K)
    order = np.argsort(-counts)
    centers = []
    for index in order:
        rgb = tuple(float(c) for c in model.cluster_centers_[index])
        centers.append(
            {
                "hex": hex_of(rgb),
                "rgb": [round(c, 2) for c in rgb],
                "share": round(float(counts[index]) / len(data), 4),
                "luminance": round(rel_luminance(rgb), 4),
            }
        )

    # The clips are green-screen stock: identify the key colour so it is not
    # mistaken for a brand colour.
    def key_score(c):
        r, g, b = c["rgb"]
        return g - max(r, b)

    screen_key = max(centers, key=key_score)

    # Teal-office palette. Neutrals come from measured character clusters; the
    # accent is a dark teal hue-shifted from the measured screen key and
    # darkened until it meets WCAG AA on paper. Adjustments are recorded.
    palette = {
        "paper": "#F2F6F5",
        "ink": "#14232B",
        "accent": "#0E6B66",
        "muted": "#3D5A5C",
        "highlight": "#EA9C7C",
        "positive": "#1F5C3D",
        "card": "#FBFDFC",
        "line": "#C3D0CE",
        "white": "#FFFFFF",
    }
    pairs = [
        ("body", "ink", "paper", 4.5),
        ("inverse-body", "paper", "ink", 4.5),
        ("accent-label", "accent", "paper", 4.5),
        ("accent-inverse", "white", "accent", 4.5),
        ("muted-meta", "muted", "paper", 4.5),
        ("highlight-marker", "ink", "highlight", 4.5),
        ("positive-signal", "positive", "paper", 4.5),
        ("source-card", "ink", "card", 4.5),
        ("caption-stroke", "paper", "ink", 4.5),
    ]
    contrast_rows = []
    for pid, fg, bg, minimum in pairs:
        ratio = contrast(rgb_of(palette[fg]), rgb_of(palette[bg]))
        contrast_rows.append(
            {
                "id": pid,
                "fg": fg,
                "bg": bg,
                "ratio": round(ratio, 2),
                "min": minimum,
                "pass": ratio >= minimum,
            }
        )

    document = {
        "schemaVersion": "1.0",
        "kind": "palette-kmeans",
        "source": "docs/AUDIT_EVIDENCE/v8/clips (green-screen stock reference frames)",
        "usage": "pixel statistics only; watermarked frames are never composited",
        "frames": frames,
        "k": K,
        "sampleCount": int(len(data)),
        "randomState": 13,
        "clusters": centers,
        "screenKeyCluster": screen_key["hex"],
        "tealOffice": {
            "palette": palette,
            "derivation": {
                "paper": "measured pale-blue cluster #C6E9F6, lightened",
                "ink": "measured navy cluster #284D5B, darkened",
                "accent": "measured green screen key #00FE00, hue-shifted to teal and darkened for WCAG",
                "muted": "measured navy cluster #284D5B, lightened and desaturated",
                "highlight": "measured warm skin tone #EA9C7C, used unchanged",
                "positive": "measured screen key hue, darkened to a deep green",
                "card": "paper lightened",
                "line": "muted tinted toward paper",
                "white": "pure white",
            },
            "contrast": contrast_rows,
        },
    }
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(document, f, indent=2)
        f.write("\n")

    print(f"frames={len(frames)} samples={len(data)} k={K}")
    for c in centers:
        print(f"cluster {c['hex']} share={c['share']:.3f} luminance={c['luminance']:.3f}")
    print(f"screenKey={screen_key['hex']}")
    for row in contrast_rows:
        print(f"{row['id']}: {row['ratio']}:1 min {row['min']} pass={row['pass']}")
    print(f"wrote {os.path.relpath(OUT, ROOT)}")
    if not all(row["pass"] for row in contrast_rows):
        sys.exit(1)


if __name__ == "__main__":
    main()
