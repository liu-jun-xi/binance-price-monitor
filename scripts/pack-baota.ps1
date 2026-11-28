# 打包宝塔部署 zip 到桌面（使用正斜杠，兼容 Linux unzip）
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$desktop = [Environment]::GetFolderPath("Desktop")
$outZip = Join-Path $desktop "binance-price-monitor-baota.zip"
$stage = Join-Path $env:TEMP "bpm-baota-pack"
$inner = Join-Path $stage "binance-price-monitor"

if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
New-Item -ItemType Directory -Path $inner | Out-Null

$excludeDirs = @("node_modules", ".next", ".git", "data", ".cursor", "agent-transcripts")
$excludeFiles = @(".env.local", ".env", "*.db", "*.zip")

Get-ChildItem -Path $root -Force | ForEach-Object {
  if ($_.PSIsContainer -and $excludeDirs -contains $_.Name) { return }
  if (-not $_.PSIsContainer) {
    foreach ($pat in $excludeFiles) {
      if ($_.Name -like $pat) { return }
    }
  }
  Copy-Item -Path $_.FullName -Destination (Join-Path $inner $_.Name) -Recurse -Force
}

New-Item -ItemType Directory -Path (Join-Path $inner "data") -Force | Out-Null
Set-Content -Path (Join-Path $inner "data\.gitkeep") -Value ""

if (Test-Path $outZip) { Remove-Item -Force $outZip }

# 用 .NET ZipArchive + 正斜杠条目名，避免 Linux unzip 警告/解压错乱
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$zipStream = [System.IO.File]::Open($outZip, [System.IO.FileMode]::Create)
$archive = New-Object System.IO.Compression.ZipArchive($zipStream, [System.IO.Compression.ZipArchiveMode]::Create)
try {
  Get-ChildItem -Path $stage -Recurse -File | ForEach-Object {
    $rel = $_.FullName.Substring($stage.Length).TrimStart("\").Replace("\", "/")
    [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
      $archive,
      $_.FullName,
      $rel,
      [System.IO.Compression.CompressionLevel]::Optimal
    )
  }
}
finally {
  $archive.Dispose()
  $zipStream.Dispose()
}

Remove-Item -Recurse -Force $stage
Write-Host "OK: $outZip"
Write-Host ("Size: {0:N1} MB" -f ((Get-Item $outZip).Length / 1MB))
