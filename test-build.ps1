# Comprehensive Build Test Script for Copra Logbook
param([string]$BaseUrl = "http://localhost:5001")

$ErrorActionPreference = "Continue"
$passed = 0
$failed = 0

function Test-Api {
    param([string]$Name, [string]$Method, [string]$Url, [object]$Body = $null, [hashtable]$Headers = @{})
    try {
        $params = @{ Uri = $Url; Method = $Method; ContentType = "application/json"; Headers = $Headers }
        if ($Body) { $params.Body = ($Body | ConvertTo-Json -Depth 10) }
        $response = Invoke-RestMethod @params
        $script:passed++
        Write-Host "[PASS] $Name" -ForegroundColor Green
        return $response
    }
    catch {
        $script:failed++
        Write-Host "[FAIL] $Name - $($_.Exception.Message)" -ForegroundColor Red
        return $null
    }
}

Write-Host "`n=== COPRA LOGBOOK BUILD TEST ===" -ForegroundColor Cyan
Write-Host "Testing: $BaseUrl`n" -ForegroundColor Cyan

# AUTH
Write-Host ">> AUTHENTICATION" -ForegroundColor Yellow
$login = Test-Api -Name "Admin Login" -Method POST -Url "$BaseUrl/api/auth/login" -Body @{username="admin"; password="Admin@123"}
$token = $login.accessToken
$headers = @{Authorization = "Bearer $token"}

$cashierLogin = Test-Api -Name "Cashier Login" -Method POST -Url "$BaseUrl/api/auth/login" -Body @{username="cashier"; password="Cashier@123"}
$cashierHeaders = @{Authorization = "Bearer $($cashierLogin.accessToken)"}

# Invalid login test
try {
    Invoke-RestMethod -Uri "$BaseUrl/api/auth/login" -Method POST -Body '{"username":"wrong","password":"wrong"}' -ContentType "application/json" -ErrorAction Stop
    $failed++; Write-Host "[FAIL] Invalid Login - Should have failed" -ForegroundColor Red
} catch {
    $passed++; Write-Host "[PASS] Invalid Login rejected" -ForegroundColor Green
}

# SELLERS
Write-Host "`n>> SELLERS" -ForegroundColor Yellow
$sellers = Test-Api -Name "Get Sellers" -Method GET -Url "$BaseUrl/api/sellers" -Headers $headers
Write-Host "       Found $($sellers.totalCount) sellers" -ForegroundColor DarkGray

$newSeller = Test-Api -Name "Create Seller" -Method POST -Url "$BaseUrl/api/sellers" -Headers $headers -Body @{fullName="Test Seller";address="Test";contactNumber="09123456789"}
$sellerId = $newSeller.id

Test-Api -Name "Get Seller" -Method GET -Url "$BaseUrl/api/sellers/$sellerId" -Headers $headers | Out-Null
Test-Api -Name "Update Seller" -Method PUT -Url "$BaseUrl/api/sellers/$sellerId" -Headers $headers -Body @{fullName="Updated Seller";address="Updated";contactNumber="09999999999"} | Out-Null

# PRICE HISTORY
Write-Host "`n>> PRICE HISTORY" -ForegroundColor Yellow
$price = Test-Api -Name "Get Current Price" -Method GET -Url "$BaseUrl/api/pricehistory/current" -Headers $headers
Write-Host "       Current: P$($price.pricePerKg)/kg" -ForegroundColor DarkGray

Test-Api -Name "Get Price History" -Method GET -Url "$BaseUrl/api/pricehistory" -Headers $headers | Out-Null
Test-Api -Name "Set Price (Admin)" -Method POST -Url "$BaseUrl/api/pricehistory" -Headers $headers -Body @{pricePerKg=26.50;effectiveDate=(Get-Date).ToString("yyyy-MM-dd");notes="Test"} | Out-Null

# TRANSACTIONS
Write-Host "`n>> TRANSACTIONS" -ForegroundColor Yellow
$txns = Test-Api -Name "Get Transactions" -Method GET -Url "$BaseUrl/api/transactions" -Headers $headers
Write-Host "       Found $($txns.totalCount) transactions" -ForegroundColor DarkGray

