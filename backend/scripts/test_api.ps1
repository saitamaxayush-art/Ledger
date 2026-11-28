# End-to-end API test script for Ledger C++ backend (PowerShell)
$ErrorActionPreference = "Stop"
$Base = "http://localhost:8080/api"

function Assert($Cond, $Msg) { if (-not $Cond) { throw $Msg } }

function Call-Api($Method, $Path, $Token = $null, $Body = $null) {
    $headers = @{ "Accept" = "application/json" }
    if ($Token) { $headers["Authorization"] = "Bearer $Token" }
    $params = @{ Method = $Method; Uri = "$Base$Path"; Headers = $headers }
    if ($null -ne $Body) {
        $params["ContentType"] = "application/json"
        $params["Body"] = ($Body | ConvertTo-Json -Depth 6)
    }
    try {
        return Invoke-RestMethod @params
    } catch {
        if ($_.ErrorDetails -and $_.ErrorDetails.Message) {
            return ($_.ErrorDetails.Message | ConvertFrom-Json)
        }
        $stream = $_.Exception.Response.GetResponseStream()
        $reader = New-Object System.IO.StreamReader($stream)
        return ($reader.ReadToEnd() | ConvertFrom-Json)
    }
}

Write-Host "1. Health check..."
$h = Call-Api "GET" "/health"
Assert ($h.ok -eq $true) "Health check failed"

Write-Host "2. Login as member, mentor, faculty, admin..."
$memberLogin = Call-Api "POST" "/auth/login" $null @{ username = "member"; password = "demo" }
$mentorLogin = Call-Api "POST" "/auth/login" $null @{ username = "mentor"; password = "demo" }
$facultyLogin = Call-Api "POST" "/auth/login" $null @{ username = "faculty"; password = "demo" }
$adminLogin = Call-Api "POST" "/auth/login" $null @{ username = "admin"; password = "demo" }

$tMember = $memberLogin.data.token
$tMentor = $mentorLogin.data.token
$tFaculty = $facultyLogin.data.token
$tAdmin = $adminLogin.data.token

Write-Host "3. Fetch spaces, items, clubs, users..."
$spaces = (Call-Api "GET" "/spaces" $tMember).data
$items = (Call-Api "GET" "/items" $tMember).data
$clubs = (Call-Api "GET" "/clubs" $tMember).data
$users = (Call-Api "GET" "/users" $tMember).data
Write-Host "   Found $($spaces.Count) spaces, $($items.Count) items, $($clubs.Count) clubs, $($users.Count) users"

# Pick a future Monday-Saturday date
$targetDate = (Get-Date).AddDays(7)
if ($targetDate.DayOfWeek -eq "Sunday") { $targetDate = $targetDate.AddDays(1) }
$dateStr = $targetDate.ToString("yyyy-MM-dd")

Write-Host "4. Check availability on $dateStr 14:00-16:00..."
$avail = (Call-Api "GET" "/availability?date=$dateStr&start=14:00&end=16:00" $tMember).data
Write-Host "   Checked $($avail.Count) spaces"

Write-Host "5. Create event booking as member..."
$ev = Call-Api "POST" "/bookings/event" $tMember @{
    clubId = "club-coding"
    title = "C++ OOP Demo Event"
    purpose = "Demonstrating the Ledger C++ backend approval workflow."
    spaceId = "s-hall1"
    date = $dateStr
    startTime = "14:00"
    endTime = "16:00"
    items = @(@{ itemId = "i-mic"; quantity = 2 })
}
if (-not $ev.ok) { throw "Create event failed: $($ev.error.message)" }
$bookingId = $ev.data.booking.id
$letterId = $ev.data.letter.id
Write-Host "   Created booking $bookingId and letter $letterId"

Write-Host "6. Verify conflict detection on same slot..."
$clash = Call-Api "POST" "/bookings/event" $tMember @{
    clubId = "club-coding"
    title = "Clashing Event"
    purpose = "This should fail with SLOT_CLASH."
    spaceId = "s-hall1"
    date = $dateStr
    startTime = "14:30"
    endTime = "15:30"
    items = @()
}
if ($clash.ok -or $clash.error.code -ne "SLOT_CLASH") { throw "Expected SLOT_CLASH" }
Write-Host "   Confirmed SLOT_CLASH: $($clash.error.message)"

Write-Host "7. Sign letter as mentor..."
$fakePng = "data:image/png;base64," + ("A" * 220)
$signed = Call-Api "POST" "/letters/$letterId/sign" $tMentor @{
    signatureImage = $fakePng
    forwardToHod = $false
}
if (-not $signed.ok) { throw "Sign failed: $($signed.error.message)" }
Write-Host "   Letter signed, signatures count: $($signed.data.signatures.Count)"

Write-Host "8. Book extra lecture as faculty..."
$lec = Call-Api "POST" "/bookings/extra-lecture" $tFaculty @{
    className = "SY Class A"
    subject = "C++ Templates"
    spaceId = "s-a101"
    date = $dateStr
    startTime = "16:00"
    endTime = "17:00"
}
if (-not $lec.ok) { throw "Extra lecture failed: $($lec.error.message)" }
Write-Host "   Booked extra lecture $($lec.data.id)"

Write-Host "9. Cancel extra lecture..."
$cancelled = Call-Api "POST" "/bookings/$($lec.data.id)/cancel" $tFaculty @{}
if (-not $cancelled.ok -or $cancelled.data.status -ne "CANCELLED") { throw "Cancel failed" }
Write-Host "   Cancelled lecture $($lec.data.id)"

Write-Host "10. Check notifications & history..."
$notifs = (Call-Api "GET" "/notifications" $tMember).data
$hist = (Call-Api "GET" "/history" $tAdmin).data
Write-Host "   Member notifications: $($notifs.Count), Admin history entries: $($hist.Count)"

Write-Host "11. Cleanup: cancel test event booking..."
$cleanup = Call-Api "POST" "/bookings/$bookingId/cancel" $tMember @{}
if (-not $cleanup.ok -or $cleanup.data.status -ne "CANCELLED") { throw "Cleanup cancel failed" }

Write-Host "ALL TESTS PASSED!" -ForegroundColor Green
