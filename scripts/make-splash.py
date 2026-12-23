#!/usr/bin/env python3
"""Vygeneruje iOS splash obrazovky (apple-touch-startup-image) pre bežné iPhony.

Použitie: python3 scripts/make-splash.py   (potrebuje Pillow)
Výstup: splash/splash-<px>.png  + tabuľka veľkostí pre index.html
"""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "splash")
os.makedirs(OUT, exist_ok=True)

FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

# (css_width, css_height, dpr) — fyzické px = css * dpr
DEVICES = [
    (440, 956, 3),   # iPhone 16 Pro Max / 17 Pro Max
    (402, 874, 3),   # iPhone 16 Pro / 17 Pro
    (430, 932, 3),   # iPhone 16 Plus / 15 Plus / 14 Plus
    (393, 852, 3),   # iPhone 16 / 15 / 15 Pro / 14 Pro
    (428, 926, 3),   # iPhone 13 Pro Max / 12 Pro Max
    (390, 844, 3),   # iPhone 14 / 13 / 13 Pro / 12
    (375, 812, 3),   # iPhone 13 mini / 12 mini / X / XS / 11 Pro
    (414, 896, 3),   # iPhone 11 Pro Max / XS Max
    (414, 896, 2),   # iPhone 11 / XR
    (375, 667, 2),   # iPhone SE 2/3 / 8 / 7 / 6s
    (320, 568, 2),   # iPhone SE 1. gen
]

STOPS = [(0.00, (12, 112, 137)), (0.16, (10, 93, 124)), (0.42, (10, 74, 102)),
         (0.66, (8, 58, 87)), (1.00, (4, 44, 69))]


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def grad_color(t):
    for i in range(len(STOPS) - 1):
        t0, c0 = STOPS[i]
        t1, c1 = STOPS[i + 1]
        if t <= t1:
            return lerp(c0, c1, (t - t0) / (t1 - t0))
    return STOPS[-1][1]


def make(w, h, path):
    # vertikálny gradient
    strip = Image.new("RGB", (1, h))
    px = strip.load()
    for y in range(h):
        px[0, y] = grad_color(y / max(1, h - 1))
    img = strip.resize((w, h), Image.BILINEAR)

    # jemná žiara hore
    glow = Image.new("L", (max(1, w // 6), max(1, h // 6)), 0)
    gd = ImageDraw.Draw(glow)
    gw, gh = glow.size
    gd.ellipse([gw * 0.05, -gh * 0.45, gw * 0.95, gh * 0.55], fill=90)
    glow = glow.filter(ImageFilter.GaussianBlur(max(6, gw // 8))).resize((w, h), Image.BICUBIC)
    img = Image.composite(Image.new("RGB", (w, h), (120, 220, 240)), img, glow.point(lambda v: int(v * 0.45)))

    d = ImageDraw.Draw(img, "RGBA")
    cx, cy = w / 2, h * 0.44

    # obrátený kruh (ring) s bodkovaným nádychom
    r = w * 0.135
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(238, 247, 249, 210), width=max(2, int(w * 0.006)))
    # monogram T
    f = ImageFont.truetype(FONT_BOLD, int(r * 1.15))
    tb = d.textbbox((0, 0), "T", font=f)
    d.text((cx - (tb[0] + tb[2]) / 2, cy - (tb[1] + tb[3]) / 2), "T", font=f, fill=(238, 247, 249, 255))
    # názov s prestrúkovaním
    f2 = ImageFont.truetype(FONT_REG, int(w * 0.038))
    label = "TRÉNER"
    farba = (238, 247, 249, 225)
    sp = w * 0.012
    widths = [d.textlength(ch, font=f2) for ch in label]
    total = sum(widths) + sp * (len(label) - 1)
    x = cx - total / 2
    y = cy + r + w * 0.075
    for ch, wd in zip(label, widths):
        d.text((x, y), ch, font=f2, fill=farba)
        x += wd + sp

    img.save(path, optimize=True)


def main():
    seen = set()
    lines = []
    for cw, ch, dpr in DEVICES:
        w, h = cw * dpr, ch * dpr
        name = "splash/splash-%dx%d.png" % (w, h)
        if (w, h) not in seen:
            make(w, h, os.path.join(ROOT, name))
            seen.add((w, h))
        lines.append((cw, ch, dpr, name))
        print("%4dx%-4d @%d  ->  %s" % (cw, ch, dpr, name))
    # vygeneruj aj HTML riadky pre kontrolu
    print("\n<!-- apple-touch-startup-image -->")
    for cw, ch, dpr, name in lines:
        print('<link rel="apple-touch-startup-image" href="%s" media="(device-width: %dpx) and (device-height: %dpx) and (-webkit-device-pixel-ratio: %d) and (orientation: portrait)">' % (name, cw, ch, dpr))


if __name__ == "__main__":
    main()
