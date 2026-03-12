#!/usr/bin/env pwsh
# Build script for Copra Logbook - Creates a self-contained Windows executable

$ErrorActionPreference = "Stop"

Write-Host "=== Building Copra Logbook ===" -ForegroundColor Cyan

# 1. Build frontend
Write-Host "`n[1/3] Building React frontend..." -ForegroundColor Yellow
Push-Location copra-buy-and-sell-digital-logbook-web
npm ci
npm run build
Pop-Location

# 2. Copy frontend to wwwroot
Write-Host "`n[2/3] Copying frontend to wwwroot..." -ForegroundColor Yellow
New-Item -ItemType Directory -Force -Path "src\CopraLogbook.API\wwwroot" | Out-Null
Copy-Item -Path "copra-buy-and-sell-digital-logbook-web\dist\*" -Destination "src\CopraLogbook.API\wwwroot" -Recurse -Force

# 3. Publish .NET application
Write-Host "`n[3/3] Publishing .NET application..." -ForegroundColor Yellow
dotnet publish src/CopraLogbook.API/CopraLogbook.API.csproj -c Release -r win-x64 -o publish

Write-Host "`n=== Build Complete ===" -ForegroundColor Green
Write-Host "Output: publish\CopraLogbook.exe" -ForegroundColor Cyan
Write-Host "Run with: .\publish\CopraLogbook.exe --urls http://localhost:5000" -ForegroundColor Cyan
