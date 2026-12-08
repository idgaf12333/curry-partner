@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Node.js 22.13 or newer is required for the local database.
 echo For an instant design preview, open design\CurryPartner-prototype.html.
 pause
 exit /b 1
)
node -e "const v=process.versions.node.split('.').map(Number);process.exit(v[0]>22 || v[0]===22 && v[1]>=13 ? 0 : 1)"
if errorlevel 1 (
 echo Please update Node.js to version 22.13 or newer.
 pause
 exit /b 1
)
echo Open the local address printed below in your browser.
node server\main.js
if errorlevel 1 pause
