$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$env:DEBUG = "True"
Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
Remove-Item Env:VITE_API_URL -ErrorAction SilentlyContinue
function Run([string]$exe, [string[]]$params) {
    & $exe @params
    if ($LASTEXITCODE -ne 0) { throw "Error ($LASTEXITCODE): $exe $params" }
}
if (-not (Get-Command python -ErrorAction SilentlyContinue)) { throw 'Instala Python 3.12 o 3.13 y agregalo al PATH.' }
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw 'Instala Node.js 22 LTS.' }
Set-Location "$PSScriptRoot\backend"
if (-not (Test-Path '.venv\Scripts\python.exe')) { Run 'python' @('-m','venv','.venv') }
$py = (Resolve-Path '.venv\Scripts\python.exe').Path
Run $py @('-m','pip','install','-r','requirements.txt')
Run $py @('manage.py','check')
Run $py @('manage.py','makemigrations','--check','--dry-run')
Run $py @('manage.py','migrate','--noinput')
Run $py @('manage.py','seed_demo')
Run $py @('manage.py','seed_agro_demo')
Run $py @('manage.py','test')
Set-Location "$PSScriptRoot\frontend"
Run 'npm.cmd' @('install')
Run 'npm.cmd' @('run','build')
$leak = Get-ChildItem -Path 'dist' -Filter '*.js' -Recurse | Select-String -Pattern 'admin12345|productor123|resto12345' -List
if ($leak) { throw 'Se encontraron credenciales demo en dist. No publiques esta compilacion.' }
Write-Host 'INSTALACION Y PRUEBAS COMPLETADAS. Ejecuta INICIAR.ps1.' -ForegroundColor Green
