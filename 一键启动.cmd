@echo off
setlocal
title Portrait Tower Defense
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm was not found. Install Node.js LTS, then run this file again.
  pause
  exit /b 1
)

if not exist "node_modules\" (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [ERROR] Dependency installation failed.
    pause
    exit /b 1
  )
)

netstat -ano | findstr /R /C:":43172 .*LISTENING" >nul
if not errorlevel 1 (
  echo Portrait Tower Defense is already running on port 43172.
  start "" "http://127.0.0.1:43172/"
  exit /b 0
)

echo Starting the game...
echo Your default browser will open automatically when the server is ready.
call npm run dev -- --host 127.0.0.1 --port 43172 --strictPort --open /

pause
