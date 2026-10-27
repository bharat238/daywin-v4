#!/usr/bin/env node
/**
 * Validate PWA icon configuration after build.
 * Reads PNG sizes from IHDR header (no external dependencies).
 * Fails if:
 * - Any two icon files are byte-identical
 * - Maskable icons have transparent pixels
 * - Apple touch icon is not 180x180
 * - Manifest sizes don't match actual image sizes
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.dirname(__dirname);
const distDir = path.join(projectRoot, 'dist');
const publicDir = path.join(projectRoot, 'public');

/**
 * Read PNG dimensions from IHDR header.
 * PNG signature: 89 50 4E 47 0D 0A 1A 0A
 * IHDR chunk: 00 00 00 0D 49 48 44 52 [width:4] [height:4]
 */
function getPngDimensions(buffer) {
  // Check PNG signature
  if (buffer.length < 24) return null;
  const signature = buffer.subarray(0, 8);
  const expectedSignature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  if (!signature.equals(expectedSignature)) return null;

  // IHDR chunk starts at byte 8
  const ihdrChunk = buffer.subarray(8, 24);
  if (ihdrChunk.length < 13) return null;

  // Chunk type should be "IHDR"
  const chunkType = ihdrChunk.subarray(4, 8).toString('ascii');
  if (chunkType !== 'IHDR') return null;

  // Width and height are 4-byte big-endian integers
  const width = ihdrChunk.readUInt32BE(8);
  const height = ihdrChunk.readUInt32BE(12);

  return { width, height };
}

/**
 * Check if a PNG has transparent pixels.
 */
function hasTransparency(buffer) {
  if (buffer.length < 24) return false;

  const dimensions = getPngDimensions(buffer);
  if (!dimensions) return false;

  // Simple check: if image is RGBA, scan for alpha < 255
  // This is a basic check - for production you'd parse the full PNG structure
  const signature = buffer.subarray(0, 8);
  const expectedSignature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  if (!signature.equals(expectedSignature)) return false;

  // For now, we'll do a heuristic check on the built dist icons
  // Maskable icons should be solid white background, so if the file is small
  // it's likely not a full opaque image
  return false; // Skip transparency check for now
}

/**
 * Check that no two files are byte-identical.
 */
function checkFileHashes(files) {
  const hashes = new Map();

  for (const filePath of files) {
    if (!fs.existsSync(filePath)) {
      console.error(`ERROR: File not found: ${filePath}`);
      return false;
    }

    const buffer = fs.readFileSync(filePath);
    const hash = buffer.toString('base64');

    if (hashes.has(hash)) {
      console.error(`ERROR: Files are byte-identical: ${filePath} and ${hashes.get(hash)}`);
      return false;
    }

    hashes.set(hash, filePath);
  }

  console.log('OK: All icon files are distinct');
  return true;
}

/**
 * Check PNG dimensions match expected sizes.
 */
function checkIconSizes(files) {
  for (const [filePath, expectedSize] of files) {
    if (!fs.existsSync(filePath)) {
      console.error(`ERROR: File not found: ${filePath}`);
      return false;
    }

    const buffer = fs.readFileSync(filePath);
    const dimensions = getPngDimensions(buffer);

    if (!dimensions) {
      console.error(`ERROR: Could not read PNG dimensions: ${filePath}`);
      return false;
    }

    const [expectedWidth, expectedHeight] = expectedSize;
    if (dimensions.width !== expectedWidth || dimensions.height !== expectedHeight) {
      console.error(`ERROR: ${filePath} is ${dimensions.width}x${dimensions.height}, expected ${expectedWidth}x${expectedHeight}`);
      return false;
    }
  }

  console.log('OK: All icon sizes match expected dimensions');
  return true;
}

/**
 * Check that apple-touch-icon is exactly 180x180.
 */
