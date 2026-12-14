@echo off
title Mini-CPU Simulator Launcher
echo ========================================================
echo   Launching Mini-CPU & RAM Architecture Simulator...
echo ========================================================
python server.py
if %ERRORLEVEL% NEQ 0 (
    echo Python not found in PATH or failed to start.
    echo Opening index.html directly in your default browser...
    start index.html
)
pause
