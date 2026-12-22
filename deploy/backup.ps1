# Nightly backup: database (pg_dump) + scanned bills. Keeps the last 30 days of its own dumps.
#   powershell -ExecutionPolicy Bypass -File backend\deploy\backup.ps1 -Target E:\inventory-backup
param([Parameter(Mandatory)][string]$Target, [int]$KeepDays = 30)
$ErrorActionPreference = 'Stop'
$backend = Split-Path $PSScriptRoot -Parent
$envText = Get-Content (Join-Path $backend '.env')
$url = ($envText | Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } | Select-Object -First 1) -replace '^\s*DATABASE_URL\s*=\s*"?|"?\s*$', ''
if (-not $url) { throw 'DATABASE_URL is not set in backend\.env' }
$db = [Uri]$url
$user, $password = $db.UserInfo -split ':', 2 | ForEach-Object { [Uri]::UnescapeDataString($_) }

$pgDump = Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\pg_dump.exe' -ErrorAction SilentlyContinue |
  Sort-Object { [int]($_.FullName -replace '.*PostgreSQL\\(\d+).*', '$1') } | Select-Object -Last 1
if (-not $pgDump) { throw 'pg_dump.exe was not found under C:\Program Files\PostgreSQL' }

New-Item -ItemType Directory -Force $Target | Out-Null
$file = Join-Path $Target ('inventory-{0:yyyyMMdd-HHmm}.dump' -f (Get-Date))
$env:PGPASSWORD = $password
try {
  & $pgDump.FullName -w -h $db.Host -p $(if ($db.Port -gt 0) { $db.Port } else { 5432 }) -U $user -n public -F c -f $file $db.AbsolutePath.Trim('/')
  if ($LASTEXITCODE -ne 0) { throw "pg_dump failed ($LASTEXITCODE)" }
} finally { $env:PGPASSWORD = $null }

$uploads = Join-Path $backend 'uploads'
if (Test-Path $uploads) {
  robocopy $uploads (Join-Path $Target 'uploads') /E /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null   # adds only, never deletes
  if ($LASTEXITCODE -ge 8) { throw "Copying the uploads failed ($LASTEXITCODE)" }
}
# Old dumps go only after today's one is safely written.
Get-ChildItem $Target -Filter 'inventory-*.dump' | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$KeepDays) } | Remove-Item -Force -Confirm:$false
Write-Output "Backup written: $file ($([math]::Round((Get-Item $file).Length / 1MB, 1)) MB)"
exit 0
