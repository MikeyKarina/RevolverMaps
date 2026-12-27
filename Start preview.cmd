@echo off
cd /d "%~dp0"
set PORT=4182
echo Once the server starts open http://127.0.0.1:4182/ or http://127.0.0.1:4182/demo.html
echo Leave this window open to keep the preview running.
node scripts/demo.js --local
pause
