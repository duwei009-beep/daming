$ErrorActionPreference = "Stop"

$AdminRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$ServerEntry = Join-Path $AdminRoot "server\index.js"
$OutLog = Join-Path $AdminRoot "local-backend.out.log"
$ErrLog = Join-Path $AdminRoot "local-backend.err.log"
$Port = 3000

if (-not (Test-Path -LiteralPath $ServerEntry)) {
  throw "Cannot find server entry: $ServerEntry"
}

$existing = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($existing) {
  exit 0
}

$NodePath = (Get-Command node -ErrorAction Stop).Source

Start-Process `
  -FilePath $NodePath `
  -ArgumentList @($ServerEntry) `
  -WorkingDirectory $AdminRoot `
  -RedirectStandardOutput $OutLog `
  -RedirectStandardError $ErrLog `
  -WindowStyle Hidden

Start-Sleep -Seconds 2

$started = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if (-not $started) {
  if (Test-Path -LiteralPath $ErrLog) {
    Get-Content -LiteralPath $ErrLog -Tail 40
  }
  throw "Local backend did not start on port $Port."
}
