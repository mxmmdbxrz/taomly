@echo off
rem Double-click: starts the Taomly website (legal pages + admin panel) on http://localhost:3000
rem Admin panel: http://localhost:3000/admin  (sign in with your admin phone number)
rem Close this black window to stop it.
title Taomly website (close this window to stop)
cd /d C:\dev\qoshni-oshxona
if not exist node_modules (
  echo First time: downloading libraries, this takes a few minutes...
  call npm.cmd install
)
start "" cmd /c "timeout /t 12 >nul & start http://localhost:3000/admin"
call npm.cmd run web
pause
