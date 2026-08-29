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

$AdminDataRoot = Join-Path $AdminTarget "data"
New-Item -ItemType Directory -Force -Path $AdminDataRoot | Out-Null
$ConfigSource = Join-Path $AdminRoot "data\config.json"
if (Test-Path -LiteralPath $ConfigSource) {
  Copy-Item -LiteralPath $ConfigSource -Destination $AdminDataRoot -Force
}

$DefaultDataSource = Join-Path $ProjectRoot "data"
if (Test-Path -LiteralPath $DefaultDataSource) {
  Copy-Item -LiteralPath $DefaultDataSource -Destination $StagingRoot -Recurse -Force
}

$RootAssetsSource = Join-Path $ProjectRoot "assets"
if (Test-Path -LiteralPath $RootAssetsSource) {
  Copy-Item -LiteralPath $RootAssetsSource -Destination $StagingRoot -Recurse -Force
}

$SubpkgTarget = Join-Path $StagingRoot "subpkg"
New-Item -ItemType Directory -Force -Path $SubpkgTarget | Out-Null
$SubpkgAssetFolders = @(
  "assets",
  "beta-benefit\assets",
  "feedback\assets",
  "identity-gallery\assets",
  "invite\assets"
)
foreach ($Folder in $SubpkgAssetFolders) {
  $Source = Join-Path (Join-Path $ProjectRoot "subpkg") $Folder
  if (Test-Path -LiteralPath $Source) {
    $Destination = Join-Path $SubpkgTarget $Folder
    $DestinationParent = Split-Path -Parent $Destination
    New-Item -ItemType Directory -Force -Path $DestinationParent | Out-Null
    Copy-Item -LiteralPath $Source -Destination $DestinationParent -Recurse -Force
  }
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
- admin/static plus root assets/subpkg assets contain fonts and static images required by the experience version.
- After deployment, run locally: npm run check:online
"@
Set-Content -LiteralPath $NotesPath -Value $Notes -Encoding UTF8

if (Test-Path -LiteralPath $ZipPath) {
  Remove-Item -LiteralPath $ZipPath -Force
}

Compress-Archive -Path (Join-Path $StagingRoot "*") -DestinationPath $ZipPath -Force

Write-Output "Created deploy package: $ZipPath"
