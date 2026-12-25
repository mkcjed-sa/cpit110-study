@echo off
chcp 65001 >nul
title CPIT 110 - Study Platform
echo ============================================
echo   CPIT 110 - Interactive Study Platform
echo ============================================
echo.
echo [1/2] Checking Flask...
py -m pip install --quiet flask
if errorlevel 1 (
  python -m pip install --quiet flask
)
echo [2/2] Starting the server...
echo.
py app.py
if errorlevel 1 (
  python app.py
)
pause
