"""Turns the Simple Icons vector paths in data/icons.json into 16x16 one-bit pixel masks.

Writes data/pixel-icons.json ({ key: [16 strings of '#'/'.'] }) and, with --preview, a contact sheet.
Each icon is rendered at 16 * 12 px with resvg, then every 12x12 block becomes one pixel when its
coverage crosses THRESHOLD. Hard edges only: no anti-aliasing survives into the mask.

Usage: python scripts/pixelate-icons.py [--preview out.png]
Needs: pip install resvg_py numpy pillow
"""
import io
import json
import sys
from pathlib import Path

import numpy as np
import resvg_py
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
GRID = 16
SUPER = 12
THRESHOLD = 0.42
# Per-icon threshold tweaks where the default loses a thin stroke or clogs a counter.
TWEAKS = {"react": 0.3, "githubactions": 0.3, "pm2": 0.5, "webgl": 0.5, "gsap": 0.45, "claude": 0.35}

icons = json.loads((ROOT / "data" / "icons.json").read_text(encoding="utf8"))["icons"]
out = {}
size = GRID * SUPER
for key, icon in icons.items():
    # 1 unit of padding around the 24-unit icon so marks don't touch the slot edge.
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="-1 -1 26 26">'
        f'<path d="{icon["path"]}" fill="#000"/></svg>'
    )
    png = bytes(resvg_py.svg_to_bytes(svg_string=svg))
    alpha = np.asarray(Image.open(io.BytesIO(png)).convert("RGBA"))[..., 3].astype(np.float32) / 255
    cover = alpha.reshape(GRID, SUPER, GRID, SUPER).mean(axis=(1, 3))
    mask = cover >= TWEAKS.get(key, THRESHOLD)
    out[key] = ["".join("#" if v else "." for v in row) for row in mask]

(ROOT / "data" / "pixel-icons.json").write_text(json.dumps(out, indent=1), encoding="utf8")
print(f"wrote {len(out)} icons to data/pixel-icons.json")

if "--preview" in sys.argv:
    dest = Path(sys.argv[sys.argv.index("--preview") + 1])
    cell = GRID * 6 + 12
    cols = 9
    rows = -(-len(out) // cols)
    sheet = Image.new("RGB", (cols * cell, rows * cell), (20, 22, 51))
    for n, (key, mask) in enumerate(out.items()):
        img = Image.new("RGB", (GRID, GRID), (20, 22, 51))
        px = img.load()
        for y, row in enumerate(mask):
            for x, ch in enumerate(row):
                if ch == "#":
                    px[x, y] = (242, 235, 221)
        sheet.paste(img.resize((GRID * 6, GRID * 6), Image.NEAREST), ((n % cols) * cell + 6, (n // cols) * cell + 6))
    sheet.save(dest)
    print(f"preview: {dest}")
