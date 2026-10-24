#!/usr/bin/env python3
"""
Generate all DayWin PWA icons from a single master PNG.
Ensures each icon variant is correctly shaped for its purpose.
"""

from PIL import Image, ImageDraw
import os
import sys

def load_master(path):
    """Load the master icon."""
    return Image.open(path).convert('RGBA')

def create_rounded_tile(master, size, border_radius_pct=0.24):
    """
    Create a rounded-square tile with white background.
    Art fills about 90% of the tile.
    """
    # Create white rounded square background
    img = Image.new('RGBA', (size, size), (255, 255, 255, 255))
    draw = ImageDraw.Draw(img)
    
    # Draw rounded rectangle (white background is already there, just need mask)
    radius = int(size * border_radius_pct)
    draw.rounded_rectangle(
        [(0, 0), (size, size)],
        radius=radius,
        fill=(255, 255, 255, 255)
    )
    
    # Resize master to 90% of size and center it
    art_size = int(size * 0.90)
    master_resized = master.resize((art_size, art_size), Image.Resampling.LANCZOS)
    
    # Create a temporary canvas for the master art
    temp = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    offset = (size - art_size) // 2
    temp.paste(master_resized, (offset, offset))
    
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

def create_maskable_icon(master, size):
    """
    Create a full-bleed white square with no rounded corners.
    All art inside the central 80% safe circle (radius 0.4 x size).
    """
    # Create white square background (no rounded corners)
    img = Image.new('RGBA', (size, size), (255, 255, 255, 255))
    
    # Calculate safe zone: central 80% = radius 0.4 x size
    safe_radius = int(size * 0.4)
    center = size // 2
    
    # Resize master to fit inside safe circle
    # Safe circle diameter = safe_radius * 2 = 0.8 * size
    art_size = int(size * 0.7)  # 70% to leave some padding inside safe zone
    master_resized = master.resize((art_size, art_size), Image.Resampling.LANCZOS)
    
    # Create a temporary canvas for the master art
    temp = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    offset = (size - art_size) // 2
    temp.paste(master_resized, (offset, offset))
    
    # Create circular mask for safe zone
    mask = Image.new('L', (size, size), 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.ellipse(
        [
            (center - safe_radius, center - safe_radius),
            (center + safe_radius, center + safe_radius)
        ],
        fill=255
    )
    
    # Apply mask to the art
    temp.putalpha(mask)
    
    # Composite the masked art onto the white background
    img = Image.alpha_composite(img, temp)
    
    return img

def create_apple_touch_icon(master, size=180):
    """
    Create Apple touch icon: 180x180, opaque, square corners.
    iOS adds rounded corners automatically.
    """
    img = Image.new('RGBA', (size, size), (255, 255, 255, 255))
    
    # Resize master to 90% and center
    art_size = int(size * 0.90)
    master_resized = master.resize((art_size, art_size), Image.Resampling.LANCZOS)
    offset = (size - art_size) // 2
    img.paste(master_resized, (offset, offset))
    
    return img

def create_favicon(master, size=32):
    """Create small favicon."""
    img = Image.new('RGBA', (size, size), (255, 255, 255, 255))
    
    # Resize master to 85% and center
    art_size = int(size * 0.85)
    master_resized = master.resize((art_size, art_size), Image.Resampling.LANCZOS)
    offset = (size - art_size) // 2
    img.paste(master_resized, (offset, offset))
    
    return img

def create_header_icon(master, size=96):
    """Create header icon with white tile."""
    return create_rounded_tile(master, size, border_radius_pct=0.24)

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    project_root = os.path.dirname(script_dir)
    public_dir = os.path.join(project_root, 'public')
    icons_dir = os.path.join(public_dir, 'icons')
    
    master_path = os.path.join(icons_dir, 'icon-master-original.png')
    
    if not os.path.exists(master_path):
        print(f"Error: Master icon not found at {master_path}")
        sys.exit(1)
    
    print(f"Loading master icon from {master_path}")
    master = load_master(master_path)
    
    # Ensure output directories exist
    os.makedirs(icons_dir, exist_ok=True)
    os.makedirs(public_dir, exist_ok=True)
    
    # Generate icons
    outputs = [
        # Rounded-square tiles for "any" purpose
        (create_rounded_tile(master, 192), os.path.join(icons_dir, 'icon-192.png')),
        (create_rounded_tile(master, 512), os.path.join(icons_dir, 'icon-512.png')),
        
        # Full-bleed maskable icons
        (create_maskable_icon(master, 192), os.path.join(icons_dir, 'icon-maskable-192.png')),
        (create_maskable_icon(master, 512), os.path.join(icons_dir, 'icon-maskable-512.png')),
        
        # Apple touch icon
        (create_apple_touch_icon(master, 180), os.path.join(icons_dir, 'apple-touch-icon.png')),
        
        # Favicon
        (create_favicon(master, 32), os.path.join(public_dir, 'favicon.png')),
        
        # Header icon
        (create_header_icon(master, 96), os.path.join(public_dir, 'daywin-icon-header.png')),
    ]
    
    for img, path in outputs:
        img.save(path, 'PNG')
        print(f"Generated: {path}")
    
    print("\nAll icons generated successfully!")

if __name__ == '__main__':
    main()
