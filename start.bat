@echo off
setlocal
title Stick-Figure Shorts Studio
cd /d "%~dp0"

echo.
echo   Stick-Figure Shorts Studio
echo   --------------------------

where node >nul 2>nul
if errorlevel 1 (
  echo   Node.js was not found. Install the LTS version from https://nodejs.org and run start.bat again.
  pause
  exit /b 1
)

if not exist "node_modules\" (
  echo   First run: installing dependencies. This takes a few minutes...
  call npm install
  if errorlevel 1 (
    echo   npm install failed. Check the messages above.
    pause
    exit /b 1
  )
)

if not exist ".env.local" (
  if exist ".env.example" (
    copy /y ".env.example" ".env.local" >nul
  ) else (
    type nul > ".env.local"
  )
  echo   Created .env.local. Add API keys later in the app under Settings, then press Save.
)

if "%PORT%"=="" set PORT=3000

echo   Opening http://localhost:%PORT% ...
start "" /min powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 6; Start-Process 'http://localhost:%PORT%'"

echo   Press Ctrl+C in this window to stop the studio.
echo.
call npm run dev -- -p %PORT%
endlocal
