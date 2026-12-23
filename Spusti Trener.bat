@echo off
rem Trener - lokalne spustenie: staticky server na 127.0.0.1:8777 + Edge app okno
setlocal
cd /d "%~dp0"
powershell -NoProfile -Command "try { $null = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8777/index.html' -TimeoutSec 2 } catch { Start-Process -FilePath 'C:\Python315\python.exe' -ArgumentList '-m','http.server','8777','--bind','127.0.0.1' -WorkingDirectory '%~dp0' -WindowStyle Hidden; Start-Sleep -Milliseconds 900 }"
start "" "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --app=http://127.0.0.1:8777/index.html
endlocal
