#Requires -RunAsAdministrator
# Starts the program with Windows and makes a backup every night, using the Windows Task Scheduler.
#   powershell -ExecutionPolicy Bypass -File backend\deploy\install-tasks.ps1 -BackupTarget E:\inventory-backup
# Remove again:  Get-ScheduledTask -TaskPath '\SiteInventory\' | Unregister-ScheduledTask
param([Parameter(Mandatory)][string]$BackupTarget, [string]$BackupTime = '22:00')
$ErrorActionPreference = 'Stop'
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent   # the folder that holds backend and frontend
$node = (Get-Command node).Source
foreach ($f in 'backend\dist\main.js', 'backend\.env', 'frontend\.next\BUILD_ID') { if (-not (Test-Path (Join-Path $root $f))) { throw "$f is missing. Follow backend\deploy\DEPLOY.md first." } }

# A Windows account with few rights; it may write only where it has to.
$account = 'NT AUTHORITY\LOCAL SERVICE'
foreach ($d in (Join-Path $root 'backend\uploads'), (Join-Path $PSScriptRoot 'logs'), $BackupTarget) {
  New-Item -ItemType Directory -Force $d | Out-Null
  icacls $d /grant "${account}:(OI)(CI)M" | Out-Null
}
$principal = New-ScheduledTaskPrincipal -UserId $account -LogonType ServiceAccount
$forever = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
function New-PsAction([string]$Arguments) { New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -File $Arguments" }

foreach ($part in 'api', 'web') {
  Register-ScheduledTask -TaskPath '\SiteInventory\' -TaskName $part -Principal $principal -Settings $forever -Trigger (New-ScheduledTaskTrigger -AtStartup) `
    -Action (New-PsAction "`"$PSScriptRoot\run.ps1`" -Part $part -Node `"$node`"") -Force | Out-Null
  Start-ScheduledTask -TaskPath '\SiteInventory\' -TaskName $part
}
Register-ScheduledTask -TaskPath '\SiteInventory\' -TaskName 'backup' -Principal $principal -Settings (New-ScheduledTaskSettingsSet -StartWhenAvailable) `
  -Trigger (New-ScheduledTaskTrigger -Daily -At $BackupTime) -Action (New-PsAction "`"$PSScriptRoot\backup.ps1`" -Target `"$BackupTarget`"") -Force | Out-Null
Write-Output 'Installed: api, web (at startup) and backup (daily). Check with: Get-ScheduledTask -TaskPath "\SiteInventory\"'
