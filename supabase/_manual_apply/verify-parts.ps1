$ErrorActionPreference = "Stop"

$supa = Split-Path $PSScriptRoot -Parent
$mig = Join-Path $supa "migrations"
$partsDir = Join-Path $PSScriptRoot "parts"

# Reassemble each source file from its parts, then compare to the original.
$utf8 = New-Object System.Text.UTF8Encoding($false)

$files = @()
$files += Get-ChildItem $mig -Filter *.sql | Sort-Object Name
$seedPath = Join-Path $supa "seed.sql"
if (Test-Path $seedPath) { $files += Get-Item $seedPath }
$ok = $true
foreach ($f in $files) {
    $prefix = ($f.BaseName -replace '_.*','')
    $parts = Get-ChildItem $partsDir -Filter ("step_*_" + $prefix + "_p*.sql") | Sort-Object Name
    $sb = New-Object System.Text.StringBuilder
    foreach ($p in $parts) {
        $raw = [System.IO.File]::ReadAllText($p.FullName)
        # drop the 3 header lines we added
        $nl = $raw.IndexOf("`n")
        $rest = $raw.Substring($nl + 1)
        $nl2 = $rest.IndexOf("`n")
        $rest = $rest.Substring($nl2 + 1)
        $nl3 = $rest.IndexOf("`n")
        $rest = $rest.Substring($nl3 + 1)
        [void]$sb.Append($rest)
    }
    $reassembled = $sb.ToString()

    $orig = [System.IO.File]::ReadAllText($f.FullName)
    # normalize line endings to compare content only
    $a = ($reassembled -replace "`r`n", "`n").TrimEnd("`n", "`r", " ")
    $b = ($orig -replace "`r`n", "`n").TrimEnd("`n", "`r", " ")

    if ($a -eq $b) {
        Write-Output ("OK    " + $f.Name + "  (" + $parts.Count + " parts)")
    } else {
        $ok = $false
        Write-Output ("DIFF  " + $f.Name + "  (orig " + $b.Length + " chars, reassembled " + $a.Length + " chars)")
    }
}

Write-Output ""
if ($ok) { Write-Output "RESULT: ALL FILES MATCH" } else { Write-Output "RESULT: MISMATCH FOUND" }
