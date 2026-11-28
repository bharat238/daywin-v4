#!/usr/bin/env python3
"""Generate Android launcher, adaptive, splash and notification icons from the EXISTING DayWin art.

Read-only inputs : public/icons/icon-512.v3.png, public/icons/icon-maskable-512.v3.png,
                   public/icons/badge-96.v1.png, public/icons/notif-192.v1.png
Outputs          : android/app/src/main/res/** (committed, so Android Studio needs no extra step)
Run from the app directory:  python3 scripts/generate_android_assets.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ICONS = ROOT / "public" / "icons"
RES = ROOT / "android" / "app" / "src" / "main" / "res"

DENS = {"mdpi": 1.0, "hdpi": 1.5, "xhdpi": 2.0, "xxhdpi": 3.0, "xxxhdpi": 4.0}


def ring_on_transparent(path: Path) -> Image.Image:
    """The ring art sits on white. Un-blend white to get a clean transparent ring."""
    src = Image.open(path).convert("RGBA")
    bg = Image.new("RGBA", src.size, (255, 255, 255, 255))
    bg.alpha_composite(src)
    px = bg.load()
    out = Image.new("RGBA", src.size)
    op = out.load()
    for y in range(src.size[1]):
        for x in range(src.size[0]):
            r, g, b, _ = px[x, y]
            a = 1.0 - min(r, g, b) / 255.0
            if a < 0.02:
                op[x, y] = (0, 0, 0, 0)
                continue
            f = lambda c: max(0, min(255, round((c - (1 - a) * 255) / a)))
            op[x, y] = (f(r), f(g), f(b), round(a * 255))
    return out


def tight(img: Image.Image) -> Image.Image:
    return img.crop(img.getbbox())


def save(img: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, optimize=True)


def fit_center(ring: Image.Image, canvas: int, fraction: float) -> Image.Image:
    """Place the ring in a transparent square canvas so its longest side = fraction * canvas."""
    r = tight(ring)
    side = max(r.size)
    scale = canvas * fraction / side
    r = r.resize((max(1, round(r.size[0] * scale)), max(1, round(r.size[1] * scale))), Image.LANCZOS)
    out = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    out.alpha_composite(r, ((canvas - r.size[0]) // 2, (canvas - r.size[1]) // 2))
    return out


def status_icon(px: int) -> Image.Image:
    """Status-bar icon in the shape of the DayWin logo. Android tints status-bar icons to ONE colour, so colours
    cannot show there; the structure can: concentric progress arcs that start at 12 o'clock, run clockwise, and
    stop with a dot, leaving the open gap on the upper left exactly like the logo."""
    import math
    S = px * 16
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c = S / 2
    W = (255, 255, 255, 255)
    rings = [(0.88, 305), (0.66, 290), (0.44, 272), (0.22, 250)]  # (radius fraction, end angle clockwise from top)
    thick = 0.16 * c
    for r, end in rings:
        R = r * c
        d.arc((c - R - thick / 2, c - R - thick / 2, c + R + thick / 2, c + R + thick / 2), -90, -90 + end, fill=W, width=round(thick))
    for r, end in rings:
        R = r * c
        ang = math.radians(-90 + end)
        x, y = c + R * math.cos(ang), c + R * math.sin(ang)
        halo = thick * 0.95
        d.ellipse((x - halo, y - halo, x + halo, y + halo), fill=(0, 0, 0, 0))
        dot = thick * 0.62
        d.ellipse((x - dot, y - dot, x + dot, y + dot), fill=W)
    return img.resize((px, px), Image.LANCZOS)


def round_large(img: Image.Image) -> Image.Image:
    """Circular crop with transparent corners."""
    n = img.size[0]
    zoom = img.crop((n * 0.06, n * 0.06, n * 0.94, n * 0.94)).resize((n, n), Image.LANCZOS).convert("RGBA")
    mask = Image.new("L", (n * 4, n * 4), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, n * 4 - 1, n * 4 - 1), fill=255)
    mask = mask.resize((n, n), Image.LANCZOS)
    out = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    out.paste(zoom, (0, 0), mask)
    return out


def main() -> None:
    ring = ring_on_transparent(ICONS / "icon-maskable-512.v3.png")
    tile = Image.open(ICONS / "icon-512.v3.png").convert("RGBA")
    maskable = Image.open(ICONS / "icon-maskable-512.v3.png").convert("RGBA")

    for name, d in DENS.items():
        # Adaptive icon foreground: 108dp canvas, ring kept inside the 66dp safe zone (about 56 percent).
        px = round(108 * d)
        save(fit_center(ring, px, 0.56), RES / f"mipmap-{name}" / "ic_launcher_foreground.png")

        # Legacy launcher icons (API 24 and 25): 48dp.
        lp = round(48 * d)
        save(tile.resize((lp, lp), Image.LANCZOS), RES / f"mipmap-{name}" / "ic_launcher.png")
        circ = Image.new("RGBA", (lp, lp), (0, 0, 0, 0))
        mask = Image.new("L", (lp * 4, lp * 4), 0)
        ImageDraw.Draw(mask).ellipse((0, 0, lp * 4 - 1, lp * 4 - 1), fill=255)
        mask = mask.resize((lp, lp), Image.LANCZOS)
        sq = maskable.resize((lp, lp), Image.LANCZOS)
        circ.paste(sq, (0, 0), mask)
        save(circ, RES / f"mipmap-{name}" / "ic_launcher_round.png")

        # Status-bar small icon: 24dp, white shape on transparent.
        sp = round(24 * d)
        save(status_icon(sp), RES / f"drawable-{name}" / "ic_stat_daywin.png")

    # Android 12 splash icon (ring only, transparent). 288dp-ish source, circle-safe at 160/288.
    save(fit_center(ring, 576, 0.52), RES / "drawable-nodpi" / "splash_icon.png")
    # Large notification icon: round, transparent corners (an opaque square looked like a white box).
    save(round_large(Image.open(ICONS / "notif-192.v1.png").convert("RGB")), RES / "drawable-nodpi" / "ic_large_daywin.png")

    # Remove Capacitor's default splash bitmaps: the theme-based splash replaces them.
    for p in RES.glob("drawable*/splash.png"):
        p.unlink()
    print("android assets written to", RES)


if __name__ == "__main__":
    main()
