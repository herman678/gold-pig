@echo off
cd /d "%~dp0"
start "" /min node server.js
timeout /t 2 >nul
start "" http://127.0.0.1:3000/
