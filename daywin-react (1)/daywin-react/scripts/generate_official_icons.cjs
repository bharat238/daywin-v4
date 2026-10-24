const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');

const scriptsDir = __dirname;
const reactRoot = path.resolve(scriptsDir, '..');
const publicDir = path.join(reactRoot, 'public');
const iconsDir = path.join(publicDir, 'icons');
const flutterDir = path.resolve(reactRoot, '../../DayWin_Flutter_Updated_Project/DayWin_Flutter');
const flutterIconDir = path.join(flutterDir, 'assets/icon');
const androidResDir = path.resolve(reactRoot, '../../DayWinAndroid/app/src/main/res');

fs.mkdirSync(iconsDir, { recursive: true });
fs.mkdirSync(flutterIconDir, { recursive: true });

const fontPath = path.join(scriptsDir, 'Urbanist-800.ttf');
const fontBuf = fs.readFileSync(fontPath);
const fontBase64 = fontBuf.toString('base64');

// Exact geometry calculations according to <design_spec>
// White rounded tile (radius 27 percent), 4 concentric rings,
// stroke = size/15, ring step = stroke x 1.3, outer radius 0.84 x size/2.
// Colours outer to inner: #5F6368, #1A73E8, #9334E6, #F9AB00.
// Fill 100, 88, 72, 56 percent, start at 12 o'clock, round caps, 14 percent tracks, end dot on rings below 100 percent.
// Centre text "87%" Urbanist 800, colour #12805C, font size 11.5 percent of icon, vertically centred, fully inside the inner ring.
const size = 1024;
const cx = size / 2; // 512
const cy = size / 2; // 512
const stroke = size / 15; // 68.2667
const step = stroke * 1.3; // 88.7467
const outerRadius = 0.84 * (size / 2); // 430.08
const r0 = outerRadius; // 430.08
const r1 = r0 - step; // 341.3333
const r2 = r1 - step; // 252.5867
const r3 = r2 - step; // 163.8400
const tileRadius = size * 0.27; // 276.48 (27 percent)
const fontSize = size * 0.115; // 117.76 (11.5 percent)

function getArcD(r, fill) {
  const startAngle = -Math.PI / 2;
  const span = fill * 2 * Math.PI;
  const endAngle = startAngle + span;
  const startX = (cx + r * Math.cos(startAngle)).toFixed(4);
  const startY = (cy + r * Math.sin(startAngle)).toFixed(4);
  const endX = (cx + r * Math.cos(endAngle)).toFixed(4);
  const endY = (cy + r * Math.sin(endAngle)).toFixed(4);
  const largeArc = fill > 0.5 ? 1 : 0;
  return {
    d: `M ${startX} ${startY} A ${r.toFixed(4)} ${r.toFixed(4)} 0 ${largeArc} 1 ${endX} ${endY}`,
    endX,
    endY
  };
}

const arc1 = getArcD(r1, 0.88);
const arc2 = getArcD(r2, 0.72);
const arc3 = getArcD(r3, 0.56);

function buildArtSvg(scale = 1.0) {
  const transform = scale !== 1.0 ? ` transform="translate(${cx}, ${cy}) scale(${scale}) translate(-${cx}, -${cy})"` : '';
  return `
    <g id="daywin-art"${transform}>
      <!-- Background Tracks (14 percent opacity) -->
      <circle cx="${cx}" cy="${cy}" r="${r0.toFixed(4)}" stroke="#5F6368" stroke-width="${stroke.toFixed(4)}" fill="none" opacity="0.14" />
      <circle cx="${cx}" cy="${cy}" r="${r1.toFixed(4)}" stroke="#1A73E8" stroke-width="${stroke.toFixed(4)}" fill="none" opacity="0.14" />
      <circle cx="${cx}" cy="${cy}" r="${r2.toFixed(4)}" stroke="#9334E6" stroke-width="${stroke.toFixed(4)}" fill="none" opacity="0.14" />
      <circle cx="${cx}" cy="${cy}" r="${r3.toFixed(4)}" stroke="#F9AB00" stroke-width="${stroke.toFixed(4)}" fill="none" opacity="0.14" />

      <!-- Progress Rings -->
      <!-- Ring 0: 100% fill, #5F6368 -->
      <circle cx="${cx}" cy="${cy}" r="${r0.toFixed(4)}" stroke="#5F6368" stroke-width="${stroke.toFixed(4)}" fill="none" />

      <!-- Ring 1: 88% fill, #1A73E8, round caps, end dot -->
      <path d="${arc1.d}" stroke="#1A73E8" stroke-width="${stroke.toFixed(4)}" stroke-linecap="round" fill="none" />
      <circle cx="${arc1.endX}" cy="${arc1.endY}" r="${(stroke / 2).toFixed(4)}" fill="#1A73E8" />

      <!-- Ring 2: 72% fill, #9334E6, round caps, end dot -->
      <path d="${arc2.d}" stroke="#9334E6" stroke-width="${stroke.toFixed(4)}" stroke-linecap="round" fill="none" />
      <circle cx="${arc2.endX}" cy="${arc2.endY}" r="${(stroke / 2).toFixed(4)}" fill="#9334E6" />

      <!-- Ring 3: 56% fill, #F9AB00, round caps, end dot -->
      <path d="${arc3.d}" stroke="#F9AB00" stroke-width="${stroke.toFixed(4)}" stroke-linecap="round" fill="none" />
      <circle cx="${arc3.endX}" cy="${arc3.endY}" r="${(stroke / 2).toFixed(4)}" fill="#F9AB00" />

      <!-- Centre text: '87%' Urbanist 800, colour #12805C, font size 11.5% of icon, vertically centred, inside inner ring -->
      <text x="${cx}" y="${cy}" font-family="Urbanist, sans-serif" font-weight="800" font-size="${fontSize.toFixed(2)}" fill="#12805C" text-anchor="middle" dominant-baseline="central">87%</text>
    </g>`;
}

