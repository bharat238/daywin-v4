import json
import os
import sys
from PIL import Image

def validate():
    dist_dir = os.path.abspath('dist')
    if not os.path.isdir(dist_dir):
        print("FAIL: dist directory does not exist.")
        sys.exit(1)

    print("Checking production build artifacts...")

    # 1. Check index.html
    index_path = os.path.join(dist_dir, 'index.html')
    if not os.path.exists(index_path):
        print("FAIL: dist/index.html is missing.")
        sys.exit(1)
    with open(index_path, 'r', encoding='utf-8') as f:
        html = f.read()

    # Check manifest link
    if 'rel="manifest"' not in html:
        print("FAIL: manifest link missing in dist/index.html")
        sys.exit(1)
    print("PASS: dist/index.html has rel='manifest'")

    # Check favicon and apple-touch-icon
    if 'rel="icon"' not in html:
        print("FAIL: favicon link missing in dist/index.html")
        sys.exit(1)
    if 'rel="apple-touch-icon"' not in html:
        print("FAIL: apple-touch-icon link missing in dist/index.html")
        sys.exit(1)
    print("PASS: dist/index.html has favicon and apple-touch-icon links")

    # Check meta tags
    for meta in ['viewport', 'theme-color', 'apple-mobile-web-app-capable']:
        if meta not in html:
            print(f"FAIL: meta {meta} missing in dist/index.html")
            sys.exit(1)
    print("PASS: essential PWA meta tags present in dist/index.html")

    # 2. Check manifest.webmanifest
    manifest_path = os.path.join(dist_dir, 'manifest.webmanifest')
    if not os.path.exists(manifest_path):
        print("FAIL: dist/manifest.webmanifest is missing.")
        sys.exit(1)

    try:
        with open(manifest_path, 'r', encoding='utf-8') as f:
            manifest = json.load(f)
    except Exception as e:
        print(f"FAIL: manifest is not valid JSON: {e}")
        sys.exit(1)
    print("PASS: dist/manifest.webmanifest is valid JSON")

    # Validate required fields
    required_fields = ['name', 'short_name', 'description', 'start_url', 'display', 'background_color', 'theme_color', 'icons']
    for field in required_fields:
        if field not in manifest:
            print(f"FAIL: manifest field {field} is missing")
            sys.exit(1)
    print("PASS: all required manifest fields are present")

    # Verify icons in manifest resolve to real files
    icons = manifest.get('icons', [])
    if not icons:
        print("FAIL: manifest has no icons")
        sys.exit(1)

    for idx, icon in enumerate(icons):
        src = icon['src']
        # Remove leading slash or relative prefix if needed
        clean_src = src.lstrip('./').lstrip('/')
        icon_path = os.path.join(dist_dir, clean_src)
        if not os.path.exists(icon_path):
            print(f"FAIL: icon {src} (resolved to {icon_path}) does not exist in dist")
            sys.exit(1)

        im = Image.open(icon_path)
        sizes_str = icon['sizes']
        expected_w, expected_h = map(int, sizes_str.split('x'))
        if im.size != (expected_w, expected_h):
            print(f"FAIL: icon {src} dimensions mismatch. Expected {expected_w}x{expected_h}, got {im.size}")
            sys.exit(1)
        if im.format != 'PNG':
            print(f"FAIL: icon {src} is not a valid PNG (format={im.format})")
            sys.exit(1)
        print(f"PASS: manifest icon [{idx}] {src} verified ({im.format}, {im.size})")

    # Check apple-touch-icon
    apple_icon_path = os.path.join(dist_dir, 'icons', 'apple-touch-icon.png')
    if not os.path.exists(apple_icon_path):
        print("FAIL: apple-touch-icon.png missing from dist/icons/")
        sys.exit(1)
    apple_im = Image.open(apple_icon_path)
    if apple_im.format != 'PNG' or apple_im.size != (180, 180):
        print(f"FAIL: apple-touch-icon.png invalid: {apple_im.format}, {apple_im.size}")
        sys.exit(1)
    print("PASS: dist/icons/apple-touch-icon.png verified (PNG, 180x180)")

    # 3. Check service worker
    sw_path = os.path.join(dist_dir, 'sw.js')
    if not os.path.exists(sw_path):
        print("FAIL: dist/sw.js is missing")
        sys.exit(1)
    with open(sw_path, 'r', encoding='utf-8') as f:
        sw_content = f.read()
    if 'precacheAndRoute' not in sw_content and 'workbox' not in sw_content:
        print("FAIL: dist/sw.js does not contain workbox precaching logic")
        sys.exit(1)
    print("PASS: dist/sw.js verified with workbox precaching")

    print("\nALL PWA STATIC VERIFICATION CHECKS PASSED SUCCESSFULLY!")

if __name__ == '__main__':
    validate()
