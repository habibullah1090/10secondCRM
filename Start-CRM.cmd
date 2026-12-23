@echo off
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)" 2>nul
if errorlevel 1 (
 echo Please install Node.js 24 LTS from https://nodejs.org/ then reopen this file.
 pause
 exit /b 1
)
node local.mjs --open
if errorlevel 1 pause
