@echo off
setlocal EnableExtensions DisableDelayedExpansion
title StockAnalyzer - Symbol wiederherstellen
echo.
echo  StockAnalyzer Pro
echo  Vorherige Symbole der Verknuepfungen wiederherstellen
echo.
if not exist "%~dp0Dateien\Icon.js" (
    echo Bitte zuerst die ZIP-Datei vollstaendig entpacken.
    pause
    exit /b 1
)
"%SystemRoot%\System32\cscript.exe" //NoLogo "%~dp0Dateien\Icon.js" restore
set "iconResult=%errorlevel%"
if not "%iconResult%"=="0" echo Weitere Hilfe findest du in Anleitung.txt.
echo.
pause
exit /b %iconResult%
