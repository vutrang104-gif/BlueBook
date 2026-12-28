<#
.SYNOPSIS
  Công cụ hỗ trợ sao lưu/khôi phục database Neon + bảng ảnh uploaded_files và rollback Cloud Run revision trên Windows PowerShell.

.EXAMPLE
  # Sao lưu DB Neon (cần cài PostgreSQL client tools có pg_dump trong PATH)
  $env:DATABASE_URL = "postgresql://..."
  .\deploy\cloudrun-neon\backup-restore-rollback.ps1 -Action BackupDb -BackupDir "$HOME\bluebook-backups"

  # Sao lưu toàn bộ ảnh upload trong bảng uploaded_files (chỉ cần Node.js)
  $env:DATABASE_URL = "postgresql://..."
  $env:DATABASE_SCHEMA = "bluebook_prod"
  .\deploy\cloudrun-neon\backup-restore-rollback.ps1 -Action BackupUploads -BackupDir "$HOME\bluebook-backups"

  # Xem các revision Cloud Run và quay lại bản trước nếu deploy lỗi
  .\deploy\cloudrun-neon\backup-restore-rollback.ps1 -Action ListRevisions -ServiceName "bluebook-app"
  .\deploy\cloudrun-neon\backup-restore-rollback.ps1 -Action Rollback -ServiceName "bluebook-app" -RevisionName "bluebook-app-00001-xxx"
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('BackupDb', 'RestoreDb', 'BackupUploads', 'RestoreUploads', 'ListRevisions', 'Rollback')]
  [string]$Action,

  [string]$ProjectId = 'fine-return-r3zd3',
  [string]$Region = 'asia-southeast1',
  [string]$ServiceName = 'bluebook-app',
  [string]$RevisionName = '',

  [string]$BackupDir = "$HOME\bluebook-backups",
  [string]$DumpFile = '',
  [string]$UploadsFolder = '',
  [string]$Schema = ''
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$Stamp = Get-Date -Format 'yyyyMMdd-HHmmss'

switch ($Action) {
  'BackupDb' {
    if (-not $env:DATABASE_URL) { throw 'Hãy gán $env:DATABASE_URL trước (chuỗi Direct có sslmode=verify-full).' }
    New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
    $outFile = Join-Path $BackupDir "bluebook-neon-$Stamp.dump"
    $args = @('--format=custom', '--no-owner', '--no-privileges', "--file=$outFile")
    if ($Schema) { $args += "--schema=$Schema" }
    $args += $env:DATABASE_URL
    Write-Host "Đang sao lưu Neon DB -> $outFile ..." -ForegroundColor Cyan
    & pg_dump @args
    if ($LASTEXITCODE -ne 0) { throw "pg_dump thất bại ($LASTEXITCODE)." }
    Write-Host "Sao lưu hoàn tất: $outFile" -ForegroundColor Green
  }

  'RestoreDb' {
    if (-not $env:DATABASE_URL) { throw 'Hãy gán $env:DATABASE_URL đích trước khi khôi phục.' }
    if (-not $DumpFile -or -not (Test-Path -LiteralPath $DumpFile)) { throw 'Hãy chỉ định -DumpFile trỏ tới file .dump hợp lệ.' }
    Write-Host "Đang khôi phục $DumpFile vào Neon DB..." -ForegroundColor Yellow
    & pg_restore --no-owner --no-privileges --clean --if-exists --single-transaction --dbname=$env:DATABASE_URL $DumpFile
    if ($LASTEXITCODE -ne 0) { throw "pg_restore thất bại ($LASTEXITCODE)." }
    Write-Host 'Khôi phục database thành công.' -ForegroundColor Green
  }

  'BackupUploads' {
    if (-not $env:DATABASE_URL) { throw 'Hãy gán $env:DATABASE_URL trước.' }
    if ($Schema) { $env:DATABASE_SCHEMA = $Schema }
    $outDir = if ($UploadsFolder) { $UploadsFolder } else { Join-Path $BackupDir "uploads-$Stamp" }
    Push-Location $RepoRoot
    try {
      node deploy/cloudrun-neon/export-import-uploads.mjs export $outDir
      if ($LASTEXITCODE -ne 0) { throw "Export uploaded_files thất bại ($LASTEXITCODE)." }
    } finally { Pop-Location }
  }

  'RestoreUploads' {
    if (-not $env:DATABASE_URL) { throw 'Hãy gán $env:DATABASE_URL trước.' }
    if (-not $UploadsFolder -or -not (Test-Path -LiteralPath $UploadsFolder)) { throw 'Hãy chỉ định -UploadsFolder trỏ tới thư mục ảnh cần khôi phục.' }
    if ($Schema) { $env:DATABASE_SCHEMA = $Schema }
    Push-Location $RepoRoot
    try {
      node deploy/cloudrun-neon/export-import-uploads.mjs import $UploadsFolder
      if ($LASTEXITCODE -ne 0) { throw "Import uploaded_files thất bại ($LASTEXITCODE)." }
    } finally { Pop-Location }
  }

  'ListRevisions' {
    gcloud run revisions list --service=$ServiceName --region=$Region --project=$ProjectId --limit=10 --quiet
  }

  'Rollback' {
    if (-not $RevisionName) { throw 'Hãy truyền -RevisionName (chạy -Action ListRevisions để xem tên revision ổn định gần nhất).' }
    Write-Host "Đang chuyển 100% lưu lượng [$ServiceName] quay về revision [$RevisionName]..." -ForegroundColor Yellow
    gcloud run services update-traffic $ServiceName --to-revisions="$RevisionName=100" --region=$Region --project=$ProjectId --quiet
    if ($LASTEXITCODE -ne 0) { throw "Rollback thất bại ($LASTEXITCODE)." }
    Write-Host "Đã quay về revision $RevisionName." -ForegroundColor Green
  }
}
