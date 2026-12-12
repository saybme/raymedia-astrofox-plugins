@echo off
cd /d "%~dp0"
where node >nul 2>nul
if not errorlevel 1 (
  node server.cjs
  goto finish
)
where py >nul 2>nul
if not errorlevel 1 (
  py -3 server.py
  goto finish
)
where python >nul 2>nul
if not errorlevel 1 (
  python server.py
  goto finish
)
echo Install Node.js or Python 3 and try again.
:finish
pause
