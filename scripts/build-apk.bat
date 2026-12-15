@echo off
setlocal
cd /d "%~dp0.."

echo ========================================================
echo        ASPMobile - APK Quick Build Launcher
echo ========================================================

rem Cach dung: build-apk.bat [release] [local^|public^|hybrid^|all] [-SkipWeb] [-OpenFolder]
rem Double-click (khong tham so) se hien menu chon ban.
rem Luu duong dan truoc vi shift lam doi ca %0
set SCRIPT_DIR=%~dp0
set MODE=debug
set API=
set EXTRA=
:parse
if "%~1"=="" goto menu
if /i "%~1"=="release" (set MODE=release) else if /i "%~1"=="--release" (set MODE=release) else if /i "%~1"=="-release" (set MODE=release) else if /i "%~1"=="debug" (set MODE=debug) else if /i "%~1"=="local" (set API=local) else if /i "%~1"=="public" (set API=public) else if /i "%~1"=="hybrid" (set API=hybrid) else if /i "%~1"=="all" (set API=all) else set EXTRA=%EXTRA% %1
shift
goto parse

:menu
if defined API goto run
echo.
echo   1. Local  (worker - http://192.168.10.2:8081)
echo   2. Public (manager - https://api1.airspeedmfg.com.vn:449)
echo   3. Hybrid (manager - tu chon Public, mat thi dung Local)
echo   4. Ca ba (build lan luot Local, Public, Hybrid)
echo.
choice /c 1234 /n /m "Chon ban can build [1/2/3/4]: "
if errorlevel 4 (set API=all) else if errorlevel 3 (set API=hybrid) else if errorlevel 2 (set API=public) else set API=local
rem Xoa errorlevel do choice de lai, tranh bi hieu nham la build loi
ver >nul

:run
if /i "%API%"=="all" (
    call :build local || goto fail
    call :build public || goto fail
    call :build hybrid || goto fail
) else (
    call :build %API% || goto fail
)

echo.
echo [DONE] Hoan tat! File APK nam trong thu muc apk-output. Nhan phim bat ky de thoat...
pause
exit /b 0

:build
echo.
echo ==================== Build ban %1 ====================
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%build-apk.ps1" -Mode %MODE% -Api %1 %EXTRA%
exit /b %errorlevel%

:fail
echo.
echo [ERROR] Qua trinh build gap loi!
pause
exit /b 1
