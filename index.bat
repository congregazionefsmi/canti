@echo off
setlocal
set "SCRIPT_DIR=%~dp0"
set "PDF=%~1"
if "%PDF%"=="" set "PDF=%SCRIPT_DIR%Filipino Music Sheet.pdf"

powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%index_pdf.ps1" -PdfPath "%PDF%"

echo.
pause