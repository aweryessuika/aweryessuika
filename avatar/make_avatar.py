"""Builds avatar/avatar.jpg (1024x1024) from frame 64 of the Director's Cut portfolio scroll sequence.

Usage: py -3 avatar/make_avatar.py <path to Awer_porfolio/public/frames/lg/064.webp>
Grade: crop to a centred head-and-shoulders square, open the shadows slightly so the face
reads at small avatar sizes, push the flare toward the portfolio's blue (#4D8DFF / #8FD3FF),
then add a soft vignette and fine film grain.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent / "avatar.jpg"
SIZE = 1024

img = Image.open(SRC).convert("RGB")
cx, eye_y, side = 871, 394, 860
left = max(0, min(img.width - side, cx - side // 2))
top = max(0, eye_y - int(side * 0.45))
img = img.crop((left, top, left + side, top + side)).resize((SIZE, SIZE), Image.LANCZOS)

a = np.asarray(img).astype(np.float32) / 255.0

# Lift shadows without greying the blacks: a toe curve on luminance.
lum = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
lifted = np.clip(lum + 0.10 * lum * (1 - lum) ** 2 * 4.0, 0, 1)
gain = np.where(lum > 1e-4, lifted / np.maximum(lum, 1e-4), 1.0)
a = np.clip(a * gain[..., None], 0, 1)

# Cool the shadows and mids toward ink blue, keep highlights (the rim light) neutral.
shadow = (1 - lum)[..., None] ** 2
ink = np.array([0.020, 0.024, 0.031])
a = a * (1 - 0.18 * shadow) + ink * 0.18 * shadow
blue = np.array([0.30, 0.55, 1.00])
flare_mask = np.clip((a[..., 2] - a[..., 0]) * 2.2, 0, 1)[..., None]
a = np.clip(a * (1 - 0.25 * flare_mask) + blue * a.max(axis=2, keepdims=True) * 0.25 * flare_mask, 0, 1)

# Vignette (circle-friendly: GitHub crops avatars to a circle).
yy, xx = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
r = np.sqrt(((xx - SIZE / 2) / (SIZE / 2)) ** 2 + ((yy - SIZE / 2) / (SIZE / 2)) ** 2)
vig = np.clip(1 - 0.55 * np.clip(r - 0.55, 0, 1) ** 1.6, 0, 1)
a = a * vig[..., None]

# Fine, fixed-seed film grain.
rng = np.random.default_rng(64)
grain = rng.normal(0, 0.018, (SIZE, SIZE, 1)).astype(np.float32)
a = np.clip(a + grain * (0.35 + 0.65 * (1 - lum[..., None])), 0, 1)

Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(OUT, quality=92, optimize=True, progressive=True, subsampling=0)
print(f"wrote {OUT} ({OUT.stat().st_size / 1024:.0f} KB)")
