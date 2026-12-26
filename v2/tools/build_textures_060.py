#!/usr/bin/env python3
"""Сборка PBR-наборов 0.6.0 из CC0 ambientCG: plaster (PaintedPlaster017), planks (WoodFloor051),
slate (Rock063), ice (Ice003). Запуск: python3 tools/build_textures_060.py <папка_с_наборами> assets/textures
Требует Pillow + numpy. Исходники — CC0 ambientCG (см. docs/CREDITS.md)."""
import sys, os
from PIL import Image
import numpy as np

SRC = sys.argv[1] if len(sys.argv) > 1 else "/tmp/acg2"
DST = sys.argv[2] if len(sys.argv) > 2 else "assets/textures"
os.makedirs(DST, exist_ok=True)

# name: (asset, size, mul RGB, gamma, sat, contrast)
SETS = {
    "plaster": ("PaintedPlaster017", 1024, (0.82, 0.75, 0.65), 1.16, 0.74, 1.05),
    "planks":  ("WoodFloor051",      1024, (0.52, 0.41, 0.32), 1.12, 0.72, 1.06),
    "slate":   ("Rock063",           1024, (0.42, 0.49, 0.52), 1.12, 0.5, 1.08),
    "ice":     ("Ice003",             512, (0.66, 0.82, 0.92), 1.04, 0.55, 1.02),
}

def recolor(img, mul, gamma, sat, contrast):
    a = np.asarray(img.convert("RGB"), dtype=np.float32) / 255.0
    lum = a @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    a = lum[..., None] + (a - lum[..., None]) * sat
    a = np.clip((a - 0.5) * contrast + 0.5, 0, 1)
    a = np.clip(a, 0, 1) ** gamma
    a = a * np.array(mul, dtype=np.float32)
    return Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))

for name, (asset, size, mul, gamma, sat, contrast) in SETS.items():
    base = os.path.join(SRC, asset, f"{asset}_1K-JPG")
    color = Image.open(base + "_Color.jpg")
    color = recolor(color, mul, gamma, sat, contrast).resize((size, size), Image.LANCZOS)
    color.save(os.path.join(DST, name + "_color.jpg"), quality=84, optimize=True)
    for suffix, out in (("NormalGL", "normal"), ("Roughness", "rough")):
        p = base + "_" + suffix + ".jpg"
        if not os.path.exists(p):
            print("skip", name, out); continue
        im = Image.open(p).convert("RGB" if out == "normal" else "L")
        im.resize((size, size), Image.LANCZOS).save(os.path.join(DST, f"{name}_{out}.jpg"), quality=86, optimize=True)
    print(name, "<-", asset, os.path.getsize(os.path.join(DST, name + "_color.jpg")), "bytes")