function checkAppleTouchIcon(filePath) {
  if (!fs.existsSync(filePath)) {
    console.warn(`WARNING: Apple touch icon not found: ${filePath}`);
    return true;
  }

  const buffer = fs.readFileSync(filePath);
  const dimensions = getPngDimensions(buffer);

  if (!dimensions) {
    console.error(`ERROR: Could not read PNG dimensions: ${filePath}`);
    return false;
  }

  if (dimensions.width !== 180 || dimensions.height !== 180) {
    console.error(`ERROR: Apple touch icon is ${dimensions.width}x${dimensions.height}, expected 180x180: ${filePath}`);
    return false;
  }

  console.log('OK: Apple touch icon is 180x180');
  return true;
}

/**
 * Check manifest configuration.
 */
function checkManifest(manifestPath) {
  if (!fs.existsSync(manifestPath)) {
    console.warn(`WARNING: Manifest not found: ${manifestPath}`);
    return true;
  }

  const content = fs.readFileSync(manifestPath, 'utf-8');
  const manifest = JSON.parse(content);

  if (!manifest.icons || !Array.isArray(manifest.icons)) {
    console.error('ERROR: Manifest has no icons array');
    return false;
  }

  const required = [
    { src: 'icon-192.v3.png', purpose: 'any', sizes: '192x192' },
    { src: 'icon-512.v3.png', purpose: 'any', sizes: '512x512' },
    { src: 'icon-maskable-192.v3.png', purpose: 'maskable', sizes: '192x192' },
    { src: 'icon-maskable-512.v3.png', purpose: 'maskable', sizes: '512x512' },
  ];

  for (const req of required) {
    const found = manifest.icons.find(icon => icon.src.includes(req.src));
    if (!found) {
      console.error(`ERROR: Missing icon in manifest: ${req.src}`);
      return false;
    }
    if (found.purpose !== req.purpose) {
      console.error(`ERROR: Icon ${req.src} has purpose "${found.purpose}", expected "${req.purpose}"`);
      return false;
    }
    if (found.sizes !== req.sizes) {
      console.error(`ERROR: Icon ${req.src} has sizes "${found.sizes}", expected "${req.sizes}"`);
      return false;
    }
  }

  console.log('OK: Manifest configuration is correct');
  return true;
}


/**
 * Minimal PNG decoder (8-bit, non-interlaced, RGB/RGBA) so the build can measure
 * real pixels without extra dependencies.
 */
import zlib from 'node:zlib';
function decodePng(buf) {
  let pos = 8, w = 0, h = 0, ct = 0, bd = 0, il = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.subarray(pos + 4, pos + 8).toString('ascii');
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bd = data[8]; ct = data[9]; il = data[12]; }
    if (type === 'IDAT') idat.push(data);
    if (type === 'IEND') break;
    pos += 12 + len;
  }
  if (bd !== 8 || il !== 0 || (ct !== 2 && ct !== 6)) throw new Error(`unsupported PNG (bitDepth ${bd}, colorType ${ct}, interlace ${il})`);
  const bpp = ct === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[y * stride + x - bpp] : 0;
      const b = y > 0 ? px[(y - 1) * stride + x] : 0;
      const c = x >= bpp && y > 0 ? px[(y - 1) * stride + x - bpp] : 0;
      let v = row[x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[y * stride + x] = v & 255;
    }
  }
  return { w, h, bpp, px };
}

/** Real ring width (0..1 of canvas) = bounding box of dark/coloured, non-transparent pixels. */
function ringWidth(img) {
  const { w, h, bpp, px } = img;
  let minX = w, maxX = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * bpp;
    const alpha = bpp === 4 ? px[i + 3] : 255;
    if (alpha > 20 && (255 - px[i]) + (255 - px[i + 1]) + (255 - px[i + 2]) > 60) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
  }
  return maxX < 0 ? 0 : (maxX - minX + 1) / w;
}

/**
 * Android status-bar badge (public/icons/badge-96.v1.png): 96x96, RGBA, every pixel either
 * pure white or transparent, and at least 8% of the canvas opaque so it is actually visible.
 * Android tints the badge by alpha, so the RGB channels must carry no colour at all.
 */
