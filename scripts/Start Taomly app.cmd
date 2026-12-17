@echo off
rem Double-click: starts the Taomly phone app and opens it in your web browser.
rem Phone: scan the QR code shown here with the Expo Go app (same Wi-Fi).
rem Close this black window to stop the app.
title Taomly app (close this window to stop)
cd /d C:\dev\qoshni-oshxona
if not exist node_modules (
  echo First time: downloading libraries, this takes a few minutes...
  call npm.cmd install
)
cd apps\mobile
echo Starting Taomly... the browser opens by itself in about 30 seconds.
call npx.cmd expo start --go --web --port 8081
pause
