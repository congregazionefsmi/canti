param(
    [string]$PdfPath = ".\Filipino Music Sheet.pdf"
)

try {
    if (-not (Test-Path -LiteralPath $PdfPath)) {
        Write-Error "PDF not found: $PdfPath"
        exit 1
    }

    $mutool = Get-Command mutool -ErrorAction SilentlyContinue
    if (-not $mutool) {
        Write-Host "mutool not found. Installing via winget..."
        winget install -e --id ArtifexSoftware.mutool --accept-source-agreements --accept-package-agreements
        $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
        $mutool = Get-Command mutool -ErrorAction SilentlyContinue
    }

    if (-not $mutool) {
        Write-Error "mutool still not in PATH. Restart PowerShell or run the .bat again."
        exit 1
    }

    $resolvedPdf = (Resolve-Path -LiteralPath $PdfPath).Path
    $txtPath = "$resolvedPdf.pages.txt"
    $csvPath = "$resolvedPdf.index.csv"

    Write-Host "Extracting text from $resolvedPdf ..."
    & $mutool.Source draw -F txt -o $txtPath $resolvedPdf

    $pages = (Get-Content -LiteralPath $txtPath -Raw) -split "`f"
    $rows = for ($i = 0; $i -lt $pages.Count; $i++) {
        $lines = ($pages[$i] -split "`r?`n" | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne "" } | Select-Object -First 4)
        [PSCustomObject]@{
            PDF_Page       = $i + 1
            Header_Preview = if ($lines) { $lines -join " | " } else { "[Image/Scan only]" }
        }
    }

    $rows | Export-Csv -LiteralPath $csvPath -NoTypeInformation -Encoding UTF8
    Write-Host "Done. Indexed $($rows.Count) pages -> $csvPath"
}
catch {
    Write-Error $_.Exception.Message
    exit 1
}