@echo off
setlocal EnableExtensions DisableDelayedExpansion
title StockAnalyzer - Symbol einrichten
echo.
echo  StockAnalyzer Pro
echo  Neues Symbol fuer StockAnalyzer-Verknuepfungen einrichten
echo.
if not exist "%~dp0Dateien\Icon.js" (
    echo Bitte zuerst die ZIP-Datei vollstaendig entpacken.
    pause
    exit /b 1
)
"%SystemRoot%\System32\cscript.exe" //NoLogo "%~dp0Dateien\Icon.js" install
set "iconResult=%errorlevel%"
if not "%iconResult%"=="0" echo Weitere Hilfe findest du in Anleitung.txt.
echo.
pause
exit /b %iconResult%
