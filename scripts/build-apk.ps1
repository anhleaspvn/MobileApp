<#
.SYNOPSIS
    Script tự động build file APK cho dự án ASMVN_ASPMobile (Angular + Capacitor).

.DESCRIPTION
    1. Kiểm tra & tự động cấu hình JAVA_HOME và ANDROID_HOME.
    2. Build Angular web production/bundle (npm run build).
    3. Đồng bộ vào thư mục Android (npx cap sync android).
    4. Biên dịch Android APK qua Gradle Wrapper (assembleDebug / assembleRelease).
    5. Copy file APK xuất ra thư mục apk-output/ ở thư mục gốc để dễ sử dụng.

.PARAMETER Mode
    Chế độ build: 'debug' (mặc định, cài trực tiếp vào máy) hoặc 'release'.

.PARAMETER Api
    API trỏ tới: 'local' (mặc định, http://192.168.10.2:8081), 'public' (https://api1.airspeedmfg.com.vn:449) hoặc 'hybrid' (tự chọn public/local).

.PARAMETER SkipWeb
    Bỏ qua bước build web (tiết kiệm thời gian nếu chỉ sửa native code).

.PARAMETER OpenFolder
    Tự động mở thư mục chứa APK sau khi build hoàn tất.

.EXAMPLE
    .\scripts\build-apk.ps1
    .\scripts\build-apk.ps1 -Mode release
    .\scripts\build-apk.ps1 -Api public
    .\scripts\build-apk.ps1 -SkipWeb
    .\scripts\build-apk.ps1 -OpenFolder
#>

param(
    [ValidateSet("debug", "release")]
    [string]$Mode = "debug",

    # local = http://192.168.10.2:8081 (environment.ts), public = api1.airspeedmfg.com.vn:449 (environment.public.ts), hybrid = tự chọn (environment.hybrid.ts)
    [ValidateSet("local", "public", "hybrid")]
    [string]$Api = "local",

    [switch]$SkipWeb,

    [switch]$OpenFolder
)

$ErrorActionPreference = "Stop"
$ScriptDir = $PSScriptRoot
$ProjectRoot = Split-Path -Parent $ScriptDir
if (-not (Test-Path (Join-Path $ProjectRoot "package.json"))) {
    $ProjectRoot = Get-Location
}
# App version from src/environments/version.ts (single source)
$AppVersion = [regex]::Match((Get-Content (Join-Path $ProjectRoot "src/environments/version.ts") -Raw), "APP_VERSION = '([0-9.]+)'").Groups[1].Value
if (-not $AppVersion) { throw "Khong doc duoc APP_VERSION trong src/environments/version.ts" }
Write-Host "Phien ban: $AppVersion" -ForegroundColor Cyan

function Write-Step {
    param([string]$Message)
    Write-Host "`n========================================================" -ForegroundColor Cyan
    Write-Host "  $Message" -ForegroundColor Cyan
    Write-Host "========================================================`n" -ForegroundColor Cyan
}

function Write-Success {
    param([string]$Message)
    Write-Host "[SUCCESS] $Message" -ForegroundColor Green
}

function Write-Warn {
    param([string]$Message)
    Write-Host "[WARNING] $Message" -ForegroundColor Yellow
}

function Write-Err {
    param([string]$Message)
    Write-Host "[ERROR] $Message" -ForegroundColor Red
}

try {
    Write-Host "========================================================" -ForegroundColor Magenta
    Write-Host "   ASPMobile - APK Build Tool ($($Mode.ToUpper()), API $($Api.ToUpper()))" -ForegroundColor Magenta
    Write-Host "========================================================" -ForegroundColor Magenta

    # -------------------------------------------------------------------------
    # 1. Phát hiện & thiết lập JAVA_HOME (yêu cầu JDK 11 hoặc 17 tương thích Gradle 7.5)
    # -------------------------------------------------------------------------
    Write-Step "1/4. Kiem tra moi truong Java & Android SDK"

    $JavaCandidates = @(
        $env:JAVA_HOME,
        "$env:USERPROFILE\.jdks\jbr-17.0.14",
        "$env:USERPROFILE\.jdks\jbr_dcevm-11.0.16",
        "C:\Program Files\Android\Android Studio\jbr",
        "C:\Program Files\Eclipse Adoptium\jdk-17*",
        "C:\Program Files\Java\jdk-17*"
    )

    $SelectedJavaHome = $null
    foreach ($cand in $JavaCandidates) {
        if ($cand -and (Test-Path "$cand\bin\java.exe")) {
            $SelectedJavaHome = (Resolve-Path $cand).Path
            break
        }
    }

    if (-not $SelectedJavaHome) {
        throw "Khong tim thay JDK phu hop (yeu cau Java 11 hoac 17). Vui long cai dat JDK hoac kiem tra thu muc .jdks."
    }

    $env:JAVA_HOME = $SelectedJavaHome
    $env:PATH = "$SelectedJavaHome\bin;" + $env:PATH
    Write-Success "Da thiet lap JAVA_HOME: $SelectedJavaHome"

    # Kiểm tra Android SDK
    $SdkCandidates = @(
        $env:ANDROID_HOME,
        $env:ANDROID_SDK_ROOT,
        "$env:LOCALAPPDATA\Android\Sdk",
        "C:\Users\PC\AppData\Local\Android\Sdk"
    )

    $SelectedSdk = $null
    foreach ($sdk in $SdkCandidates) {
        if ($sdk -and (Test-Path $sdk)) {
            $SelectedSdk = (Resolve-Path $sdk).Path
            break
        }
    }

    if ($SelectedSdk) {
        $env:ANDROID_HOME = $SelectedSdk
        $env:ANDROID_SDK_ROOT = $SelectedSdk
        Write-Success "Da thiet lap ANDROID_HOME: $SelectedSdk"
    } else {
        Write-Warn "Chua tim thay thu muc Android SDK qua bien moi truong. Se dua vao android/local.properties."
    }

    # -------------------------------------------------------------------------
    # 2. Build Web Assets (Angular)
    # -------------------------------------------------------------------------
    Set-Location $ProjectRoot

    if ($SkipWeb) {
        Write-Warn "Bo qua buoc build Web vi co tham so -SkipWeb"
    } else {
        Write-Step "2/4. Build Web Assets (npm run build, API $Api)"
        if ($Api -eq "local") { npm run build } else { npm run build -- --configuration=$Api }
        if ($LASTEXITCODE -ne 0) {
            throw "Build web that bai voi ma loi $LASTEXITCODE"
        }
        Write-Success "Build web hoan tat!"
    }

    # -------------------------------------------------------------------------
    # 3. Capacitor Sync
    # -------------------------------------------------------------------------
    Write-Step "3/4. Dong bo voi Android qua Capacitor (npx cap sync android)"
    npx cap sync android
    if ($LASTEXITCODE -ne 0) {
        throw "Capacitor sync that bai voi ma loi $LASTEXITCODE"
    }
    Write-Success "Capacitor sync hoan tat!"

    # -------------------------------------------------------------------------
    # 4. Gradle Build APK
    # -------------------------------------------------------------------------
    Write-Step "4/4. Bien dich Android APK qua Gradle ($Mode)"
    $AndroidDir = Join-Path $ProjectRoot "android"
    if (-not (Test-Path $AndroidDir)) {
        throw "Khong tim thay thu muc android: $AndroidDir"
    }

    Set-Location $AndroidDir

    $GradleTask = if ($Mode -eq "release") { "assembleRelease" } else { "assembleDebug" }
    Write-Host "Dang chay: .\gradlew.bat $GradleTask ..." -ForegroundColor Gray

    .\gradlew.bat $GradleTask
    if ($LASTEXITCODE -ne 0) {
        throw "Gradle build that bai voi ma loi $LASTEXITCODE"
    }

    # -------------------------------------------------------------------------
    # 5. Thu thap file APK & xuat ra thu muc de truy cap
    # -------------------------------------------------------------------------
    $ApkFolder = Join-Path $AndroidDir "app\build\outputs\apk\$Mode"
    $FoundApks = Get-ChildItem -Path $ApkFolder -Filter "*.apk" -ErrorAction SilentlyContinue | Where-Object { $_.Name -notmatch "androidTest" }

    if (-not $FoundApks -or $FoundApks.Count -eq 0) {
        throw "Khong tim thay file APK duoc tao ra tai $ApkFolder"
    }

    $LatestApk = $FoundApks | Sort-Object LastWriteTime -Descending | Select-Object -First 1

    # Tao thu muc apk-output o root du an
    $OutputDir = Join-Path $ProjectRoot "apk-output"
    if (-not (Test-Path $OutputDir)) {
        New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
    }

    $Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
    $DestinationFileName = "asp-$Mode-$Api-v$AppVersion-$Timestamp.apk"
    $DestinationPath = Join-Path $OutputDir $DestinationFileName
    $LatestPath = Join-Path $OutputDir "asp-$Mode-$Api-latest.apk"

    Copy-Item -Path $LatestApk.FullName -Destination $DestinationPath -Force
    Copy-Item -Path $LatestApk.FullName -Destination $LatestPath -Force

    $FileSizeMB = [math]::Round($LatestApk.Length / 1MB, 2)

    Write-Host "`n========================================================" -ForegroundColor Green
    Write-Host "   BUILD APK THANH CONG!" -ForegroundColor Green
    Write-Host "========================================================" -ForegroundColor Green
    Write-Host "  Che do      : $Mode" -ForegroundColor White
    Write-Host "  API         : $Api" -ForegroundColor White
    Write-Host "  Dung luong  : $FileSizeMB MB" -ForegroundColor White
    Write-Host "  File output : $DestinationPath" -ForegroundColor Yellow
    Write-Host "  Ban moi nhat: $LatestPath" -ForegroundColor Cyan
    Write-Host "========================================================`n" -ForegroundColor Green

    if ($OpenFolder) {
        Start-Process explorer.exe -ArgumentList "/select,`"$DestinationPath`""
    }

} catch {
    Write-Host "`n"
    Write-Err "Co loi xay ra trong qua trinh build:"
    Write-Err $_.Exception.Message
    exit 1
} finally {
    Set-Location $ProjectRoot
}
