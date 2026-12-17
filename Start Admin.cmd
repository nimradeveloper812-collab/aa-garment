@echo off
cd /d "%~dp0"
echo Opening the private AA Garments admin. Keep this window open.
call npm.cmd run dev -- --host 127.0.0.1 --open /admin
if errorlevel 1 pause
