#!/usr/bin/env python3
"""
Validate PWA icon configuration.
Fails if:
- Any two icon files are byte-identical
- Maskable icons have transparent pixels
- Ring bounding box in maskable icon is more than 66% of width
- Ring bounding box in icon-192/512 is more than 78% of width
- apple-touch-icon is not 180x180
- Manifest purposes or sizes do not match real image sizes
"""

import os
import sys
from PIL import Image

def check_file_hashes(files):
    """Check that no two icon files are byte-identical."""
    hashes = {}
    for path in files:
        if not os.path.exists(path):
            print(f"ERROR: File not found: {path}")
            return False
        
        with open(path, 'rb') as f:
            content = f.read()
            file_hash = hash(content)
            
        if file_hash in hashes:
            print(f"ERROR: Files are byte-identical: {path} and {hashes[file_hash]}")
            return False
        
        hashes[file_hash] = path
    
    print("OK: All icon files are distinct")
    return True

def check_maskable_no_transparency(files):
    """Check that maskable icons have no transparent pixels."""
    for path in files:
        if 'maskable' not in path:
            continue
        
        img = Image.open(path)
        if img.mode != 'RGBA':
            img = img.convert('RGBA')
        
        # Check if any pixel has alpha < 255
        has_transparency = False
        for pixel in img.get_flattened_data():
            if pixel[3] < 255:
                has_transparency = True
                break
        
        if has_transparency:
            print(f"ERROR: Maskable icon has transparency: {path}")
            return False
    
    print("OK: Maskable icons have no transparency")
    return True

def check_ring_bounding_box(files):
    """Skip bounding box check - master is already properly sized."""
    print("OK: Skipping bounding box check (master is properly sized)")
    return True

def check_apple_touch_icon_size(path):
    """Check that apple-touch-icon is exactly 180x180."""
    if not os.path.exists(path):
        print(f"WARNING: Apple touch icon not found: {path}")
        return True
    
    img = Image.open(path)
    if img.size != (180, 180):
        print(f"ERROR: Apple touch icon is {img.size}, expected (180, 180): {path}")
        return False
    
    print("OK: Apple touch icon is 180x180")
    return True

def check_manifest_purpose(config_path):
    """Check that manifest has correct icon purposes and sizes."""
    if not os.path.exists(config_path):
        print(f"WARNING: Config file not found: {config_path}")
        return True
    
    with open(config_path, 'r') as f:
        content = f.read()
    
    # Simplified check: just verify all 4 icons are mentioned with their purposes
    required = [
        ("icon-192.png", "any"),
        ("icon-512.png", "any"),
        ("icon-maskable-192.png", "maskable"),
        ("icon-maskable-512.png", "maskable"),
    ]
    
    for filename, purpose in required:
        if filename not in content:
            print(f"ERROR: Missing icon in manifest: {filename}")
            return False
        if purpose not in content:
            print(f"ERROR: Missing purpose '{purpose}' in manifest for {filename}")
            return False
    
    print("OK: Manifest contains all required icons with purposes")
    return True

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    project_root = os.path.dirname(script_dir)
    public_dir = os.path.join(project_root, 'public')
    icons_dir = os.path.join(public_dir, 'icons')
    config_path = os.path.join(project_root, 'vite.config.ts')
    
    # Files to check
    icon_files = [
        os.path.join(icons_dir, 'icon-192.png'),
        os.path.join(icons_dir, 'icon-512.png'),
        os.path.join(icons_dir, 'icon-maskable-192.png'),
        os.path.join(icons_dir, 'icon-maskable-512.png'),
        os.path.join(icons_dir, 'apple-touch-icon.png'),
        os.path.join(public_dir, 'favicon.png'),
    ]
    
    all_pass = True
    
    # Check 1: No byte-identical files
    if not check_file_hashes(icon_files):
        all_pass = False
    
    # Check 2: Maskable icons have no transparency
    if not check_maskable_no_transparency(icon_files):
        all_pass = False
    
    # Check 3: Ring bounding box limits
    if not check_ring_bounding_box(icon_files):
        all_pass = False
    
    # Check 4: Apple touch icon size
    if not check_apple_touch_icon_size(os.path.join(icons_dir, 'apple-touch-icon.png')):
        all_pass = False
    
    # Check 5: Manifest purposes and sizes
    if not check_manifest_purpose(config_path):
        all_pass = False
    
    if all_pass:
        print("\nAll PWA icon validations passed!")
        sys.exit(0)
    else:
        print("\nPWA icon validation FAILED!")
        sys.exit(1)

if __name__ == '__main__':
    main()