const fontFaceStyle = `
    @font-face {
      font-family: 'Urbanist';
      font-style: normal;
      font-weight: 800;
      src: url('data:font/truetype;charset=utf-8;base64,${fontBase64}') format('truetype');
    }`;

// 1. Master SVG (Single source of truth)
const masterSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <style>${fontFaceStyle}
    </style>
  </defs>
  <!-- White rounded tile (radius 27 percent) -->
  <rect id="tile" width="1024" height="1024" rx="${tileRadius.toFixed(2)}" ry="${tileRadius.toFixed(2)}" fill="#FFFFFF" />
  ${buildArtSvg(1.0)}
</svg>`;

// 2. Adaptive Foreground SVG (transparent canvas, art scaled to 62 percent)
const adaptiveForegroundSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <style>${fontFaceStyle}
    </style>
  </defs>
  ${buildArtSvg(0.62)}
</svg>`;

// 3. Maskable SVG (full-bleed white, art scaled to 74 percent)
const maskableSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <style>${fontFaceStyle}
    </style>
  </defs>
  <!-- Full-bleed white background -->
  <rect width="1024" height="1024" fill="#FFFFFF" />
  ${buildArtSvg(0.74)}
</svg>`;

// 4. Apple Touch SVG (full-bleed white, art scaled to 78 percent)
const appleTouchSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <style>${fontFaceStyle}
    </style>
  </defs>
  <!-- Full-bleed white background -->
  <rect width="1024" height="1024" fill="#FFFFFF" />
  ${buildArtSvg(0.78)}
</svg>`;

function renderSvg(svgString, targetWidth) {
  const resvg = new Resvg(svgString, {
    fitTo: {
      mode: 'width',
      value: targetWidth
    },
    font: {
      fontFiles: [fontPath],
      defaultFontFamily: 'Urbanist'
    }
  });
  const pngData = resvg.render();
  return pngData.asPng();
}

console.log('Rendering all icon files from single source master SVG...');

// Render core deliverable files
const iconMaster1024 = renderSvg(masterSvg, 1024);
const icon512 = renderSvg(masterSvg, 512);
const icon192 = renderSvg(masterSvg, 192);
const adaptiveForeground1024 = renderSvg(adaptiveForegroundSvg, 1024);
const maskable512 = renderSvg(maskableSvg, 512);
// Make icon-maskable-192 by rendering maskable SVG at 192 (or resizing maskable_512 to 192)
const maskable192 = renderSvg(maskableSvg, 192);
const appleTouch180 = renderSvg(appleTouchSvg, 180);
const favicon64 = renderSvg(masterSvg, 64);
const favicon48 = renderSvg(masterSvg, 48);

// Save master SVG to public/icon_master.svg, public/favicon.svg, and icons/
fs.writeFileSync(path.join(publicDir, 'icon_master.svg'), masterSvg, 'utf-8');
fs.writeFileSync(path.join(publicDir, 'favicon.svg'), masterSvg, 'utf-8');
fs.writeFileSync(path.join(iconsDir, 'icon_master.svg'), masterSvg, 'utf-8');
fs.writeFileSync(path.join(iconsDir, 'favicon.svg'), masterSvg, 'utf-8');

