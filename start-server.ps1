Set-Location $PSScriptRoot
Write-Host '正在启动寻建演示服务...'
Write-Host '启动后请在浏览器打开 http://127.0.0.1:8787/'
Write-Host '按 Ctrl+C 可停止服务。'
node .\server\server.js