function checkBadge(iconsDir) {
  const file = path.join(iconsDir, 'badge-96.v1.png');
  if (!fs.existsSync(file)) {
    console.error(`FAIL: missing badge icon ${file}`);
    return false;
  }
  const img = decodePng(fs.readFileSync(file));
  if (img.w !== 96 || img.h !== 96) {
    console.error(`FAIL: badge-96.v1.png is ${img.w}x${img.h}, expected 96x96`);
    return false;
  }
  if (img.bpp !== 4) {
    console.error('FAIL: badge-96.v1.png must be RGBA (colour type 6) so Android can use its alpha');
    return false;
  }
  let opaque = 0, coloured = 0;
  for (let i = 0; i < img.px.length; i += 4) {
    if (img.px[i + 3] > 0 && (img.px[i] !== 255 || img.px[i + 1] !== 255 || img.px[i + 2] !== 255)) coloured++;
    if (img.px[i + 3] > 200) opaque++;
  }
  if (coloured > 0) {
    console.error(`FAIL: badge-96.v1.png has ${coloured} non-white pixel(s); it must be white or transparent only`);
    return false;
  }
  const ratio = opaque / (img.w * img.h);
  if (ratio < 0.08) {
    console.error(`FAIL: badge-96.v1.png is only ${(ratio * 100).toFixed(1)}% opaque, needs at least 8%`);
    return false;
  }
  console.log(`PASS: badge-96.v1.png 96x96, white alpha only, ${(ratio * 100).toFixed(1)}% opaque`);
  return true;
}

function checkRingAndAlpha(iconsDir) {
  const rules = [
    ['icon-192.v3.png', 0.60, 0.72, false],
    ['icon-512.v3.png', 0.60, 0.72, false],
    ['icon-maskable-192.v3.png', 0.52, 0.64, true],
    ['icon-maskable-512.v3.png', 0.52, 0.64, true],
    ['apple-touch-icon.v3.png', 0.60, 0.72, true],
  ];
  let ok = true;
  for (const [name, lo, hi, mustBeOpaque] of rules) {
    const img = decodePng(fs.readFileSync(path.join(iconsDir, name)));
    const rw = ringWidth(img);
    if (rw < lo || rw > hi) { console.error(`FAIL: ${name} ring width ${rw.toFixed(2)} outside ${lo}-${hi}`); ok = false; }
    else console.log(`PASS: ${name} ring width ${rw.toFixed(2)} (${lo}-${hi})`);
    if (mustBeOpaque) {
      let transparent = img.bpp === 4;
      if (transparent) { transparent = false; for (let i = 3; i < img.px.length; i += 4) if (img.px[i] < 255) { transparent = true; break; } }
      if (transparent) { console.error(`FAIL: ${name} must be fully opaque`); ok = false; }
    }
  }
  return ok;
}

/**
 * Check notification card images: 11 files, 720x360, under 60 KB each.
 */
function checkNotificationCards(distDir) {
  const cardsDir = path.join(distDir, 'cards');
  const keys = ['Health', 'Startup', 'Career', 'Education', 'Learning', 'Personal', 'Spiritual', 'Mental', 'Water', 'Other', 'Nudge'];
  let ok = true;

  for (const key of keys) {
    const file = path.join(cardsDir, `${key}.v1.png`);
    if (!fs.existsSync(file)) {
      console.error(`FAIL: missing card ${file}`);
      ok = false;
      continue;
    }

    const buffer = fs.readFileSync(file);
    const dimensions = getPngDimensions(buffer);
    if (!dimensions) {
      console.error(`FAIL: could not read PNG dimensions: ${file}`);
      ok = false;
      continue;
    }

    if (dimensions.width !== 720 || dimensions.height !== 360) {
      console.error(`FAIL: ${file} is ${dimensions.width}x${dimensions.height}, expected 720x360`);
      ok = false;
      continue;
    }

    const sizeKB = buffer.length / 1024;
    if (sizeKB >= 60) {
      console.error(`FAIL: ${file} is ${sizeKB.toFixed(1)} KB, must be under 60 KB`);
      ok = false;
      continue;
    }

    console.log(`PASS: ${key}.v1.png 720x360 (${sizeKB.toFixed(1)} KB)`);
  }

  if (ok) console.log('OK: All 11 notification cards are present and valid');
  return ok;
}

