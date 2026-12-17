@echo off
cd /d "%~dp0"
echo Opening AA Garments. Keep this window open while using the preview.
call npm.cmd run dev -- --open
if errorlevel 1 pause
