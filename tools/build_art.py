#!/usr/bin/env python3
"""Постобработка ключевых иллюстраций HBD 0.4.0 (рендеры Blender) + процедурная бумага.
Запуск: python3 tools/build_art.py /tmp/hbd-art native/assets
"""
import sys, os, math
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance

SRC = sys.argv[1] if len(sys.argv) > 1 else "/tmp/hbd-art"
DST = sys.argv[2] if len(sys.argv) > 2 else "native/assets"
os.makedirs(os.path.join(DST, "img"), exist_ok=True)
os.makedirs(os.path.join(DST, "textures"), exist_ok=True)
rng = np.random.default_rng(404)


def vignette_grade(img, strength=0.62, grain=4.0, top_dark=0.0, bottom_dark=0.0, contrast=1.06):
    a = np.asarray(img.convert("RGB"), dtype=np.float32) / 255.0
    h, w, _ = a.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (xx / (w - 1) - 0.5) * 2.0
    ny = (yy / (h - 1) - 0.5) * 2.0
    r = np.sqrt(nx * nx + ny * ny) / 1.4142
    v = 1.0 - strength * np.clip((r - 0.28) / 0.72, 0, 1) ** 1.6
    if top_dark > 0: v *= 1.0 - top_dark * np.clip(1.0 - yy / (h * 0.42), 0, 1) ** 1.4
    if bottom_dark > 0: v *= 1.0 - bottom_dark * np.clip((yy / h - 0.55) / 0.45, 0, 1) ** 1.4
    a = a * v[..., None]
    a = np.clip((a - 0.5) * contrast + 0.5, 0, 1)
    g = rng.normal(0, grain / 255.0, (h, w, 1)).astype(np.float32)
    a = np.clip(a + g, 0, 1)
    return Image.fromarray((a * 255).astype(np.uint8))


def do_art(name, strength, grain, top, bottom, contrast=1.06, darken=0.95):
    p = os.path.join(SRC, name + ".png")
    im = Image.open(p).convert("RGB")
    im = ImageEnhance.Brightness(im).enhance(darken)
    im = vignette_grade(im, strength, grain, top, bottom, contrast)
    im = im.filter(ImageFilter.GaussianBlur(0.35))
    out = os.path.join(DST, "img", name + "_" + ("bg" if name == "menu" else "ending_" + name) if False else "")
    fn = {"menu": "menu_bg.jpg", "destroy": "ending_destroy.jpg", "free": "ending_free.jpg"}[name]
    out = os.path.join(DST, "img", fn)
    im.save(out, quality=86, optimize=True)
    print(fn, im.size, os.path.getsize(out), "bytes")


do_art("menu", strength=0.66, grain=3.6, top=0.55, bottom=0.35, contrast=1.08, darken=0.9)
do_art("destroy", strength=0.7, grain=4.2, top=0.35, bottom=0.5, contrast=1.05, darken=0.95)
do_art("free", strength=0.66, grain=4.0, top=0.3, bottom=0.45, contrast=1.05, darken=0.95)

# Процедурная старая бумага для журнала/нарратива (тёмная, чтобы светлый текст читался)
size = 512
n = rng.normal(0, 1, (size, size)).astype(np.float32)
n2 = rng.normal(0, 1, (size // 4, size // 4)).astype(np.float32)
n2 = np.asarray(Image.fromarray(((n2 - n2.min()) / (n2.max() - n2.min()) * 255).astype(np.uint8)).resize((size, size), Image.BICUBIC), dtype=np.float32) / 255.0 - 0.5
yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
fib = np.sin(xx * 0.11 + np.sin(yy * 0.03) * 1.8) * 0.5 + np.sin(yy * 0.23 + xx * 0.013) * 0.35
base = np.zeros((size, size, 3), dtype=np.float32)
base[..., 0] = 0.135; base[..., 1] = 0.105; base[..., 2] = 0.072
tone = 1.0 + n * 0.045 + n2 * 0.28 + fib * 0.022
for c in range(3): base[..., c] *= tone
img = Image.fromarray((np.clip(base, 0, 1) * 255).astype(np.uint8))
p = os.path.join(DST, "textures", "paper.jpg")
img.save(p, quality=84, optimize=True)
print("paper.jpg", img.size, os.path.getsize(p), "bytes")
