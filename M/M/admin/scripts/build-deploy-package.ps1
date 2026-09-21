$ErrorActionPreference = "Stop"

$ScriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$AdminRoot = Split-Path -Parent $ScriptRoot
$ProjectRoot = Split-Path -Parent $AdminRoot
$Stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$DeployRoot = Join-Path $ProjectRoot "output\deploy"
$PackageName = "ming-admin-online-package-$Stamp"
$StagingRoot = Join-Path $DeployRoot $PackageName
$ZipPath = Join-Path $DeployRoot "$PackageName.zip"
$AdminTarget = Join-Path $StagingRoot "admin"

New-Item -ItemType Directory -Force -Path $DeployRoot | Out-Null
New-Item -ItemType Directory -Force -Path $StagingRoot | Out-Null
New-Item -ItemType Directory -Force -Path $AdminTarget | Out-Null

$AdminFolders = @("server", "public", "static", "database", "scripts")
foreach ($Folder in $AdminFolders) {
  $Source = Join-Path $AdminRoot $Folder
  if (Test-Path -LiteralPath $Source) {
    Copy-Item -LiteralPath $Source -Destination $AdminTarget -Recurse -Force
  }
}

$AdminFiles = @("package.json", "package-lock.json", "README.md")
foreach ($File in $AdminFiles) {
  $Source = Join-Path $AdminRoot $File
  if (Test-Path -LiteralPath $Source) {
    Copy-Item -LiteralPath $Source -Destination $AdminTarget -Force
  }
}

$ProjectFolders = @(
  "assets",
  "components",
  "custom-tab-bar",
  "data",
  "docs",
  "miniapp-platforms",
  "pages",
  "services",
  "subpkg",
  "tools",
  "utils"
)
foreach ($Folder in $ProjectFolders) {
  $Source = Join-Path $ProjectRoot $Folder
  if (Test-Path -LiteralPath $Source) {
    Copy-Item -LiteralPath $Source -Destination $StagingRoot -Recurse -Force
  }
}

$ProjectFiles = @(
  "AGENTS.md",
  "app.js",
  "app.json",
  "app.wxss",
  "project.config.json",
  "sitemap.json"
)
foreach ($File in $ProjectFiles) {
  $Source = Join-Path $ProjectRoot $File
  if (Test-Path -LiteralPath $Source) {
    Copy-Item -LiteralPath $Source -Destination $StagingRoot -Force
  }
}

$AdminDataRoot = Join-Path $AdminTarget "data"
New-Item -ItemType Directory -Force -Path $AdminDataRoot | Out-Null
$ConfigSource = Join-Path $AdminRoot "data\config.json"
if (Test-Path -LiteralPath $ConfigSource) {
  Copy-Item -LiteralPath $ConfigSource -Destination $AdminDataRoot -Force
}

$NotesPath = Join-Path $StagingRoot "DEPLOY-README.txt"
$Notes = @"
DaMing YiGuanJu online release package

Suggested deployment:
1. Upload this package content to the online project directory.
2. Enter the admin directory: cd admin
3. Run npm ci --omit=dev on the server.
4. Set environment variables:
   PORT=3000
   HOST=0.0.0.0
   PUBLIC_BASE_URL=https://dm.hanguanrj.cn
   Optional Douyin Mini Program auth:
   DOUYIN_APP_ID=your-douyin-app-id
   DOUYIN_APP_SECRET=your-douyin-app-secret
   DOUYIN_APP_PRIVATE_KEY=your-paired-rsa-private-key
5. Start node server/index.js, or use pm2/systemd.
6. Use Nginx / BaoTa to reverse proxy https://dm.hanguanrj.cn to this service port.
7. Configure WeChat Mini Program legal domains:
   request domain: https://dm.hanguanrj.cn
   downloadFile domain: https://dm.hanguanrj.cn
8. Optional Tencent COS image storage:
   COS_ENABLED=true
   COS_BUCKET=daming-1429150374
   COS_REGION=ap-chengdu
   COS_SECRET_ID=your-secret-id
   COS_SECRET_KEY=your-secret-key
   COS_PUBLIC_BASE_URL=https://daming-1429150374.cos.ap-chengdu.myqcloud.com
   CDN_PUBLIC_BASE_URL=https://cdn.hanguanrj.cn
   Then run: npm run cos:dry-run && npm run cos:migrate

Notes:
- admin/data/config.json is the current local admin config. Back up online data or database before overwrite.
- The package includes the complete mini-program source, backend source, admin/static, root assets and subpackage assets.
- After deployment, run locally: npm run check:online
"@
Set-Content -LiteralPath $NotesPath -Value $Notes -Encoding UTF8

if (Test-Path -LiteralPath $ZipPath) {
  Remove-Item -LiteralPath $ZipPath -Force
}

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$ResolvedStagingRoot = (Resolve-Path -LiteralPath $StagingRoot).Path.TrimEnd(
  [System.IO.Path]::DirectorySeparatorChar,
  [System.IO.Path]::AltDirectorySeparatorChar
)
$ZipFile = [System.IO.File]::Open($ZipPath, [System.IO.FileMode]::CreateNew)
try {
  $ZipArchive = New-Object System.IO.Compression.ZipArchive(
    $ZipFile,
    [System.IO.Compression.ZipArchiveMode]::Create
  )
  try {
    Get-ChildItem -LiteralPath $StagingRoot -Recurse -File |
      Sort-Object FullName |
      ForEach-Object {
        $ResolvedFile = (Resolve-Path -LiteralPath $_.FullName).Path
        $RootPrefix = $ResolvedStagingRoot + [System.IO.Path]::DirectorySeparatorChar
        if (-not $ResolvedFile.StartsWith($RootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
          throw "Unexpected deploy package path: $ResolvedFile"
        }

        $EntryName = $ResolvedFile.Substring($RootPrefix.Length)
        $EntryName = $EntryName.Replace([System.IO.Path]::DirectorySeparatorChar, '/')
        $EntryName = $EntryName.Replace([System.IO.Path]::AltDirectorySeparatorChar, '/')
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
          $ZipArchive,
          $ResolvedFile,
          $EntryName,
          [System.IO.Compression.CompressionLevel]::Optimal
        ) | Out-Null
      }
  } finally {
    $ZipArchive.Dispose()
  }
} finally {
  $ZipFile.Dispose()
}

Write-Output "Created deploy package: $ZipPath"
