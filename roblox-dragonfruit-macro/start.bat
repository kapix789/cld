@echo off
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
    py -3 dragonfruit_macro.py %*
) else (
    python dragonfruit_macro.py %*
)
pause
