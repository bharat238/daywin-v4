#!/usr/bin/env python3
"""
Generate notification card images and the 192x192 opaque notification icon.
LOCAL-ONLY TOOL: run it locally and commit the PNGs. Vercel does not run it.

  pip install pillow
  python3 scripts/generate_notif_assets.py

Output:
  public/cards/{Key}.v1.png - 11 category banner images, 720x360
  public/icons/notif-192.v1.png - 192x192 opaque square for Chrome Android
"""
import os
from PIL import Image, ImageDraw, ImageFont

# Category colours from src/lib/core.ts
CC = {
    'Health': '#0F9D58',
    'Startup': '#1A73E8',
    'Career': '#9334E6',
    'Education': '#F9AB00',
    'Learning': '#E8710A',
    'Personal': '#5F6368',
    'Spiritual': '#EA4335',
    'Mental': '#0097A7',
    'Water': '#00ACC1',
    'Other': '#6366F1',
    'Nudge': '#5F6368',
}

CARD_VERSION = 'v1'
NOTIF_ICON_VERSION = 'v1'

WHITE = (255, 255, 255)


def hex_to_rgb(hex_color):
    """Convert hex string like '#0F9D58' to RGB tuple."""
    hex_color = hex_color.lstrip('#')
    return tuple(int(hex_color[i:i+2], 16) for i in (0, 2, 4))


def parse_colour_opacity(hex_color, opacity_percent):
    """Return RGBA tuple with given opacity (0-1)."""
    r, g, b = hex_to_rgb(hex_color)
    a = int(255 * opacity_percent)
    return (r, g, b, a)


def load_trimmed_master(path):
    """Load icon_master.png and trim to the ring bounding box."""
    import numpy as np
    im = Image.open(path).convert("RGBA")
    a = np.array(im).astype(int)
    ink = ((255 - a[..., :3]).sum(-1) > 60) & (a[..., 3] > 20)
    ys, xs = np.where(ink)
    if not len(xs):
        raise ValueError("master icon has no ring pixels")
    cx, cy = (xs.min() + xs.max() + 1) / 2, (ys.min() + ys.max() + 1) / 2
    side = int(max(xs.max() - xs.min() + 1, ys.max() - ys.min() + 1))
    left, top = int(round(cx - side / 2)), int(round(cy - side / 2))
    art = im.crop((left, top, left + side, top + side))
    # Disc mask
    ss = 4
    mask = Image.new("L", (side * ss, side * ss), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, side * ss - 1, side * ss - 1], fill=255)
    mask = mask.resize((side, side), Image.Resampling.LANCZOS)
    art.putalpha(mask)
    return art


