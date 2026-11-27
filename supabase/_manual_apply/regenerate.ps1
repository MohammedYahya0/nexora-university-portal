$ErrorActionPreference = "Stop"

$supa = Split-Path $PSScriptRoot -Parent
$mig = Join-Path $supa "migrations"
$out = $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding($false)

# 1) concatenate migrations -> 01_migrations.sql
$sb = New-Object System.Text.StringBuilder
$files = Get-ChildItem $mig -Filter *.sql | Sort-Object Name
foreach ($f in $files) {
    [void]$sb.AppendLine("-- ============================================================")
    [void]$sb.AppendLine("-- FILE: " + $f.Name)
    [void]$sb.AppendLine("-- ============================================================")
    [void]$sb.AppendLine((Get-Content -LiteralPath $f.FullName -Raw -Encoding UTF8))
    [void]$sb.AppendLine("")
}
[System.IO.File]::WriteAllText((Join-Path $out "01_migrations.sql"), $sb.ToString(), $utf8)

# 2) copy seed -> 02_seed.sql
Copy-Item (Join-Path $supa "seed.sql") (Join-Path $out "02_seed.sql") -Force

Write-Output "01_migrations.sql and 02_seed.sql regenerated."
Get-ChildItem $out -Filter *.sql | Select-Object Name, @{n='KB';e={[math]::Round($_.Length/1KB,1)}}
