@echo off
cd /d "%~dp0"
node upgrade.mjs %*
pause
