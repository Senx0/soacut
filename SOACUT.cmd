@echo off
rem Opens the menu of SOACUT with a double click. A file or a folder that is dropped on it opens at once.
rem This file holds plain English letters only, because Windows reads others in it wrong. The long line is Arabic.
setlocal
title SOACUT
if not exist "%~dp0scripts\prestart.mjs" (
  echo.
  echo  Unpack the ZIP file first: right-click it, choose Extract All, then open SOACUT in the new folder.
  powershell -NoProfile -Command "[Console]::OutputEncoding = [Text.Encoding]::UTF8; [regex]::Unescape(' .\u062F\u064A\u062F\u062C\u0644\u0627 \u062F\u0644\u062C\u0645\u0644\u0627 \u0646\u0645 SOACUT \u062D\u062A\u0641\u0627 \u0645\u062B \u060CExtract All \u0631\u062A\u062E\u0627\u0648 \u060C\u0646\u0645\u064A\uFEF7\u0627 \u0631\u0632\u0644\u0627\u0628 \u0647\u064A\u0644\u0639 \u0637\u063A\u0636\u0627 :\uFEFB\u0648\u0623 ZIP \u0641\u0644\u0645 \u0637\u063A\u0636 \u0643\u0641')"
  echo.
  pause
  exit /b 1
)
where /q node
if errorlevel 1 (
  start "" "%~dp0scripts\get-node.html"
  exit /b 1
)
node "%~dp0scripts\prestart.mjs"
if errorlevel 3 start "" "%~dp0scripts\get-node.html"
if errorlevel 1 (
  pause
  exit /b 1
)
rem A path that was typed starts from this folder. In every other case the folder of the user is the better start.
if /i "%~1"=="%~f1" cd /d "%USERPROFILE%"
node "%~dp0packages\cli\dist\soacut.mjs" %*
if errorlevel 1 pause
