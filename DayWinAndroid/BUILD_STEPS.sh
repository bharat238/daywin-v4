#!/bin/bash
set -euo pipefail

# Run from the DayWinAndroid directory, or pass it as the script's location.
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd -- "${SCRIPT_DIR}/.." && pwd)"
REACT_APP="${REPO_ROOT}/daywin_v2/daywin-v2-main/obsessiondashboard-main"
ANDROID_ASSETS="${SCRIPT_DIR}/app/src/main/assets"

if ! command -v npm >/dev/null 2>&1; then
  echo "Error: npm was not found. Install Node.js (which includes npm) first." >&2
  exit 1
fi
if [[ ! -f "${REACT_APP}/package.json" ]]; then
  echo "Error: React app not found at ${REACT_APP}" >&2
  exit 1
fi

echo "Step 1: Installing locked frontend dependencies..."
cd "${REACT_APP}"
npm ci

echo "Step 2: Building the React app..."
npm run build

if [[ ! -f "${REACT_APP}/dist/index.html" ]]; then
  echo "Error: Vite build completed without dist/index.html" >&2
  exit 1
fi

echo "Step 3: Replacing Android WebView assets..."
mkdir -p "${ANDROID_ASSETS}"
find "${ANDROID_ASSETS}" -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +
cp -a "${REACT_APP}/dist/." "${ANDROID_ASSETS}/"

echo "Step 4: Verify generated entry point and bundles..."
test -f "${ANDROID_ASSETS}/index.html"
grep -Eo 'src="[^"]+\.js"|href="[^"]+\.css"' "${ANDROID_ASSETS}/index.html" || true

echo
echo "Frontend assets synced. Open ${SCRIPT_DIR} in Android Studio and build the APK."