$newTxn = Test-Api -Name "Create Transaction" -Method POST -Url "$BaseUrl/api/transactions" -Headers $headers -Body @{sellerId=$sellerId;date=(Get-Date).ToString("yyyy-MM-dd");weightKg=100.5}
Write-Host "       Created: $($newTxn.weightKg)kg = P$($newTxn.totalAmount)" -ForegroundColor DarkGray
$transactionId = $newTxn.id

# CREDITS
Write-Host "`n>> CREDITS" -ForegroundColor Yellow
$credits = Test-Api -Name "Get Credits" -Method GET -Url "$BaseUrl/api/credits" -Headers $headers
Write-Host "       Found $($credits.totalCount) credits" -ForegroundColor DarkGray

$newCredit = Test-Api -Name "Create Credit" -Method POST -Url "$BaseUrl/api/credits" -Headers $headers -Body @{transactionId=$transactionId;amountBorrowed=1000;remarks="Test"}
$creditId = $newCredit.id
Write-Host "       Created: P$($newCredit.amountBorrowed) + 10% = P$($newCredit.totalWithInterest)" -ForegroundColor DarkGray

# PAYMENTS
Write-Host "`n>> PAYMENTS" -ForegroundColor Yellow
Test-Api -Name "Get Payments" -Method GET -Url "$BaseUrl/api/payments/by-credit/$creditId" -Headers $headers | Out-Null
$payment = Test-Api -Name "Create Payment" -Method POST -Url "$BaseUrl/api/payments" -Headers $headers -Body @{creditId=$creditId;amountPaid=500;paymentDate=(Get-Date).ToString("yyyy-MM-dd")}
Write-Host "       Paid: P$($payment.amountPaid)" -ForegroundColor DarkGray

# INVENTORY
Write-Host "`n>> INVENTORY" -ForegroundColor Yellow
$today = (Get-Date).ToString("yyyy-MM-dd")
$invUrl = "$BaseUrl/api/inventory/summary?period=daily" + [char]38 + "date=$today"
Test-Api -Name "Daily Inventory" -Method GET -Url $invUrl -Headers $headers | Out-Null

$invMonthUrl = "$BaseUrl/api/inventory/summary?period=monthly" + [char]38 + "date=$today"
Test-Api -Name "Monthly Inventory" -Method GET -Url $invMonthUrl -Headers $headers | Out-Null

# USERS (Admin only)
Write-Host "`n>> USERS" -ForegroundColor Yellow
$users = Test-Api -Name "Get Users (Admin)" -Method GET -Url "$BaseUrl/api/users" -Headers $headers
Write-Host "       Found $($users.totalCount) users" -ForegroundColor DarkGray

# Cashier should be forbidden
try {
    Invoke-RestMethod -Uri "$BaseUrl/api/users" -Method GET -Headers $cashierHeaders -ErrorAction Stop
    $failed++; Write-Host "[FAIL] Cashier access should be blocked" -ForegroundColor Red
} catch {
    $code = $_.Exception.Response.StatusCode.value__
    if ($code -eq 403) { $passed++; Write-Host "[PASS] Cashier blocked (403)" -ForegroundColor Green }
    else { $failed++; Write-Host "[FAIL] Expected 403, got $code" -ForegroundColor Red }
}

# REPORTS
Write-Host "`n>> REPORTS" -ForegroundColor Yellow
$from = (Get-Date).AddDays(-30).ToString("yyyy-MM-dd")
$to = (Get-Date).ToString("yyyy-MM-dd")
$amp = [char]38

try {
    $pdfUrl = "$BaseUrl/api/reports/transactions?format=pdf" + $amp + "from=$from" + $amp + "to=$to"
    $pdf = Invoke-WebRequest -Uri $pdfUrl -Headers $headers -UseBasicParsing
    $passed++; Write-Host "[PASS] Transactions PDF ($([math]::Round($pdf.Content.Length/1KB,1)) KB)" -ForegroundColor Green
} catch { $failed++; Write-Host "[FAIL] Transactions PDF" -ForegroundColor Red }