def render_card(key, colour_hex, master_art, font_path):
    """Render one 720x360 card image."""
    width, height = 720, 360
    ss = 4  # supersample
    im = Image.new("RGBA", (width * ss, height * ss), WHITE + (255,))
    d = ImageDraw.Draw(im)

    # Soft gradient from category colour at 12% to white
    colour = parse_colour_opacity(colour_hex, 0.12)
    for y in range(height * ss):
        factor = 1.0 - (y / (height * ss))
        r = int(colour[0] * factor + WHITE[0] * (1 - factor))
        g = int(colour[1] * factor + WHITE[1] * (1 - factor))
        b = int(colour[2] * factor + WHITE[2] * (1 - factor))
        d.rectangle([0, y, width * ss - 1, y], fill=(r, g, b, 255))

    # Small DayWin ring mark top-left (reuse master art, small)
    ring_size = 48 * ss
    ring_art = master_art.resize((ring_size, ring_size), Image.Resampling.LANCZOS)
    im.alpha_composite(ring_art, (16 * ss, 16 * ss))

    # Big soft blurred circle decoration (middle-left)
    circle_size = 200 * ss
    circle = Image.new("RGBA", (circle_size, circle_size), parse_colour_opacity(colour_hex, 0.08))
    ImageDraw.Draw(circle).ellipse([0, 0, circle_size - 1, circle_size - 1], fill=parse_colour_opacity(colour_hex, 0.08))
    # Blur simulation: just draw large with low opacity
    blur_size = 300 * ss
    blur = Image.new("RGBA", (blur_size, blur_size), (0, 0, 0, 0))
    ImageDraw.Draw(blur).ellipse([0, 0, blur_size - 1, blur_size - 1], fill=parse_colour_opacity(colour_hex, 0.05))
    im.alpha_composite(blur.resize((blur_size, blur_size), Image.Resampling.LANCZOS), (100 * ss, (height * ss - blur_size) // 2))

    # 96px rounded tile on the right with a simple line glyph
    tile_size = 96 * ss
    tile = Image.new("RGBA", (tile_size, tile_size), parse_colour_opacity(colour_hex, 0.14))
    radius = 24 * ss
    ImageDraw.Draw(tile).rounded_rectangle([0, 0, tile_size - 1, tile_size - 1], radius=radius, fill=parse_colour_opacity(colour_hex, 0.14))
    # Simple line glyph (checkmark for most, droplet for water, bell for nudge)
    d_tile = ImageDraw.Draw(tile)
    glyph_color = hex_to_rgb(colour_hex) + (255,)
    if key == 'Water':
        # Droplet
        cx, cy = tile_size // 2, tile_size // 2
        d_tile.ellipse([cx - 20 * ss, cy - 10 * ss, cx + 20 * ss, cy + 30 * ss], outline=glyph_color, width=3 * ss)
        d_tile.polygon([cx, cy - 30 * ss, cx - 15 * ss, cy + 5 * ss, cx + 15 * ss, cy + 5 * ss], fill=glyph_color)
    elif key == 'Nudge':
        # Bell
        cx, cy = tile_size // 2, tile_size // 2
        d_tile.ellipse([cx - 20 * ss, cy - 15 * ss, cx + 20 * ss, cy + 15 * ss], outline=glyph_color, width=3 * ss)
        d_tile.line([cx, cy + 15 * ss, cx, cy + 25 * ss], fill=glyph_color, width=3 * ss)
    else:
        # Checkmark
        cx, cy = tile_size // 2, tile_size // 2
        d_tile.line([cx - 20 * ss, cy, cx - 5 * ss, cy + 15 * ss], fill=glyph_color, width=5 * ss)
        d_tile.line([cx - 5 * ss, cy + 15 * ss, cx + 25 * ss, cy - 10 * ss], fill=glyph_color, width=5 * ss)
    im.alpha_composite(tile, ((width * ss - tile_size - 32 * ss), (height * ss - tile_size) // 2))

    # "DayWin" in Urbanist 800 (bottom-left)
    try:
        font = ImageFont.truetype(font_path, 36 * ss)
    except:
        font = ImageFont.load_default()
    d.text((32 * ss, height * ss - 60 * ss), "DayWin", font=font, fill=(30, 30, 30, 255))

    # Downsample and flatten to RGB (opaque)
    im = im.resize((width, height), Image.Resampling.LANCZOS)
    out = Image.new("RGB", im.size, WHITE)
    out.paste(im, mask=im.getchannel("A"))
    return out


def render_notif_icon(master_art):
    """Render 192x192 opaque notification icon."""
    size = 192
    ss = 4
    im = Image.new("RGBA", (size * ss, size * ss), WHITE + (255,))
    d = ImageDraw.Draw(im)

    # White background, no rounded corners
    d.rectangle([0, 0, size * ss - 1, size * ss - 1], fill=WHITE + (255,))

    # DayWin ring in center (about 60% of canvas)
    ring_diameter = int(size * 0.60)
    ring_art = master_art.resize((ring_diameter * ss, ring_diameter * ss), Image.Resampling.LANCZOS)
    im.alpha_composite(ring_art, ((size * ss - ring_diameter * ss) // 2, (size * ss - ring_diameter * ss) // 2))

    # Downsample and flatten to RGB (fully opaque)
    im = im.resize((size, size), Image.Resampling.LANCZOS)
    out = Image.new("RGB", im.size, WHITE)
    out.paste(im, mask=im.getchannel("A"))
    return out


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    public = os.path.join(here, "..", "public")
    cards_dir = os.path.join(public, "cards")
    icons_dir = os.path.join(public, "icons")
    os.makedirs(cards_dir, exist_ok=True)
    os.makedirs(icons_dir, exist_ok=True)

    master_path = os.path.join(here, "icon_master.png")
    font_path = os.path.join(here, "Urbanist-800.ttf")

    master_art = load_trimmed_master(master_path)

    # Generate cards
    for key, colour in CC.items():
        card = render_card(key, colour, master_art, font_path)
        card_path = os.path.join(cards_dir, f"{key}.{CARD_VERSION}.png")
        card.save(card_path, "PNG")
        size_kb = os.path.getsize(card_path) / 1024
        print(f"wrote {card_path} {card.size} {card.mode} ({size_kb:.1f} KB)")

    # Generate notif-192 icon
    notif_icon = render_notif_icon(master_art)
    notif_path = os.path.join(icons_dir, f"notif-192.{NOTIF_ICON_VERSION}.png")
    notif_icon.save(notif_path, "PNG")
    size_kb = os.path.getsize(notif_path) / 1024
    print(f"wrote {notif_path} {notif_icon.size} {notif_icon.mode} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
