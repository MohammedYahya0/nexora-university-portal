$ErrorActionPreference = "Stop"

$supa = Split-Path $PSScriptRoot -Parent
$mig = Join-Path $supa "migrations"
$utf8 = New-Object System.Text.UTF8Encoding($false)

function PrevNonEmpty($list) {
    for ($k = $list.Count - 1; $k -ge 0; $k--) {
        if ($list[$k].Trim() -ne "") { return $list[$k] }
    }
    return ""
}

$files = Get-ChildItem $mig -Filter *.sql | Sort-Object Name
foreach ($f in $files) {
    $lines = Get-Content -LiteralPath $f.FullName -Encoding UTF8
    $out = New-Object System.Collections.Generic.List[string]
    $changed = 0

    for ($i = 0; $i -lt $lines.Count; $i++) {
        $line = $lines[$i]

        # create policy NAME on TABLE
        if ($line -match '^\s*create policy\s+(\w+)\s+on\s+([\w.]+)') {
            $name = $matches[1]; $tbl = $matches[2]
            $prev = PrevNonEmpty $out
            if ($prev -notmatch ("^drop policy if exists " + [regex]::Escape($name) + " on ")) {
                $out.Add("drop policy if exists $name on $tbl;")
                $changed++
            }
        }

        # create trigger NAME  (table on a following line)
        if ($line -match '^\s*create trigger\s+(\w+)\s*$') {
            $name = $matches[1]
            $tbl = $null
            $limit = [Math]::Min($i + 5, $lines.Count - 1)
            for ($j = $i + 1; $j -le $limit; $j++) {
                if ($lines[$j] -match '\bon\s+([\w.]+)\s*$') { $tbl = $matches[1]; break }
            }
            if ($tbl) {
                $prev = PrevNonEmpty $out
                if ($prev -notmatch ("^drop trigger if exists " + [regex]::Escape($name) + " on ")) {
                    $out.Add("drop trigger if exists $name on $tbl;")
                    $changed++
                }
            } else {
                Write-Output ("WARN: could not find table for trigger " + $name + " in " + $f.Name)
            }
        }

        $out.Add($line)
    }

    [System.IO.File]::WriteAllText($f.FullName, (($out -join "`n") + "`n"), $utf8)
    Write-Output ("{0}  ->  inserted {1} drop statement(s)" -f $f.Name, $changed)
}
