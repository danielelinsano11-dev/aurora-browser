@echo off
cd /d "%~dp0"
where npm >nul 2>nul || (echo Instala Node.js desde https://nodejs.org/ y vuelve a abrir este archivo. & pause & exit /b 1)
call npm install || goto error
call npm run build:win || goto error
start "" "%~dp0dist"
echo Listo.
pause
exit /b 0
:error
echo Ha fallado la compilacion. Revisa el mensaje de arriba.
pause
exit /b 1
