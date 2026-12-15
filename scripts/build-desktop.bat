@echo off
setlocal
cd /d "%~dp0.."

echo ========================================================
echo        ASPMobile - Build Desktop Installer Launcher
echo ========================================================

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-desktop.ps1" %*

if errorlevel 1 (
    echo.
    echo [ERROR] Qua trinh dong goi Desktop gap loi!
    pause
    exit /b 1
)

echo.
echo [DONE] Hoan tat! Nhan phim bat ky de thoat...
pause
