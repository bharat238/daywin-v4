#!/usr/bin/env python3
"""
Generate all DayWin icons from ONE master PNG (scripts/icon_master.png).
LOCAL-ONLY TOOL: run it locally and commit the PNGs. Vercel does not run it.

  pip install pillow
  python3 scripts/generate_icons.py

The master has its own transparent margin, so it is first TRIMMED to the ring's
bounding box. Every fraction below is then the REAL ring diameter divided by the
icon canvas, which is exactly what scripts/validate_pwa.mjs measures.
"""
import os
import sys
from PIL import Image, ImageDraw

# ---- tune ONLY here (real ring diameter / canvas) -------------------------
RING_MASKABLE = 0.58   # Android home screen. Full-bleed white, inside the 80% safe circle
RING_ANY = 0.66        # purpose "any" + in-app logo, on a rounded white tile
RING_APPLE = 0.66      # iOS home screen, opaque
RING_FAVICON = 0.80    # browser tab: rings on a white rounded-square tile (NOT a bare disc)
RING_BADGE = 0.72      # Android status-bar badge: white silhouette, alpha only
TILE_RADIUS = 0.22     # rounded tile radius for "any"
ICON_VERSION = "v3"    # bump on EVERY art change so no cache can keep old files
FAVICON_VERSION = "v4" # favicon file name version (browsers cache favicons for days)
BADGE_VERSION = "v1"   # status-bar badge file name version (notifications cache it too)
# ---------------------------------------------------------------------------

WHITE = (255, 255, 255)


def load_trimmed(path):
    """Crop master to the RING bounding box and clip to a disc.

    The master is a white tile with the rings inside it (about 73% of the canvas),
    so alpha cannot be used to find the rings: use the dark/coloured pixels.
    """
    import numpy as np
    im = Image.open(path).convert("RGBA")
    a = np.array(im).astype(int)
    ink = ((255 - a[..., :3]).sum(-1) > 60) & (a[..., 3] > 20)
    ys, xs = np.where(ink)
    if not len(xs):
        sys.exit("master icon has no ring pixels")
    cx, cy = (xs.min() + xs.max() + 1) / 2, (ys.min() + ys.max() + 1) / 2
    side = int(max(xs.max() - xs.min() + 1, ys.max() - ys.min() + 1))
    left, top = int(round(cx - side / 2)), int(round(cy - side / 2))
    art = im.crop((left, top, left + side, top + side))
    # disc mask (supersampled) so the white tile corners vanish and only the ring disc remains
    ss = 4
    mask = Image.new("L", (side * ss, side * ss), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, side * ss - 1, side * ss - 1], fill=255)
    mask = mask.resize((side, side), Image.Resampling.LANCZOS)
    art.putalpha(mask)
    return art


def compose(art, size, ring, bg=None, radius=0.0):
    """Ring diameter = ring * size, centred. bg None = transparent, else RGB."""
    s = size * 4  # supersample
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    if bg is not None:
        d = ImageDraw.Draw(im)
        if radius:
            d.rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * radius), fill=bg + (255,))
        else:
            d.rectangle([0, 0, s, s], fill=bg + (255,))
    a = int(s * ring)
    im.alpha_composite(art.resize((a, a), Image.Resampling.LANCZOS), ((s - a) // 2, (s - a) // 2))
    return im.resize((size, size), Image.Resampling.LANCZOS)


def opaque(im):
    """Flatten onto white and drop the alpha channel (RGB)."""
    out = Image.new("RGB", im.size, WHITE)
    out.paste(im, mask=im.getchannel("A"))
    return out


def badge(art, size, ring):
    """White, alpha-only silhouette of the ring artwork for the Android status bar.

    Android ignores the RGB channels and tints the badge with its alpha channel, so the
    shape has to live in alpha and the colour has to be pure white. Saved as RGBA
    (colour type 6) because scripts/validate_pwa.mjs only decodes colour types 2 and 6.
    """
    import numpy as np
    a = np.array(art).astype(int)
    ink = ((255 - a[..., :3]).sum(-1) > 60) & (a[..., 3] > 20)
    shape = Image.fromarray((ink * 255).astype("uint8"), "L")
    s = size * 4  # supersample
    canvas = Image.new("L", (s, s), 0)
    d = int(s * ring)
    canvas.paste(shape.resize((d, d), Image.Resampling.LANCZOS), ((s - d) // 2, (s - d) // 2))
    out = Image.new("RGBA", (size, size), WHITE + (0,))
    out.putalpha(canvas.resize((size, size), Image.Resampling.LANCZOS))
    return out


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    public = os.path.join(here, "..", "public")
    icons = os.path.join(public, "icons")
    os.makedirs(icons, exist_ok=True)
    v = ICON_VERSION

    art = load_trimmed(os.path.join(here, "icon_master.png"))

    out = {
        f"icons/icon-192.{v}.png": compose(art, 192, RING_ANY, WHITE, TILE_RADIUS),
        f"icons/icon-512.{v}.png": compose(art, 512, RING_ANY, WHITE, TILE_RADIUS),
        f"icons/icon-maskable-192.{v}.png": opaque(compose(art, 192, RING_MASKABLE, WHITE)),
        f"icons/icon-maskable-512.{v}.png": opaque(compose(art, 512, RING_MASKABLE, WHITE)),
        f"icons/apple-touch-icon.{v}.png": opaque(compose(art, 180, RING_APPLE, WHITE)),
        "favicon.png": compose(art, 64, RING_FAVICON, WHITE, TILE_RADIUS),
        f"favicon-48.{FAVICON_VERSION}.png": compose(art, 48, RING_FAVICON, WHITE, TILE_RADIUS),   # the <link rel="icon"> in index.html (versioned = cache-proof)
        f"icons/badge-96.{BADGE_VERSION}.png": badge(art, 96, RING_BADGE),   # Android status-bar badge (white, alpha only)
    }
    # remove older versioned icon files so nothing stale ships (the badge has its own version)
    for f in os.listdir(icons):
        if f.endswith(".png") and f".{v}." not in f and f".{BADGE_VERSION}." not in f:
            os.remove(os.path.join(icons, f))
            print("removed stale", f)
    for f in os.listdir(public):
        if f.startswith("favicon-") and f.endswith(".png") and f".{FAVICON_VERSION}." not in f:
            os.remove(os.path.join(public, f)); print("removed stale", f)
    for name, im in out.items():
        im.save(os.path.join(public, name), "PNG")
        print("wrote", name, im.size, im.mode)

    ico = [compose(art, s, RING_FAVICON, WHITE, TILE_RADIUS) for s in (16, 32, 48, 64)]
    ico[-1].save(os.path.join(public, "favicon.ico"), format="ICO",
                 sizes=[(i.width, i.height) for i in ico], append_images=ico[:-1])
    print("wrote favicon.ico")


if __name__ == "__main__":
    main()
