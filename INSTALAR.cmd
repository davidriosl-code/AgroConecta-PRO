@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0INSTALAR.ps1"
if errorlevel 1 (echo Instalacion detenida por un error.) else (echo Listo. Ejecuta INICIAR.cmd.)
pause
