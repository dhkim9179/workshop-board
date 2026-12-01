@echo off
chcp 65001 > nul
cd /d "%~dp0"
where node > nul 2> nul
if errorlevel 1 (
  echo [오류] Node.js가 설치되어 있지 않아요. https://nodejs.org 에서 LTS 버전을 설치해주세요.
  pause
  exit /b 1
)
echo [1/2] 패키지 설치 중... (처음 한 번은 몇 분 걸려요)
call npm install --no-audit --no-fund
if errorlevel 1 ( echo [오류] npm install 실패 & pause & exit /b 1 )
echo [2/2] 윈도우 앱 만드는 중...
call npm run dist:win
if errorlevel 1 ( echo [오류] 빌드 실패 & pause & exit /b 1 )
echo.
echo 완료! release 폴더에 포터블 exe와 설치 파일이 만들어졌어요.
start "" "%~dp0release"
pause
