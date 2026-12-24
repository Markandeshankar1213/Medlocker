$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "=== MedLocker Local Ambient Scribe (100% On-Device) ===" -ForegroundColor Cyan

if (-not (Test-Path ".\venv\Scripts\python.exe")) {
    Write-Host "Creating local Python virtual environment..." -ForegroundColor Yellow
    python -m venv venv
}

Write-Host "Checking dependencies..." -ForegroundColor Yellow
.\venv\Scripts\python.exe -m pip install --upgrade pip --quiet
.\venv\Scripts\python.exe -m pip install -r requirements.txt

Write-Host "`nChecking GPU..." -ForegroundColor Cyan
if (Get-Command nvidia-smi -ErrorAction SilentlyContinue) {
    nvidia-smi --query-gpu=name,memory.total --format=csv,noheader
} else {
    Write-Host "No NVIDIA GPU detected; will run on CPU (int8)." -ForegroundColor Yellow
}

Write-Host "`nChecking local Ollama..." -ForegroundColor Cyan
if (Get-Command ollama -ErrorAction SilentlyContinue) {
    try {
        Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 2 | Out-Null
        Write-Host "Ollama is running locally." -ForegroundColor Green
    } catch {
        Write-Host "Ollama is installed but not running. Starting 'ollama serve' in background..." -ForegroundColor Yellow
        Start-Process -FilePath "ollama" -ArgumentList "serve" -WindowStyle Hidden
        Start-Sleep -Seconds 2
    }
} else {
    Write-Host "Ollama not found. Install from https://ollama.com for local LLM SOAP generation (fallback rule extractor stays active)." -ForegroundColor Yellow
}

Write-Host "`nStarting Local Scribe server on http://127.0.0.1:8010 (Zero Cloud Exposure)..." -ForegroundColor Green
.\venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8010
