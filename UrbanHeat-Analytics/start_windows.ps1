# Start UrbanHeat Analytics (FastAPI Backend + React Frontend) on Windows
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root'; .\.venv\Scripts\uvicorn.exe backend.app.main:app --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\frontend'; npm.cmd run dev"
Write-Host "Started FastAPI on http://127.0.0.1:8000 and Vite UI on http://localhost:5173"
