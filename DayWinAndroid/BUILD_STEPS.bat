@echo off
setlocal
set "SCRIPT_DIR=%~dp0"
for %%I in ("%SCRIPT_DIR%..") do set "REPO_ROOT=%%~fI"
set "REACT_APP=%REPO_ROOT%\daywin_v2\daywin-v2-main\obsessiondashboard-main"
set "ANDROID_ASSETS=%SCRIPT_DIR%app\src\main\assets"

where npm >nul 2>&1
if errorlevel 1 (
  echo Error: npm was not found. Install Node.js first.
  exit /b 1
)
if not exist "%REACT_APP%\package.json" (
  echo Error: React app not found at "%REACT_APP%"
  exit /b 1
)

echo Step 1: Installing locked frontend dependencies...
pushd "%REACT_APP%"
call npm ci
if errorlevel 1 (
  popd
  echo Error: npm ci failed.
  exit /b 1
)

echo Step 2: Building the React app...
call npm run build
if errorlevel 1 (
  popd
  echo Error: npm run build failed.
  exit /b 1
)
if not exist "dist\index.html" (
  popd
  echo Error: Vite build did not produce dist\index.html
  exit /b 1
)
popd

echo Step 3: Replacing Android WebView assets...
if not exist "%ANDROID_ASSETS%" mkdir "%ANDROID_ASSETS%"
for /d %%D in ("%ANDROID_ASSETS%\*") do if exist "%%~fD" rmdir /s /q "%%~fD"
del /q "%ANDROID_ASSETS%\*" >nul 2>&1
xcopy /E /I /Y "%REACT_APP%\dist\*" "%ANDROID_ASSETS%\"
if errorlevel 1 (
  echo Error: asset copy failed.
  exit /b 1
)

if not exist "%ANDROID_ASSETS%\index.html" (
  echo Error: Android assets are missing index.html.
  exit /b 1
)
echo.
echo Frontend assets synced. Open "%SCRIPT_DIR%" in Android Studio and build the APK.
endlocal
