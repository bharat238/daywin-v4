#!/bin/bash
# ═══════════════════════════════════════════════════
# DayWin Android Build Script
# Run this from the DayWinAndroid/ folder
# ═══════════════════════════════════════════════════

REACT_APP="../obsessiondashboard-main"
ANDROID_ASSETS="app/src/main/assets"

echo "Step 1: Building React app..."
cd "$REACT_APP"
npm install
npm run build
cd -

echo ""
echo "Step 2: Copying dist/ into Android assets/..."
# Clear old assets
rm -rf "$ANDROID_ASSETS"/*

# Copy all built files
cp -r "$REACT_APP/dist/." "$ANDROID_ASSETS/"

echo ""
echo "✅ Done! Now open this folder in Android Studio and click Run ▶️"
echo ""
echo "Files copied to assets/:"
ls "$ANDROID_ASSETS/"
