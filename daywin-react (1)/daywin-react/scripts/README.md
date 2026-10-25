# Icon Generation Scripts

## generate_icons.py (Local-Only Tool)

This script generates all PWA icons from a single master PNG. It is a **local-only tool** and should not be run on Vercel or in CI/CD.

### Prerequisites

```bash
pip install pillow
```

### Usage

```bash
python scripts/generate_icons.py
```

### Master Icon

The script looks for the master icon in this order:
1. `scripts/icon_master.png` (preferred)
2. `public/icons/icon_master_1024.png` (fallback)

Place your master icon artwork in `scripts/icon_master.png` before running the script.

### Generated Icons

The script generates the following icons with proper padding:

- `public/icons/icon-192.v3.png` - 192x192, white rounded tile, 66% ring diameter
- `public/icons/icon-512.v3.png` - 512x512, white rounded tile, 66% ring diameter
- `public/icons/icon-maskable-192.v3.png` - 192x192, full-bleed white, 58% ring diameter
- `public/icons/icon-maskable-512.v3.png` - 512x512, full-bleed white, 58% ring diameter
- `public/icons/apple-touch-icon.v3.png` - 180x180, opaque white, 66% ring diameter
- `public/favicon.png` - 64x64, transparent, 94% ring diameter
- `public/favicon.ico` - Multi-size favicon (16, 32, 48, 64)

### Workflow

1. Place your master icon in `scripts/icon_master.png`
2. Run `python scripts/generate_icons.py`
3. Commit the generated PNG files to Git
4. Push to trigger Vercel deployment

The generated PNG files are committed to the repository, so Vercel can serve them without needing to run the Python script.

## validate_pwa.mjs (Build Validation)

This Node.js script runs automatically after the build (`npm run postbuild`) to validate that:

- All icon files are byte-distinct (no duplicates)
- Icon dimensions match their manifest "sizes" declarations
- Apple touch icon is exactly 180x180
- Manifest has correct icon entries with proper purposes

It reads PNG dimensions from the IHDR header without external dependencies, so it can run on Vercel.

### Manual Usage

```bash
node scripts/validate_pwa.mjs
```

This script is run automatically as part of `npm run build` via the `postbuild` hook.


## Ring size rule
Fractions are the REAL ring width divided by the canvas (the master is trimmed to its rings first).
`validate_pwa.mjs` measures this from pixels on every build. Bump `ICON_VERSION` whenever the art changes.
