@echo off
setlocal
cd /d "%~dp0.."

echo ========================================================
echo        ASPMobile - Khoi chay Desktop App Launcher
echo ========================================================

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0run-desktop.ps1" %*

if errorlevel 1 (
    echo.
    echo [ERROR] Qua trinh chay gap loi!
    pause
    exit /b 1
)
