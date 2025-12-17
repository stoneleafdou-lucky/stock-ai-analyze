@echo off
echo ===================================================
echo   Stock Analysis Tool - Local Start Script
echo ===================================================
echo.
echo Starting local server...
echo Your browser should open automatically.
echo.
echo If it does not open, please visit: http://localhost:5000
echo.
echo Press Ctrl+C to stop.
echo.

call npx serve -s dist -l 5000 --no-clipboard
pause
