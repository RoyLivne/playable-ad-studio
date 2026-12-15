@echo off
setlocal
cd /d "%~dp0"
if exist ".studio-tools\node-v22.16.0-win-x64\node.exe" set "PATH=%CD%\.studio-tools\node-v22.16.0-win-x64;%PATH%"
call npm run dev -- --port 5174 --strictPort --open
if errorlevel 1 pause

