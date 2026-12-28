<#
.SYNOPSIS
  Đóng gói và triển khai BlueBook-v2 (Backend NestJS + Frontend SPA gộp cùng origin)
  và dịch vụ mock-carrier lên Google Cloud Run No-cost Starter Tier (--no-build --run-upload).

.EXAMPLE
  # Bước 1: Triển khai mock-carrier trước để lấy URL
  .\deploy\cloudrun-neon\deploy-cloudrun.ps1 -Target mock-carrier `
    -ProjectId "fine-return-r3zd3" -Region "asia-southeast1" `
    -MockCarrierEnvFile "$HOME\.bluebook-secrets\mock-carrier.env.yaml"

  # Bước 2: Điền SHIPPING_API_URL vào bluebook.env.yaml rồi triển khai BlueBook
  .\deploy\cloudrun-neon\deploy-cloudrun.ps1 -Target bluebook `
    -ProjectId "fine-return-r3zd3" -Region "asia-southeast1" `
    -BlueBookEnvFile "$HOME\.bluebook-secrets\bluebook.env.yaml"

  # Bước 3: Nối ngược webhook URL & FRONTEND_ORIGIN tự động
  .\deploy\cloudrun-neon\deploy-cloudrun.ps1 -Target wire-urls `
    -ProjectId "fine-return-r3zd3" -Region "asia-southeast1"
#>
[CmdletBinding()]
param(
  [ValidateSet('mock-carrier', 'bluebook', 'wire-urls', 'all')]
  [string]$Target = 'all',

  [string]$ProjectId = 'fine-return-r3zd3',
  [string]$Region = 'asia-southeast1',
  [string]$BlueBookService = 'bluebook-app',
  [string]$MockCarrierService = 'bluebook-mock-carrier',

  [string]$BlueBookEnvFile = "$HOME\.bluebook-secrets\bluebook.env.yaml",
  [string]$MockCarrierEnvFile = "$HOME\.bluebook-secrets\mock-carrier.env.yaml",

  [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
$env:CLOUDSDK_CORE_INTERACTIVE_UX_STYLE = 'OFF'

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$FrontendDir = Join-Path $RepoRoot 'frontend'
$BackendDir = Join-Path $RepoRoot 'backend'
$MockCarrierDir = Join-Path $RepoRoot 'mock-carrier'

function Invoke-Checked {
  param([string]$Description, [scriptblock]$Command)
  Write-Host "`n==> $Description" -ForegroundColor Cyan
  & $Command
  if ($LASTEXITCODE -ne 0) {
    throw "Lệnh thất bại ($LASTEXITCODE): $Description"
  }
}

