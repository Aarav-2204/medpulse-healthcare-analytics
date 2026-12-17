# MedPulse Healthcare Analytics Dashboard — Local Launcher
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$NodeDir = "$env:LOCALAPPDATA\Programs\nodejs"
if (Test-Path $NodeDir) {
    $env:Path = "$NodeDir;$env:Path"
}

Write-Host "Starting FastAPI backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Root\backend'; & '.\.venv\Scripts\uvicorn.exe' app.main:app --reload --port 8000"

Write-Host "Starting React Vite frontend on http://localhost:5173 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:Path = '$NodeDir;' + `$env:Path; Set-Location '$Root\frontend'; npm run dev"
