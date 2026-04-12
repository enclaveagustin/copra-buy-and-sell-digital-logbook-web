$ErrorActionPreference = "Stop"

$deployDir = "$env:USERPROFILE\Desktop\CopraLogbook"
$zipPath   = "$env:USERPROFILE\Desktop\CopraLogbook.zip"
$dbName    = "copralogbook.db"
$dbDest    = Join-Path $deployDir $dbName

Write-Host "=== Copra Logbook Deploy ===" -ForegroundColor Cyan

# 1. Build frontend
Write-Host "[1/5] Building React frontend..." -ForegroundColor Yellow
Push-Location copra-buy-and-sell-digital-logbook-web
npm ci --silent
npm run build
Pop-Location

# 2. Copy frontend to wwwroot
Write-Host "[2/5] Copying frontend assets..." -ForegroundColor Yellow
New-Item -ItemType Directory -Force -Path "src\CopraLogbook.API\wwwroot" | Out-Null
Copy-Item -Path "copra-buy-and-sell-digital-logbook-web\dist\*" -Destination "src\CopraLogbook.API\wwwroot" -Recurse -Force

# 3. Publish .NET backend
Write-Host "[3/5] Publishing .NET backend..." -ForegroundColor Yellow
dotnet publish src/CopraLogbook.API/CopraLogbook.API.csproj -c Release -r win-x64 -o publish --nologo -v quiet

# 4. Back up live database, deploy, restore
Write-Host "[4/5] Deploying to Desktop..." -ForegroundColor Yellow

$dbBytes = $null
if (Test-Path $dbDest) {
    Write-Host "  Backing up $dbName..." -ForegroundColor DarkGray
    $dbBytes = [System.IO.File]::ReadAllBytes($dbDest)
}

if (Test-Path $deployDir) { Remove-Item $deployDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $deployDir | Out-Null
Copy-Item -Path "publish\*" -Destination $deployDir -Recurse -Force

if ($null -ne $dbBytes) {
    [System.IO.File]::WriteAllBytes($dbDest, $dbBytes)
    Write-Host "  Database restored. All records preserved." -ForegroundColor Green
} else {
    Write-Host "  No existing database found. App will create one on first run." -ForegroundColor DarkGray
}

# 5. Zip
Write-Host "[5/5] Creating zip..." -ForegroundColor Yellow
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
Compress-Archive -Path "$deployDir\*" -DestinationPath $zipPath

Write-Host "`n=== Deploy Complete ===" -ForegroundColor Green
Write-Host "App folder : $deployDir" -ForegroundColor Cyan
Write-Host "Zip file   : $zipPath" -ForegroundColor Cyan