@echo off
setlocal
cd /d "%~dp0"
rtk proxy claude auth login
if errorlevel 1 goto problem
rtk proxy claude auth status --text
if errorlevel 1 goto problem
echo Agent Market detects the login automatically within 30 seconds.
pause
exit /b 0
:problem
echo Sign-in did not complete. Restart this helper when ready.
pause
exit /b 1
