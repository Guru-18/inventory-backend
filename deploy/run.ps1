# Runs one part of the program and writes its output to backend\deploy\logs. Used by the scheduled tasks (install-tasks.ps1).
param([Parameter(Mandatory)][ValidateSet('api', 'web')][string]$Part, [Parameter(Mandatory)][string]$Node)
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent   # the folder that holds backend and frontend
$logs = Join-Path $PSScriptRoot 'logs'
New-Item -ItemType Directory -Force $logs | Out-Null
$log = Join-Path $logs "$Part.log"
if ((Test-Path $log) -and (Get-Item $log).Length -gt 20MB) { Move-Item $log "$log.old" -Force }
$env:NODE_ENV = 'production'
$env:HOST = '127.0.0.1'   # only the reverse proxy on this computer talks to the programs
if ($Part -eq 'api') {
  Set-Location (Join-Path $root 'backend')
  cmd /c "`"$Node`" dist\main.js >> `"$log`" 2>&1"
} else {
  Set-Location (Join-Path $root 'frontend')
  cmd /c "`"$Node`" node_modules\next\dist\bin\next start -p 3000 -H 127.0.0.1 >> `"$log`" 2>&1"
}
exit $LASTEXITCODE
