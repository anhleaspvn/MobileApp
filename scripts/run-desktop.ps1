<#
.SYNOPSIS
    Script khởi chạy ứng dụng Desktop (Electron) cho dự án ASMVN_ASPMobile.

.DESCRIPTION
    1. Build Angular web bundle (npm run build).
    2. Đồng bộ tài nguyên web vào thư mục electron/app.
    3. Biên dịch TypeScript cho Electron (tsc).
    4. Khởi chạy cửa sổ ứng dụng Desktop (Electron).

.PARAMETER SkipWeb
    Bỏ qua bước build web (tiết kiệm thời gian nếu mã giao diện web chưa thay đổi).

.EXAMPLE
    .\scripts\run-desktop.ps1
    .\scripts\run-desktop.ps1 -SkipWeb
#>

param(
    [switch]$SkipWeb
)

$ErrorActionPreference = "Stop"
$ScriptDir = $PSScriptRoot
$ProjectRoot = Split-Path -Parent $ScriptDir
if (-not (Test-Path (Join-Path $ProjectRoot "package.json"))) {
    $ProjectRoot = Get-Location
}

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
    Write-Host "   ASPMobile - Khoi chay ung dung Desktop (Electron)" -ForegroundColor Magenta
    Write-Host "========================================================" -ForegroundColor Magenta

    $ElectronDir = Join-Path $ProjectRoot "electron"
    if (-not (Test-Path $ElectronDir)) {
        throw "Khong tim thay thu muc electron tai $ElectronDir"
    }

    # 1. Kiểm tra node_modules trong electron
    $ElectronNodeModules = Join-Path $ElectronDir "node_modules"
    if (-not (Test-Path $ElectronNodeModules)) {
        Write-Step "1/4. Cai dat dependencies cho Electron (lan dau chay)..."
        Set-Location $ElectronDir
        npm install
        if ($LASTEXITCODE -ne 0) {
            throw "Cai dat dependencies electron that bai!"
        }
        Set-Location $ProjectRoot
    }

    # 2. Build Web Assets (nếu không skip)
    if ($SkipWeb) {
        Write-Warn "Bo qua buoc build Web vi co tham so -SkipWeb"
    } else {
        Write-Step "1/3. Build Web Assets (npm run build)"
        Set-Location $ProjectRoot
        npm run build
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

    # 4. Biên dịch mã nguồn Electron TypeScript & khởi chạy
    Write-Step "3/3. Bien dich ma nguon & khoi chay Desktop App"
    Set-Location $ElectronDir

    Write-Host "Bien dich TypeScript electron..." -ForegroundColor Gray
    npx tsc
    if ($LASTEXITCODE -ne 0) {
        throw "Bien dich TypeScript electron that bai!"
    }

    Write-Success "Dang mo cua so Desktop App..."
    npx electron ./

} catch {
    Write-Host "`n"
    Write-Err "Co loi xay ra khi khoi chay Desktop App:"
    Write-Err $_.Exception.Message
    exit 1
} finally {
    Set-Location $ProjectRoot
}
