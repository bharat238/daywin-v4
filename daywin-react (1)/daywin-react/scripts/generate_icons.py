#!/usr/bin/env python3
"""
Generate all DayWin PWA icons from a single master PNG.
LOCAL-ONLY TOOL: Run this locally, commit the generated PNGs.
Vercel does not run this script.

Usage:
  pip install pillow
  python scripts/generate_icons.py
"""

from PIL import Image, ImageDraw
import os
import sys

# Ring diameter fractions for each icon type
FRACTION_ANY = 0.60           # icon-192/512 (purpose any): 60% ring diameter
FRACTION_MASKABLE = 0.55     # maskable icons: 55% to fit in safe zone
FRACTION_APPLE = 0.69        # apple-touch-icon: 69% (iOS safe zone)
FRACTION_FAVICON = 0.94      # favicon: 94% (full visibility)
BORDER_RADIUS_ANY = 0.22     # Rounded tile radius for "any" icons
ICON_VERSION = "v2"           # Version suffix for cache busting

def load_master(path):
    """Load the master icon."""
    return Image.open(path).convert('RGBA')

def resize_with_supersample(img, target_size):
    """
    Resize image with 4x supersampling for better quality.
    """
    supersample = target_size * 4
    img_upsampled = img.resize((supersample, supersample), Image.Resampling.LANCZOS)
    return img_upsampled.resize((target_size, target_size), Image.Resampling.LANCZOS)

