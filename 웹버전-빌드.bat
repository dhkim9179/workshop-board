@echo off
chcp 65001 > nul
cd /d "%~dp0"
where node > nul 2> nul
if errorlevel 1 (
  echo [오류] Node.js가 설치되어 있지 않아요. https://nodejs.org 에서 LTS 버전을 설치해주세요.
  pause
  exit /b 1
)
node scripts\build.js
if errorlevel 1 ( pause & exit /b 1 )
start "" "%~dp0dist\index.html"
