#!/usr/bin/env python3
"""Сборка PBR-текстур HBD 0.4.0 из CC0-наборов ambientCG (см. docs/CREDITS.md).
Запуск: python3 tools/build_textures.py <папка_с_распакованными_наборами> native/assets/textures
Требует Pillow + numpy. Цвета приводятся к тёмной готической палитре; normal/rough/metal копируются.
"""
import sys, os, shutil
from PIL import Image
import numpy as np

SRC = sys.argv[1] if len(sys.argv) > 1 else "/tmp/acg"
DST = sys.argv[2] if len(sys.argv) > 2 else "native/assets/textures"
os.makedirs(DST, exist_ok=True)

# name: (asset, size, color matrix RGB, gamma, saturation, contrast, roughness)
SETS = {
    "wall":  ("Bricks113A",       1024, (0.60, 0.55, 0.50), 1.08, 0.86, 1.06, None),
    "floor": ("PavingStones138",  1024, (0.40, 0.38, 0.37), 1.05, 0.55, 1.02, None),
    "ruins": ("Rock064",          1024, (0.47, 0.47, 0.41), 1.05, 0.72, 1.04, None),
    "wood":  ("Wood098",           512, (0.40, 0.32, 0.26), 1.10, 0.72, 1.06, None),
    "metal": ("Metal064",          512, (0.48, 0.50, 0.54), 1.15, 0.35, 1.08, None),
}

def recolor(img, mul, gamma, sat, contrast):
    a = np.asarray(img.convert("RGB"), dtype=np.float32) / 255.0
    lum = a @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    a = lum[..., None] + (a - lum[..., None]) * sat
    a = np.clip((a - 0.5) * contrast + 0.5, 0, 1)
    a = np.clip(a, 0, 1) ** gamma
    a = a * np.array(mul, dtype=np.float32)
    return Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))

for name, (asset, size, mul, gamma, sat, contrast, _) in SETS.items():
    base = os.path.join(SRC, asset, asset + "_1K-JPG")
    color = Image.open(base + "_Color.jpg")
    color = recolor(color, mul, gamma, sat, contrast).resize((size, size), Image.LANCZOS)
    color.save(os.path.join(DST, name + "_color.jpg"), quality=84, optimize=True)
    for suffix, out in (("NormalGL", "normal"), ("Roughness", "rough")):
        src = base + "_" + suffix + ".jpg"
        if not os.path.exists(src): continue
        if suffix == "Roughness" and name == "floor":
            # 0.4.1: каменный пол не должен быть зеркальным — поднимаем шероховатость
            # (среднее 0.86, Contrast сохранён), иначе PBR-блики выжигают сцену.
            a = np.asarray(Image.open(src).convert("L").resize((size, size), Image.LANCZOS), dtype=np.float32) / 255.0
            a = np.clip(0.86 + (a - float(a.mean())) * 0.90, 0.0, 1.0)
            Image.fromarray((a * 255).astype(np.uint8)).save(
                os.path.join(DST, f"{name}_{out}.jpg"), quality=86, optimize=True)
        else:
            Image.open(src).convert("RGB").resize((size, size), Image.LANCZOS).save(
                os.path.join(DST, f"{name}_{out}.jpg"), quality=86, optimize=True)
    m = base + "_Metalness.jpg"
    if os.path.exists(m):
        Image.open(m).convert("L").resize((size, size), Image.LANCZOS).save(
            os.path.join(DST, name + "_metalness.jpg"), quality=86, optimize=True)
    print(name, "<-", asset, os.path.getsize(os.path.join(DST, name + "_color.jpg")), "bytes")