def create_rounded_tile(master, size, ring_fraction):
    """
    Create a rounded-square tile with white background.
    Ring diameter is ring_fraction of the canvas.
    """
    # Create white rounded square background
    img = Image.new('RGBA', (size, size), (255, 255, 255, 255))
    draw = ImageDraw.Draw(img)
    
    # Draw rounded rectangle
    radius = int(size * BORDER_RADIUS_ANY)
    draw.rounded_rectangle(
        [(0, 0), (size, size)],
        radius=radius,
        fill=(255, 255, 255, 255)
    )
    
    # Calculate art size based on ring fraction
    art_size = int(size * ring_fraction)
    
    # Resize master to target size with supersampling
    art_resized = resize_with_supersample(master, art_size)
    
    # Create a temporary canvas for the master art
    temp = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    offset = (size - art_size) // 2
    temp.paste(art_resized, (offset, offset))
    
    # Create a mask for the rounded corners
    mask = Image.new('L', (size, size), 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.rounded_rectangle(
        [(0, 0), (size, size)],
        radius=radius,
        fill=255
    )
    
    # Apply mask to the art
    temp.putalpha(mask)
    
    # Composite the masked art onto the white background
    img = Image.alpha_composite(img, temp)
    
    return img

def create_any_icon(master, size):
    """
    Create icon for "any" purpose - use the master with 20% padding.
    Scale to 80% of size to prevent touching launcher edges.
    """
    # Scale to 80% to add padding around the icon
    art_size = int(size * 0.80)
    art_resized = resize_with_supersample(master, art_size)
    
    # Create transparent canvas and center the icon
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    offset = (size - art_size) // 2
    img.paste(art_resized, (offset, offset))
    
    return img

def create_maskable_icon(master, size, ring_fraction):
    """
    Create a full-bleed white square with no rounded corners.
    Ring diameter is ring_fraction of the canvas.
    """
    # Create white square background (no rounded corners)
    img = Image.new('RGBA', (size, size), (255, 255, 255, 255))
    
    # Calculate art size based on ring fraction
    art_size = int(size * ring_fraction)
    
    # Resize master to target size with supersampling
    art_resized = resize_with_supersample(master, art_size)
    
    # Convert to RGB to remove transparency, then paste
    art_rgb = Image.new('RGB', (art_size, art_size), (255, 255, 255))
    # Composite the master onto white background
    art_rgb.paste(art_resized, (0, 0), art_resized)
    
    # Center the art on the white background
    offset = (size - art_size) // 2
    img.paste(art_rgb, (offset, offset))
    
    return img

def create_apple_touch_icon(master, size=180):
    """
    Create Apple touch icon: exactly 180x180, opaque white, square corners.
    iOS adds rounded corners automatically.
    Must be fully opaque (no alpha channel).
    """
    img = Image.new('RGB', (size, size), (255, 255, 255))
    
    # Calculate art size
    art_size = int(size * FRACTION_APPLE)
    
    # Resize master to target size with supersampling
    art_resized = resize_with_supersample(master, art_size)
    
    # Convert to RGB to remove alpha, then paste
    art_rgb = Image.new('RGB', (art_size, art_size), (255, 255, 255))
    art_rgb.paste(art_resized, (0, 0), art_resized)
    
    # Center the art
    offset = (size - art_size) // 2
    img.paste(art_rgb, (offset, offset))
    
    return img

def create_favicon(master, size=64):
    """Create favicon: transparent, ring diameter FRACTION_FAVICON."""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    
    # Calculate art size
    art_size = int(size * FRACTION_FAVICON)
    
    # Resize master to target size with supersampling
    art_resized = resize_with_supersample(master, art_size)
    
    # Center the art
    offset = (size - art_size) // 2
    img.paste(art_resized, (offset, offset))
    
    return img

def create_favicon_ico(master):
    """Create favicon.ico with multiple sizes (16, 32, 48, 64)."""
    from PIL import Image
    
    sizes = [16, 32, 48, 64]
    images = []
    
    for size in sizes:
        img = create_favicon(master, size)
        images.append(img)
    
    return images

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    project_root = os.path.dirname(script_dir)
    public_dir = os.path.join(project_root, 'public')
    icons_dir = os.path.join(public_dir, 'icons')
    
    # Try to find master icon
    master_path = os.path.join(script_dir, 'icon_master.png')
    if not os.path.exists(master_path):
        master_path = os.path.join(icons_dir, 'icon_master_1024.png')
    
    if not os.path.exists(master_path):
        print(f"Error: Master icon not found. Tried:")
        print(f"  - {os.path.join(script_dir, 'icon_master.png')}")
        print(f"  - {os.path.join(icons_dir, 'icon_master_1024.png')}")
        sys.exit(1)
    
    print(f"Loading master icon from {master_path}")
    master = load_master(master_path)
    
    # Ensure output directories exist
    os.makedirs(icons_dir, exist_ok=True)
    os.makedirs(public_dir, exist_ok=True)
    
    # Generate icons with version suffix for cache busting
    outputs = [
        # Direct icons for "any" purpose (no white background)
        (create_any_icon(master, 192), os.path.join(icons_dir, f'icon-192.{ICON_VERSION}.png')),
        (create_any_icon(master, 512), os.path.join(icons_dir, f'icon-512.{ICON_VERSION}.png')),
        
        # Full-bleed maskable icons
        (create_maskable_icon(master, 192, FRACTION_MASKABLE), os.path.join(icons_dir, f'icon-maskable-192.{ICON_VERSION}.png')),
        (create_maskable_icon(master, 512, FRACTION_MASKABLE), os.path.join(icons_dir, f'icon-maskable-512.{ICON_VERSION}.png')),
        
        # Apple touch icon
        (create_apple_touch_icon(master, 180), os.path.join(icons_dir, f'apple-touch-icon.{ICON_VERSION}.png')),
        
        # Favicon
        (create_favicon(master, 64), os.path.join(public_dir, 'favicon.png')),
    ]
    
    for img, path in outputs:
        img.save(path, 'PNG')
        print(f"Generated: {path}")
    
    # Generate favicon.ico
    favicon_ico_images = create_favicon_ico(master)
    favicon_ico_path = os.path.join(public_dir, 'favicon.ico')
    favicon_ico_images[0].save(
        favicon_ico_path,
        format='ICO',
        sizes=[(img.width, img.height) for img in favicon_ico_images]
    )
    print(f"Generated: {favicon_ico_path}")
    
    print("\nAll icons generated successfully!")

if __name__ == '__main__':
    main()
