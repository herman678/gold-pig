$ErrorActionPreference = 'Stop'
Set-Location 'D:\GameDev\long-wind'
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 4173
