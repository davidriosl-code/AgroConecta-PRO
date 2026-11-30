$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:DEBUG = 'True'
Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
Remove-Item Env:VITE_API_URL -ErrorAction SilentlyContinue
function Run([string]$exe,[string[]]$a) { & $exe @a; if ($LASTEXITCODE -ne 0) {throw "Error ($LASTEXITCODE): $exe $a"} }
$python = Get-Command python.exe -ErrorAction SilentlyContinue
$launcher = Get-Command py.exe -ErrorAction SilentlyContinue
if (-not $python -and -not $launcher) {throw 'Instala Python 3.12 o 3.13.'}
$npm = (Get-Command npm.cmd -ErrorAction Stop).Source
$backend = Join-Path $PSScriptRoot 'backend'
$frontend = Join-Path $PSScriptRoot 'frontend'
Push-Location $backend
try {
  if (Test-Path 'db.sqlite3') {Copy-Item 'db.sqlite3' (Join-Path ([IO.Path]::GetTempPath()) ('AgroConecta_db_'+[guid]::NewGuid()+'.sqlite3'))}
  if (-not (Test-Path '.venv\Scripts\python.exe')) {if ($launcher) {Run $launcher.Source @('-3','-m','venv','.venv')} else {Run $python.Source @('-m','venv','.venv')}}
  $py = (Resolve-Path '.venv\Scripts\python.exe').Path
  Run $py @('-m','pip','install','-r','requirements.txt')
  Run $py @('manage.py','check')
  Run $py @('manage.py','migrate','--noinput')
  Run $py @('manage.py','test')
} finally {Pop-Location}
Push-Location $frontend
try {Run $npm @('ci');Run $npm @('run','build')} finally {Pop-Location}
Write-Host 'PREPARACION COMPLETADA. Ejecuta INICIAR.ps1. No se sembraron datos de demo.' -ForegroundColor Green