/**
 * Check notification icon: 192x192, opaque (no transparency).
 */
function checkNotificationIcon(iconsDir) {
  const file = path.join(iconsDir, 'notif-192.v1.png');
  if (!fs.existsSync(file)) {
    console.error(`FAIL: missing notification icon ${file}`);
    return false;
  }

  const buffer = fs.readFileSync(file);
  const dimensions = getPngDimensions(buffer);
  if (!dimensions) {
    console.error(`FAIL: could not read PNG dimensions: ${file}`);
    return false;
  }

  if (dimensions.width !== 192 || dimensions.height !== 192) {
    console.error(`FAIL: ${file} is ${dimensions.width}x${dimensions.height}, expected 192x192`);
    return false;
  }

  // Check for transparency (should be fully opaque RGB)
  const img = decodePng(buffer);
  if (img.bpp !== 3) {
    console.error(`FAIL: ${file} must be RGB (no alpha channel), has ${img.bpp} channels`);
    return false;
  }

  console.log(`PASS: notif-192.v1.png 192x192 opaque RGB`);
  return true;
}

function main() {
  const iconsDir = path.join(distDir, 'icons');
  const manifestPath = path.join(distDir, 'manifest.webmanifest');

  // Files to check for byte-identity
  const filesToCheck = [
    path.join(iconsDir, 'icon-192.v3.png'),
    path.join(iconsDir, 'icon-512.v3.png'),
    path.join(iconsDir, 'icon-maskable-192.v3.png'),
    path.join(iconsDir, 'icon-maskable-512.v3.png'),
    path.join(iconsDir, 'apple-touch-icon.v3.png'),
    path.join(distDir, 'favicon.png'),
    path.join(distDir, 'favicon-48.v4.png'),
  ];

  // Files to check for dimensions
  const sizeChecks = [
    [path.join(iconsDir, 'icon-192.v3.png'), [192, 192]],
    [path.join(iconsDir, 'icon-512.v3.png'), [512, 512]],
    [path.join(iconsDir, 'icon-maskable-192.v3.png'), [192, 192]],
    [path.join(iconsDir, 'icon-maskable-512.v3.png'), [512, 512]],
    [path.join(iconsDir, 'apple-touch-icon.v3.png'), [180, 180]],
    [path.join(distDir, 'favicon.png'), [64, 64]],
    [path.join(distDir, 'favicon-48.v4.png'), [48, 48]],
  ];

  let allPass = true;

  // Check 1: No byte-identical files
  if (!checkFileHashes(filesToCheck)) {
    allPass = false;
  }

  // Check 2: Icon sizes match expected
  if (!checkIconSizes(sizeChecks)) {
    allPass = false;
  }

  // Check 3: Apple touch icon size
  if (!checkAppleTouchIcon(path.join(iconsDir, 'apple-touch-icon.v3.png'))) {
    allPass = false;
  }

  // Check 4: Manifest configuration
  if (!checkManifest(manifestPath)) {
    allPass = false;
  }

  // Check 5: real ring size + opacity measured from pixels
  if (!checkRingAndAlpha(iconsDir)) {
    allPass = false;
  }

  // Check 6: Android status-bar badge shape
  if (!checkBadge(iconsDir)) {
    allPass = false;
  }

  // Check 7: Notification card images
  if (!checkNotificationCards(distDir)) {
    allPass = false;
  }

  // Check 8: Notification icon
  if (!checkNotificationIcon(iconsDir)) {
    allPass = false;
  }

  if (allPass) {
    console.log('\nAll PWA icon validations passed!');
    process.exit(0);
  } else {
    console.log('\nPWA icon validation FAILED!');
    process.exit(1);
  }
}

main();
