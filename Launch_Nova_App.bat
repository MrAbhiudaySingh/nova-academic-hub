@echo off
setlocal
title Nova - Unified Academic Hub
echo ===================================================
echo   Starting Nova Unified Academic Hub Desktop App...
echo ===================================================
echo.

:: Always run from the project root, even when double-clicked from elsewhere
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js / npm not found. Install Node.js from https://nodejs.org and try again.
  pause
  exit /b 1
)

:: Python backend (Electron starts it on port 8765)
if not exist "backend\venv\Scripts\python.exe" (
  echo [NOTE] backend\venv not found - Electron will fall back to the system "python".
)

:: First-run installs
if not exist "node_modules\electron" (
  echo [*] Installing desktop app dependencies...
  call npm install || goto :fail
)
if not exist "frontend\node_modules" (
  echo [*] Installing frontend dependencies...
  call npm --prefix frontend install || goto :fail
)

:: Rebuild the UI every launch so the app never runs an outdated copy (takes a few seconds)
echo [*] Building latest interface...
call npm --prefix frontend run build >"%TEMP%\nova_build.log" 2>&1
if errorlevel 1 (
  if exist "frontend\dist\index.html" (
    echo [WARN] Build failed - opening the last working version. Details: %TEMP%\nova_build.log
  ) else (
    type "%TEMP%\nova_build.log"
    goto :fail
  )
)

echo [*] Launching Nova Academic Hub...
call "node_modules\.bin\electron.cmd" electron\main.cjs
if errorlevel 1 goto :fail
exit /b 0

:fail
echo.
echo [ERROR] Nova could not start (exit code %ERRORLEVEL%). See the messages above.
pause
exit /b 1
