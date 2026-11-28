# 打包宝塔部署 zip 到桌面
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$desktop = [Environment]::GetFolderPath("Desktop")
$outZip = Join-Path $desktop "binance-price-monitor-baota.zip"
$stage = Join-Path $env:TEMP "bpm-baota-pack"

if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
New-Item -ItemType Directory -Path $stage | Out-Null

$excludeDirs = @("node_modules", ".next", ".git", "data", ".cursor", "agent-transcripts")
$excludeFiles = @(".env.local", ".env", "*.db", "*.zip")

Get-ChildItem -Path $root -Force | ForEach-Object {
  if ($_.PSIsContainer -and $excludeDirs -contains $_.Name) { return }
  if (-not $_.PSIsContainer) {
    foreach ($pat in $excludeFiles) {
      if ($_.Name -like $pat) { return }
    }
  }
  Copy-Item -Path $_.FullName -Destination (Join-Path $stage $_.Name) -Recurse -Force
}

# 确保 data 占位
New-Item -ItemType Directory -Path (Join-Path $stage "data") -Force | Out-Null
Set-Content -Path (Join-Path $stage "data\.gitkeep") -Value ""

if (Test-Path $outZip) { Remove-Item -Force $outZip }

Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($stage, $outZip)

Remove-Item -Recurse -Force $stage
Write-Host "OK: $outZip"
Write-Host ("Size: {0:N1} MB" -f ((Get-Item $outZip).Length / 1MB))
