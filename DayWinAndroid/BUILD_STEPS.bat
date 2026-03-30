@echo off
:: ═══════════════════════════════════════════════════
:: DayWin Android Build Script for Windows
:: Double-click this file to run
:: ═══════════════════════════════════════════════════

set REACT_APP=..\obsessiondashboard-main
set ANDROID_ASSETS=app\src\main\assets

echo Step 1: Building React app...
cd %REACT_APP%
call npm install
call npm run build
cd ..

echo.
echo Step 2: Copying dist into Android assets...
if exist "%ANDROID_ASSETS%\index.html" del /q "%ANDROID_ASSETS%\*.*"
xcopy /E /I /Y "%REACT_APP%\dist\*" "%ANDROID_ASSETS%\"

echo.
echo Done! Now open DayWinAndroid in Android Studio and click Run!
pause
