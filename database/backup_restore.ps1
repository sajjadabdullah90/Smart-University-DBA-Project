param(
  [ValidateSet("export","import")]
  [string]$Operation = "export",
  [string]$DumpFile = ""
)

$ErrorActionPreference = "Stop"
$connect = "system@localhost:1521/XEPDB1"

if (-not (Get-Command expdp -ErrorAction SilentlyContinue) -and $Operation -eq "export") {
  throw "expdp was not found. Run this script on the Oracle host with Oracle Database tools on PATH."
}
if (-not (Get-Command impdp -ErrorAction SilentlyContinue) -and $Operation -eq "import") {
  throw "impdp was not found. Run this script on the Oracle host with Oracle Database tools on PATH."
}

if ([string]::IsNullOrWhiteSpace($DumpFile)) {
  if ($Operation -eq "export") {
    $DumpFile = "university_app_$(Get-Date -Format 'yyyyMMdd_HHmmss').dmp"
  } else {
    throw "For import, provide the exact existing dump filename with -DumpFile."
  }
}
if ($DumpFile -notmatch '^[A-Za-z0-9_.-]+\.dmp$') {
  throw "DumpFile must be a simple .dmp filename inside DATA_PUMP_DIR."
}
$logFile = [System.IO.Path]::GetFileNameWithoutExtension($DumpFile) + "_$Operation.log"

Write-Host "Oracle Data Pump $Operation for UNIVERSITY_APP."
Write-Host "Server-side directory: DATA_PUMP_DIR"
Write-Host "Dump file: $DumpFile"
Write-Host "Oracle will prompt for the SYSTEM password; it is not stored in this script."

if ($Operation -eq "export") {
  & expdp $connect "schemas=UNIVERSITY_APP" "directory=DATA_PUMP_DIR" "dumpfile=$DumpFile" "logfile=$logFile"
} else {
  Write-Warning "Import can change existing schema objects/data. Confirm the target database and backup before continuing."
  $confirmation = Read-Host "Type RESTORE to continue"
  if ($confirmation -ne "RESTORE") { throw "Restore cancelled." }
  & impdp $connect "schemas=UNIVERSITY_APP" "directory=DATA_PUMP_DIR" "dumpfile=$DumpFile" "logfile=$logFile"
}
if ($LASTEXITCODE -ne 0) { throw "Data Pump returned exit code $LASTEXITCODE. Review the server-side log." }
Write-Host "Data Pump $Operation finished. Verify the server-side log and application health."
