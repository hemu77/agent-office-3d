@echo off
setlocal
cd /d "%~dp0"
rtk proxy powershell -NoProfile -STA -Command "Add-Type -AssemblyName System.Windows.Forms; $picker=New-Object System.Windows.Forms.OpenFileDialog; $picker.Title='Choose your private Agent Office recovery key'; $picker.Filter='Recovery key (*.key)|*.key'; if ($picker.ShowDialog() -ne 'OK') {exit 2}; rtk proxy node restore.mjs $picker.FileName; exit $LASTEXITCODE"
if errorlevel 1 goto problem
call "Start Agent Market.cmd"
exit /b %errorlevel%
:problem
echo Recovery cancelled or failed. Check Node.js 24.12+, RTK and your key.
pause
exit /b 1