// PWA icons in public/icons/
fs.writeFileSync(path.join(iconsDir, 'icon-192.png'), icon192);
fs.writeFileSync(path.join(iconsDir, 'icon-512.png'), icon512);
fs.writeFileSync(path.join(iconsDir, 'icon-maskable-192.png'), maskable192);
fs.writeFileSync(path.join(iconsDir, 'icon-maskable-512.png'), maskable512);
fs.writeFileSync(path.join(iconsDir, 'apple-touch-icon.png'), appleTouch180);

// Files specified in <files_provided>
fs.writeFileSync(path.join(iconsDir, 'icon_master_1024.png'), iconMaster1024);
fs.writeFileSync(path.join(iconsDir, 'icon_512.png'), icon512);
fs.writeFileSync(path.join(iconsDir, 'icon_192.png'), icon192);
fs.writeFileSync(path.join(iconsDir, 'adaptive_foreground_1024.png'), adaptiveForeground1024);
fs.writeFileSync(path.join(iconsDir, 'maskable_512.png'), maskable512);
fs.writeFileSync(path.join(iconsDir, 'apple_touch_180.png'), appleTouch180);

// Also copy to public root for fallback/header/compat
fs.writeFileSync(path.join(publicDir, 'favicon.png'), favicon64);
fs.writeFileSync(path.join(publicDir, 'daywin-icon-color.png'), icon512);
fs.writeFileSync(path.join(publicDir, 'daywin-icon-header.png'), icon192);

// Copy to DayWin_Flutter assets/icon/
fs.writeFileSync(path.join(flutterIconDir, 'icon_master.svg'), masterSvg, 'utf-8');
fs.writeFileSync(path.join(flutterIconDir, 'icon_master_1024.png'), iconMaster1024);
fs.writeFileSync(path.join(flutterIconDir, 'icon_512.png'), icon512);
fs.writeFileSync(path.join(flutterIconDir, 'icon_192.png'), icon192);
fs.writeFileSync(path.join(flutterIconDir, 'adaptive_foreground_1024.png'), adaptiveForeground1024);
fs.writeFileSync(path.join(flutterIconDir, 'maskable_512.png'), maskable512);
fs.writeFileSync(path.join(flutterIconDir, 'apple_touch_180.png'), appleTouch180);

// Write/update Android mipmap resources if Android directory exists
if (fs.existsSync(androidResDir)) {
  const densities = [
    { dir: 'mipmap-mdpi', size: 48 },
    { dir: 'mipmap-hdpi', size: 72 },
    { dir: 'mipmap-xhdpi', size: 96 },
    { dir: 'mipmap-xxhdpi', size: 144 },
    { dir: 'mipmap-xxxhdpi', size: 192 },
  ];

  densities.forEach(({ dir, size }) => {
    const dPath = path.join(androidResDir, dir);
    fs.mkdirSync(dPath, { recursive: true });
    const imgBuf = renderSvg(masterSvg, size);
    fs.writeFileSync(path.join(dPath, 'ic_launcher.png'), imgBuf);
    fs.writeFileSync(path.join(dPath, 'ic_launcher_round.png'), imgBuf);
  });

  // Android adaptive icon (v26+)
  const anyDpiDir = path.join(androidResDir, 'mipmap-anydpi-v26');
  const drawableDir = path.join(androidResDir, 'drawable');
  fs.mkdirSync(anyDpiDir, { recursive: true });
  fs.mkdirSync(drawableDir, { recursive: true });

  // Foreground for adaptive launcher icon (432x432 for 108dp @ 4x)
  const foreground432 = renderSvg(adaptiveForegroundSvg, 432);
  fs.writeFileSync(path.join(drawableDir, 'ic_launcher_foreground.png'), foreground432);

  // Background XML
  const bgXml = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M0,0h108v108h-108z" />
</vector>`;
  fs.writeFileSync(path.join(drawableDir, 'ic_launcher_background.xml'), bgXml, 'utf-8');

  // ic_launcher.xml with background, foreground, and monochrome layer for Android 13
  const adaptiveLauncherXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>`;

  fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher.xml'), adaptiveLauncherXml, 'utf-8');
  fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher_round.xml'), adaptiveLauncherXml, 'utf-8');
  console.log('Android adaptive mipmaps and drawables generated successfully!');
}

console.log('All DayWin official icons and deliverables generated successfully!');
