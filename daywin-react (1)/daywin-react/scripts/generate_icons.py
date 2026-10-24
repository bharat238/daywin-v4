"""Build every DayWin icon from scripts/icon_master.png (the ring art on transparent bg).

Usage: python3 scripts/generate_icons.py
Art is trimmed to its bounding circle, then scaled to a per-purpose fraction of
the canvas so rings never touch edges and launchers can mask safely.
"""
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.join(HERE, '..', 'public')
ICONS = os.path.join(PUB, 'icons')
os.makedirs(ICONS, exist_ok=True)

src = Image.open(os.path.join(HERE, 'icon_master.png')).convert('RGBA')
art = src.crop(src.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox())
side = max(art.size)
sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
sq.paste(art, ((side - art.width) // 2, (side - art.height) // 2))
ART = sq  # square, art touches its edges

def compose(size, frac, bg=None, radius=0.0):
    """Art diameter = frac*size, centred. bg: None=transparent, else RGB tile."""
    S = size * 4  # supersample
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    if bg:
        d = ImageDraw.Draw(im)
        if radius:
            d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * radius), fill=bg + (255,))
        else:
            d.rectangle([0, 0, S, S], fill=bg + (255,))
    a = int(S * frac)
    a_img = ART.resize((a, a), Image.Resampling.LANCZOS)
    off = (S - a) // 2
    im.alpha_composite(a_img, (off, off))
    return im.resize((size, size), Image.Resampling.LANCZOS)

W = (255, 255, 255)
out = {
    'icons/icon-192.png': compose(192, 0.70, W, 0.22),
    'icons/icon-512.png': compose(512, 0.70, W, 0.22),
    # full-bleed square, art diameter 0.60 -> well inside the 0.8 safe circle
    'icons/icon-maskable-192.png': compose(192, 0.60, W),
    'icons/icon-maskable-512.png': compose(512, 0.60, W),
    'icons/apple-touch-icon.png': compose(180, 0.68, W),
    'favicon.png': compose(64, 0.94),
    'daywin-icon-header.png': compose(256, 0.94),
}
for name, im in out.items():
    if name.startswith('icons/apple') or 'maskable' in name:
        bg = Image.new('RGB', im.size, W); bg.paste(im, mask=im.getchannel('A')); im = bg  # opaque
    im.save(os.path.join(PUB, name))
    print('wrote', name, im.size, im.mode)
compose(64, 0.94).save(os.path.join(PUB, 'favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
