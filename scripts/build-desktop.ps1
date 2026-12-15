<#
.SYNOPSIS
    Script đóng gói (build installer .exe) ứng dụng Desktop cho dự án ASMVN_ASPMobile.

.DESCRIPTION
    1. Build Angular web bundle (npm run build).
    2. Đồng bộ tài nguyên web vào thư mục electron/app.
    3. Biên dịch TypeScript cho Electron (tsc).
    4. Đóng gói ra bộ cài đặt Windows NSIS Setup (.exe) qua electron-builder.
    5. Xuất file cài đặt ra thư mục desktop-output/ ở thư mục gốc dự án.

.PARAMETER Target
    Loại sản phẩm cần build:
    - 'installer' (mặc định): Tạo file cài đặt NSIS (.exe)
    - 'portable': Tạo thư mục chạy trực tiếp (unpacked)
    - 'all': Tạo cả hai

.PARAMETER Api
    API trỏ tới: 'local' (mặc định, http://192.168.10.2:8081), 'public' (https://api1.airspeedmfg.com.vn:449) hoặc 'hybrid' (tự chọn public/local).

.PARAMETER SkipWeb
    Bỏ qua bước build web (tiết kiệm thời gian nếu mã giao diện web chưa thay đổi).

.PARAMETER OpenFolder
    Tự động mở thư mục chứa file .exe sau khi build xong.

.EXAMPLE
    .\scripts\build-desktop.ps1
    .\scripts\build-desktop.ps1 -OpenFolder
    .\scripts\build-desktop.ps1 -Target portable
    .\scripts\build-desktop.ps1 -SkipWeb
#>

param(
    [ValidateSet("installer", "portable", "all")]
    [string]$Target = "installer",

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
    Write-Host "   ASPMobile - Build goi cai dat Desktop ($($Target.ToUpper()), API $($Api.ToUpper()))" -ForegroundColor Magenta
    Write-Host "========================================================" -ForegroundColor Magenta

    $ElectronDir = Join-Path $ProjectRoot "electron"
    if (-not (Test-Path $ElectronDir)) {
        throw "Khong tim thay thu muc electron tai $ElectronDir"
    }

    # 1. Kiểm tra node_modules trong electron
    $ElectronNodeModules = Join-Path $ElectronDir "node_modules"
    if (-not (Test-Path $ElectronNodeModules)) {
        Write-Step "Cai dat dependencies cho Electron (lan dau chay)..."
        Set-Location $ElectronDir
        npm install
        if ($LASTEXITCODE -ne 0) {
            throw "Cai dat dependencies electron that bai!"
        }
        Set-Location $ProjectRoot
    }

    # 2. Build Web Assets
    if ($SkipWeb) {
        Write-Warn "Bo qua buoc build Web vi co tham so -SkipWeb"
    } else {
        Write-Step "1/3. Build Web Assets (npm run build, API $Api)"
        Set-Location $ProjectRoot
        if ($Api -eq "local") { npm run build } else { npm run build -- --configuration=$Api }
        if ($LASTEXITCODE -ne 0) {
            throw "Build web that bai voi ma loi $LASTEXITCODE"
        }
        Write-Success "Build web hoan tat!"
    }

    # 3. Đồng bộ web bundle sang electron/app
    Write-Step "2/3. Dong bo tai nguyen web sang electron/app"
    $WwwDir = Join-Path $ProjectRoot "www"
    $ElectronAppDir = Join-Path $ElectronDir "app"

    if (-not (Test-Path $WwwDir)) {
        throw "Khong tim thay thu muc www sau khi build!"
    }

    if (-not (Test-Path $ElectronAppDir)) {
        New-Item -ItemType Directory -Path $ElectronAppDir -Force | Out-Null
    }

    Copy-Item -Path "$WwwDir\*" -Destination $ElectronAppDir -Recurse -Force
    Write-Success "Dong bo sang electron/app hoan tat!"

    # 4. Đóng gói ứng dụng qua electron-builder
    Write-Step "3/3. Dong goi ung dung qua electron-builder"
    Set-Location $ElectronDir

    # Biên dịch TypeScript cho electron
    Write-Host "Bien dich TypeScript electron..." -ForegroundColor Gray
    npx tsc
    if ($LASTEXITCODE -ne 0) {
        throw "Bien dich TypeScript electron that bai!"
    }

    # Đóng gói
    if ($Target -eq "installer" -or $Target -eq "all") {
        Write-Host "Dang dong goi NSIS Setup installer (.exe)..." -ForegroundColor Gray
        npm run electron:make -- "-c.buildVersion=$AppVersion"
        if ($LASTEXITCODE -ne 0) {
            throw "Dong goi electron installer that bai!"
        }
    }

    if ($Target -eq "portable") {
        Write-Host "Dang dong goi Portable (win-unpacked)..." -ForegroundColor Gray
        npm run electron:pack -- "-c.buildVersion=$AppVersion"
        if ($LASTEXITCODE -ne 0) {
            throw "Dong goi portable that bai!"
        }
    }

    # 5. Thu thập file xuất ra desktop-output/
    $OutputDir = Join-Path $ProjectRoot "desktop-output"
    if (-not (Test-Path $OutputDir)) {
        New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
    }

    $Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
    $DistDir = Join-Path $ElectronDir "dist"
    $InstallerFiles = Get-ChildItem -Path $DistDir -Filter "*Setup*.exe" -ErrorAction SilentlyContinue

    Write-Host "`n========================================================" -ForegroundColor Green
    Write-Host "   BUILD DESKTOP APP THANH CONG!" -ForegroundColor Green
    Write-Host "========================================================" -ForegroundColor Green

    $PrimaryOutput = $null

    if ($InstallerFiles -and $InstallerFiles.Count -gt 0) {
        $LatestInstaller = $InstallerFiles | Sort-Object LastWriteTime -Descending | Select-Object -First 1
        $DestInstallerName = "ASP_IPQC_Setup_$($Api)_v$($AppVersion)_$Timestamp.exe"
        $DestInstallerPath = Join-Path $OutputDir $DestInstallerName
        $LatestInstallerPath = Join-Path $OutputDir "ASP_IPQC_Setup_$($Api)_latest.exe"

        Copy-Item -Path $LatestInstaller.FullName -Destination $DestInstallerPath -Force
        Copy-Item -Path $LatestInstaller.FullName -Destination $LatestInstallerPath -Force

        $InstallerSizeMB = [math]::Round($LatestInstaller.Length / 1MB, 2)
        Write-Host "  [Bo cai dat .exe]    : $DestInstallerPath" -ForegroundColor Yellow
        Write-Host "  [Ban moi nhat]       : $LatestInstallerPath" -ForegroundColor Cyan
        Write-Host "  [Dung luong]         : $InstallerSizeMB MB" -ForegroundColor White
        $PrimaryOutput = $DestInstallerPath
    }

    $UnpackedDir = Join-Path $DistDir "win-unpacked"
    if (Test-Path $UnpackedDir) {
        $DestPortableDir = Join-Path $OutputDir "win-portable-$Api"
        if (-not (Test-Path $DestPortableDir)) {
            New-Item -ItemType Directory -Path $DestPortableDir -Force | Out-Null
        }
        Copy-Item -Path "$UnpackedDir\*" -Destination $DestPortableDir -Recurse -Force
        Write-Host "  [Thu muc chay truc tiep]: $DestPortableDir\ASP IPQC.exe" -ForegroundColor Yellow
        if (-not $PrimaryOutput) { $PrimaryOutput = "$DestPortableDir\ASP IPQC.exe" }
    }

    Write-Host "========================================================`n" -ForegroundColor Green

    if ($OpenFolder -and $PrimaryOutput) {
        Start-Process explorer.exe -ArgumentList "/select,`"$PrimaryOutput`""
    }

} catch {
    Write-Host "`n"
    Write-Err "Co loi xay ra trong qua trinh build Desktop:"
    Write-Err $_.Exception.Message
    exit 1
} finally {
    Set-Location $ProjectRoot
}
