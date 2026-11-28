# 打包宝塔部署 zip（精简依赖、正斜杠路径，兼容 Linux）
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$desktop = [Environment]::GetFolderPath("Desktop")
$outZip = Join-Path $desktop "binance-price-monitor-baota.zip"
$stage = Join-Path $env:TEMP "bpm-baota-pack"
$innerName = "binance-price-monitor"
$inner = Join-Path $stage $innerName

if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
New-Item -ItemType Directory -Path $inner | Out-Null

$excludeDirs = @("node_modules", ".next", ".git", "data", ".cursor", "agent-transcripts", ".open-next", ".wrangler")
$excludeFiles = @(".env.local", ".env", "*.db", "*.zip", "package-lock.json")

Get-ChildItem -Path $root -Force | ForEach-Object {
  if ($_.PSIsContainer -and $excludeDirs -contains $_.Name) { return }
  if (-not $_.PSIsContainer) {
    foreach ($pat in $excludeFiles) {
      if ($_.Name -like $pat) { return }
    }
  }
  Copy-Item -Path $_.FullName -Destination (Join-Path $inner $_.Name) -Recurse -Force
}

# 用精简 package 覆盖（不含 wrangler / OpenNext）
$baotaPkg = Join-Path $inner "deploy\baota\package.baota.json"
if (Test-Path $baotaPkg) {
  Copy-Item -Force $baotaPkg (Join-Path $inner "package.json")
}

New-Item -ItemType Directory -Path (Join-Path $inner "data") -Force | Out-Null
Set-Content -Path (Join-Path $inner "data\.gitkeep") -Value ""

# 写入说明
@(
  "1. 上传本 zip 到服务器，例如 /tmp/"
  "2. 执行："
  "   rm -rf /www/wwwroot/biance-price-monitor"
  "   mkdir -p /www/wwwroot/biance-price-monitor"
  "   unzip -o /tmp/binance-price-monitor-baota.zip -d /tmp/bpm-unpack"
  "   cp -a /tmp/bpm-unpack/binance-price-monitor/. /www/wwwroot/biance-price-monitor/"
  "   cd /www/wwwroot/biance-price-monitor && APP_PORT=16357 bash deploy/baota/install-local.sh"
  "3. 宝塔反代到 http://127.0.0.1:16357"
) | Set-Content -Encoding UTF8 (Join-Path $inner "INSTALL.txt")

if (Test-Path $outZip) { Remove-Item -Force $outZip }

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
