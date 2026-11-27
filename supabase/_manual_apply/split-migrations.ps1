$ErrorActionPreference = "Stop"

# $PSScriptRoot = .../supabase/_manual_apply  -> supabase is its parent
$supa = Split-Path $PSScriptRoot -Parent
$mig = Join-Path $supa "migrations"
$partsDir = Join-Path $PSScriptRoot "parts"

if (Test-Path $partsDir) { Remove-Item $partsDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $partsDir | Out-Null

$utf8 = New-Object System.Text.UTF8Encoding($false)
$threshold = 3500
$manifest = New-Object System.Collections.Generic.List[string]
$step = 0

$files = @()
$files += Get-ChildItem $mig -Filter *.sql | Sort-Object Name
$seedPath = Join-Path $supa "seed.sql"
if (Test-Path $seedPath) { $files += Get-Item $seedPath }
foreach ($f in $files) {
    $lines = Get-Content -LiteralPath $f.FullName -Encoding UTF8
    $inDollar = $false
    $current = New-Object System.Collections.Generic.List[string]
    $size = 0
    $chunkIndex = 0

    foreach ($line in $lines) {
        $current.Add($line)
        $size += $line.Length + 1

        $m = ([regex]::Matches($line, '\$\$')).Count
        if ($m % 2 -eq 1) { $inDollar = -not $inDollar }

        $isBoundary = (-not $inDollar) -and ($line.TrimEnd().EndsWith(';'))
        if ($isBoundary -and $size -ge $threshold) {
            $step++
            $chunkIndex++
            $name = ("step_{0:d2}_{1}_p{2}.sql" -f $step, ($f.BaseName -replace '_.*',''), $chunkIndex)
            $header = "-- ============================================================`n-- PART $step -- FROM: $($f.Name) (chunk $chunkIndex)`n-- ============================================================`n"
            $content = $header + ($current -join "`n") + "`n"
            [System.IO.File]::WriteAllText((Join-Path $partsDir $name), $content, $utf8)
            $manifest.Add(("{0}  |  {1}  |  {2} KB" -f $name, $f.Name, [math]::Round($content.Length/1KB,1)))
            $current = New-Object System.Collections.Generic.List[string]
            $size = 0
        }
    }

    if ($current.Count -gt 0) {
        $step++
        $chunkIndex++
        $name = ("step_{0:d2}_{1}_p{2}.sql" -f $step, ($f.BaseName -replace '_.*',''), $chunkIndex)
        $header = "-- ============================================================`n-- PART $step -- FROM: $($f.Name) (chunk $chunkIndex)`n-- ============================================================`n"
        $content = $header + ($current -join "`n") + "`n"
        [System.IO.File]::WriteAllText((Join-Path $partsDir $name), $content, $utf8)
        $manifest.Add(("{0}  |  {1}  |  {2} KB" -f $name, $f.Name, [math]::Round($content.Length/1KB,1)))
    }
}

Write-Output "TOTAL PARTS: $step"
Write-Output ""
$manifest | ForEach-Object { $_ }
