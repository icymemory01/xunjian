@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动寻建演示服务...
echo 启动后请在浏览器打开 http://127.0.0.1:8787/
echo 按 Ctrl+C 可停止服务。
node server\server.js
if errorlevel 1 pause
