@echo off
setlocal
cd /d "%~dp0"
if not exist "node_modules\three\build\three.module.js" (
  call rtk npm ci --ignore-scripts --no-audit --no-fund
  if errorlevel 1 goto problem
)
rtk proxy powershell -NoProfile -Command "$app=Get-AppxPackage -Name OpenAI.Codex -ErrorAction SilentlyContinue | Select-Object -First 1; if($app -and !$env:MARKET_CODEX){$env:CODEX_APP_RUNTIME_CLI_PATH=Join-Path $app.InstallLocation 'app\resources\codex.exe'}; $url='http://127.0.0.1:4317'; try { $s=Invoke-RestMethod -TimeoutSec 2 -Uri ($url+'/api/state'); if($s.mode -eq 'live'){Start-Process -FilePath $url; exit 0}; throw 'Port already in use' } catch [System.Net.WebException] {} ; rtk proxy node server.js --open; exit $LASTEXITCODE"
if errorlevel 1 goto problem
exit /b 0
:problem
echo Agent Market could not start. Check Node.js 24.12+, npm, RTK and port 4317.
pause
exit /b 1