function Assert-FileOutsideRepo {
  param([string]$FilePath, [string]$Label)
  if (-not (Test-Path -LiteralPath $FilePath)) {
    throw "Không tìm thấy $Label tại: $FilePath"
  }
  $resolved = (Resolve-Path -LiteralPath $FilePath).Path
  if ($resolved.StartsWith($RepoRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
    Write-Warning "$Label đang nằm trong thư mục repo Git ($resolved). Hãy chuyển ra ngoài repo (vd: $HOME\.bluebook-secrets\) để tránh lộ bí mật!"
  }
  return $resolved
}

function Deploy-MockCarrier {
  $envPath = Assert-FileOutsideRepo -FilePath $MockCarrierEnvFile -Label 'MockCarrierEnvFile'
  if (-not $SkipBuild) {
    Invoke-Checked 'Cài production dependencies cho mock-carrier' {
      npm --prefix $MockCarrierDir ci --omit=dev
    }
  }
  Push-Location $MockCarrierDir
  try {
    Invoke-Checked "Triển khai Cloud Run service [$MockCarrierService]" {
      gcloud alpha run deploy $MockCarrierService `
        --source . --no-build --base-image=nodejs22 --run-upload `
        --allow-unauthenticated --max=1 --no-cpu-boost `
        --labels=managed-by=antigravity `
        --env-vars-file=$envPath `
        --project=$ProjectId --region=$Region --quiet
    }
  } finally {
    Pop-Location
  }
  $url = (gcloud run services describe $MockCarrierService --format="value(status.url)" --project=$ProjectId --region=$Region --quiet).Trim()
  Write-Host "URL mock-carrier: $url" -ForegroundColor Green
  return $url
}

function Deploy-BlueBook {
  $envPath = Assert-FileOutsideRepo -FilePath $BlueBookEnvFile -Label 'BlueBookEnvFile'
  $gcloudIgnore = Join-Path $BackendDir '.gcloudignore'
  if (-not (Test-Path $gcloudIgnore) -or -not (Select-String -Path $gcloudIgnore -Pattern '^/src/$' -Quiet)) {
    throw "Thiếu quy tắc neo '/src/' trong backend/.gcloudignore (tránh xóa nhầm node_modules/google-auth-library/build/src/)."
  }

  if (-not $SkipBuild) {
    Invoke-Checked 'Cài dependencies và build Frontend (React/Vite)' {
      npm --prefix $FrontendDir ci
      if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
      npm --prefix $FrontendDir run build
    }

    $publicWeb = Join-Path $BackendDir 'public_web'
    if (Test-Path $publicWeb) { Remove-Item -Recurse -Force $publicWeb }
    Copy-Item -Recurse -Force (Join-Path $FrontendDir 'dist') $publicWeb
    Write-Host "Đã sao chép frontend/dist -> backend/public_web" -ForegroundColor DarkGray

    Invoke-Checked 'Build Backend (NestJS) và lọc bỏ devDependencies' {
      npm --prefix $BackendDir ci
      if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
      npm --prefix $BackendDir run build
      if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
      npm --prefix $BackendDir prune --omit=dev
    }
  }

  Push-Location $BackendDir
  try {
    Invoke-Checked "Triển khai Cloud Run service [$BlueBookService]" {
      gcloud alpha run deploy $BlueBookService `
        --source . --no-build --base-image=nodejs22 --run-upload `
        --allow-unauthenticated --max=1 --no-cpu-boost `
        --labels=managed-by=antigravity `
        --env-vars-file=$envPath `
        --project=$ProjectId --region=$Region --quiet
    }
  } finally {
    Pop-Location
  }
  $url = (gcloud run services describe $BlueBookService --format="value(status.url)" --project=$ProjectId --region=$Region --quiet).Trim()
  Write-Host "URL BlueBook: $url" -ForegroundColor Green
  return $url
}

function Wire-ServiceUrls {
  $bbUrl = (gcloud run services describe $BlueBookService --format="value(status.url)" --project=$ProjectId --region=$Region --quiet).Trim()
  $mcUrl = (gcloud run services describe $MockCarrierService --format="value(status.url)" --project=$ProjectId --region=$Region --quiet).Trim()
  if (-not $bbUrl -or -not $mcUrl) {
    throw "Chưa lấy đủ URL của $BlueBookService và $MockCarrierService."
  }
  Invoke-Checked "Cập nhật MOCK_BLUEBOOK_WEBHOOK_URL trên [$MockCarrierService]" {
    gcloud run services update $MockCarrierService `
      --update-env-vars="MOCK_BLUEBOOK_WEBHOOK_URL=$bbUrl/api/integrations/shipping/webhook" `
      --project=$ProjectId --region=$Region --quiet
  }
  Invoke-Checked "Cập nhật FRONTEND_ORIGIN và SHIPPING_API_URL trên [$BlueBookService]" {
    gcloud run services update $BlueBookService `
      --update-env-vars="FRONTEND_ORIGIN=$bbUrl,SHIPPING_API_URL=$mcUrl" `
      --project=$ProjectId --region=$Region --quiet
  }
  Write-Host "`nĐã nối URL hai chiều thành công:" -ForegroundColor Green
  Write-Host "  BlueBook     : $bbUrl"
  Write-Host "  mock-carrier : $mcUrl"
}

switch ($Target) {
  'mock-carrier' { Deploy-MockCarrier | Out-Null }
  'bluebook'     { Deploy-BlueBook | Out-Null }
  'wire-urls'    { Wire-ServiceUrls }
  'all'          {
    Deploy-MockCarrier | Out-Null
    Deploy-BlueBook | Out-Null
    Wire-ServiceUrls
  }
}
