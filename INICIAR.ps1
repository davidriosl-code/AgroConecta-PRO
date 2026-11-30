$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:DEBUG = 'True'
Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
Remove-Item Env:VITE_API_URL -ErrorAction SilentlyContinue
Remove-Item Env:DJANGO_SETTINGS_MODULE -ErrorAction SilentlyContinue
$backend = Join-Path $PSScriptRoot 'backend'
$frontend = Join-Path $PSScriptRoot 'frontend'
$py = Join-Path $backend '.venv\Scripts\python.exe'
$vite = Join-Path $frontend 'node_modules\vite\bin\vite.js'
if (-not (Test-Path $py) -or -not (Test-Path $vite)) { throw 'Primero ejecuta PREPARAR_PC.ps1.' }
function FreePort([int]$from) {
  for ($port=$from; $port -lt ($from+50); $port++) {
    $listener = $null
    try {
      $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback,$port)
      $listener.Start(); return $port
    } catch {} finally {if ($listener) {$listener.Stop()}}
  }
  throw "No hay puerto libre desde $from."
}
function OpenShell([string]$dir,[string]$command) {
  $encoded=[Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($command))
  Start-Process powershell.exe -WorkingDirectory $dir -ArgumentList '-NoProfile','-NoExit','-EncodedCommand',$encoded -PassThru
}
Push-Location $backend
try {
  & $py manage.py check
  if ($LASTEXITCODE -ne 0) {throw 'Django check fallo.'}
  & $py manage.py migrate --check
  if ($LASTEXITCODE -ne 0) {throw 'Hay migraciones pendientes. Ejecuta PREPARAR_PC.ps1 o el reparador.'}
} finally {Pop-Location}
# Preferir puertos distintos a los usados por versiones antiguas.
$bp = FreePort 8001
$fp = FreePort 5174
$env:AGRO_LOCAL_INSTANCE = [guid]::NewGuid().ToString('N')
$base = "http://127.0.0.1:$bp/api/"
$frontUrl = "http://127.0.0.1:$fp"
$env:FRONTEND_ORIGINS = "$frontUrl,http://localhost:$fp"
$backProcess = OpenShell $backend ("`$Host.UI.RawUI.WindowTitle = 'AgroConecta PRO - Django $bp'; & .\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:$bp --noreload")
$ready = $false
for ($i=0; $i -lt 25; $i++) {
  try {
    $r = Invoke-RestMethod -Uri ($base+'health/') -TimeoutSec 2 -ErrorAction Stop
    if ($r.version -eq 'agroconecta-pro-fix1' -and $r.instance -eq $env:AGRO_LOCAL_INSTANCE) {$ready=$true;break}
  } catch {}
  Start-Sleep -Milliseconds 600
}
if (-not $ready) {throw "El backend PRO no respondio con su identidad en $base. Revisa la nueva terminal Django. React no fue iniciado."}
$cors = Invoke-WebRequest -Uri ($base+'health/') -Headers @{Origin=$frontUrl} -UseBasicParsing -TimeoutSec 5
if ($cors.Headers['Access-Control-Allow-Origin'] -ne $frontUrl) {throw 'CORS no permite el puerto seleccionado. Revisa FRONTEND_ORIGINS.'}
$env:VITE_API_URL = $base
$frontProcess = OpenShell $frontend ("`$Host.UI.RawUI.WindowTitle = 'AgroConecta PRO - React $fp'; & node.exe .\node_modules\vite\bin\vite.js --host 127.0.0.1 --port $fp --strictPort")
$ready = $false
for ($i=0; $i -lt 25; $i++) {
  try {
    $r = Invoke-WebRequest -Uri "http://127.0.0.1:$fp/src/services/api.js" -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
    if ($r.StatusCode -eq 200 -and $r.Content.Contains($base)) {$ready=$true;break}
  } catch {}
  Start-Sleep -Milliseconds 600
}
if (-not $ready) {throw 'React no confirmo la URL de la API PRO. Revisa su terminal. No se abrira una pagina incorrecta.'}
Write-Host "Backend PRO confirmado: $base" -ForegroundColor Green
Write-Host "Frontend PRO: $frontUrl" -ForegroundColor Green
Write-Host 'Usa la nueva direccion. Inicia sesion de nuevo. No cierres las dos terminales.'
Start-Process $frontUrl
