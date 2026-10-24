#!/usr/bin/env python3
"""
Validate PWA icon configuration.
Fails if:
- Any two icon files are byte-identical
- Maskable icons have transparent pixels
- Manifest purposes are wrong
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
        for pixel in img.getdata():
            if pixel[3] < 255:
                has_transparency = True
                break
        
        if has_transparency:
            print(f"ERROR: Maskable icon has transparency: {path}")
            return False
    
    print("OK: Maskable icons have no transparency")
    return True

def check_manifest_purpose(config_path):
    """Check that manifest has correct icon purposes."""
    if not os.path.exists(config_path):
        print(f"WARNING: Config file not found: {config_path}")
        return True  # Skip this check if file doesn't exist
    
    with open(config_path, 'r') as f:
        content = f.read()
    
    # Check for proper icon entries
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
        
        # Check that the purpose is correct
        # Look for the icon entry and verify purpose
        lines = content.split('\n')
        found_correct = False
        for i, line in enumerate(lines):
            if filename in line:
                # Check next few lines for purpose
                for j in range(i, min(i + 5, len(lines))):
                    if f'purpose: "{purpose}"' in lines[j] or f"purpose: '{purpose}'" in lines[j]:
                        found_correct = True
                        break
                break
        
        if not found_correct:
            print(f"ERROR: Icon {filename} missing or has wrong purpose (expected: {purpose})")
            return False
    
    print("OK: Manifest icon purposes are correct")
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
    
    # Check 3: Manifest purposes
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