try {
    $xlsxUrl = "$BaseUrl/api/reports/transactions?format=xlsx" + $amp + "from=$from" + $amp + "to=$to"
    $xlsx = Invoke-WebRequest -Uri $xlsxUrl -Headers $headers -UseBasicParsing
    $passed++; Write-Host "[PASS] Transactions Excel ($([math]::Round($xlsx.Content.Length/1KB,1)) KB)" -ForegroundColor Green
} catch { $failed++; Write-Host "[FAIL] Transactions Excel" -ForegroundColor Red }

try {
    $creditsUrl = "$BaseUrl/api/reports/credits?format=pdf" + $amp + "from=$from" + $amp + "to=$to"
    Invoke-WebRequest -Uri $creditsUrl -Headers $headers -UseBasicParsing | Out-Null
    $passed++; Write-Host "[PASS] Credits PDF" -ForegroundColor Green
} catch { $failed++; Write-Host "[FAIL] Credits PDF" -ForegroundColor Red }

try {
    $invReportUrl = "$BaseUrl/api/reports/inventory?format=pdf" + $amp + "from=$from" + $amp + "to=$to"
    Invoke-WebRequest -Uri $invReportUrl -Headers $headers -UseBasicParsing | Out-Null
    $passed++; Write-Host "[PASS] Inventory PDF" -ForegroundColor Green
} catch { $failed++; Write-Host "[FAIL] Inventory PDF" -ForegroundColor Red }

# FRONTEND
Write-Host "`n>> FRONTEND" -ForegroundColor Yellow
try {
    $html = Invoke-WebRequest -Uri "$BaseUrl/" -UseBasicParsing
    if ($html.Content -match "<!DOCTYPE html>") {
        $passed++; Write-Host "[PASS] Root serves index.html" -ForegroundColor Green
    } else { $failed++; Write-Host "[FAIL] Root content invalid" -ForegroundColor Red }
} catch { $failed++; Write-Host "[FAIL] Root request failed" -ForegroundColor Red }

try {
    $spa = Invoke-WebRequest -Uri "$BaseUrl/dashboard" -UseBasicParsing
    if ($spa.Content -match "<!DOCTYPE html>") {
        $passed++; Write-Host "[PASS] SPA fallback works" -ForegroundColor Green
    }
} catch { $failed++; Write-Host "[FAIL] SPA fallback" -ForegroundColor Red }

try {
    $idx = (Invoke-WebRequest -Uri "$BaseUrl/" -UseBasicParsing).Content
    if ($idx -match '/assets/index-[^"]+\.js') {
        $js = Invoke-WebRequest -Uri "$BaseUrl$($Matches[0])" -UseBasicParsing
        $passed++; Write-Host "[PASS] JS bundle ($([math]::Round($js.Content.Length/1KB,1)) KB)" -ForegroundColor Green
    }
} catch { $failed++; Write-Host "[FAIL] JS bundle" -ForegroundColor Red }

# CLEANUP
Write-Host "`n>> CLEANUP" -ForegroundColor Yellow
Test-Api -Name "Delete Test Seller" -Method DELETE -Url "$BaseUrl/api/sellers/$sellerId" -Headers $headers | Out-Null

# SUMMARY
Write-Host "`n=== RESULTS ===" -ForegroundColor Cyan
Write-Host "Passed: $passed" -ForegroundColor Green
$failColor = "Green"
if ($failed -gt 0) { $failColor = "Red" }
Write-Host "Failed: $failed" -ForegroundColor $failColor
Write-Host "Total:  $($passed + $failed)" -ForegroundColor Cyan

if ($failed -eq 0) {
    Write-Host "`nBUILD VERIFIED SUCCESSFULLY!" -ForegroundColor Green
    exit 0
} else {
    Write-Host "`nSOME TESTS FAILED" -ForegroundColor Red
    exit 1
}
