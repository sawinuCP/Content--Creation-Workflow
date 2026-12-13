param([Parameter(Mandatory)][string]$Name,[Parameter(Mandatory)][string]$Cmd)
$dir = "docs/AUDIT_EVIDENCE/v11"; New-Item -Force -ItemType Directory $dir | Out-Null
$out = "$dir/$Name.txt"
"# cmd: $Cmd`n# date: $(Get-Date -Format o)`n# cwd: $((Get-Location).Path)" | Set-Content $out
$sw = [Diagnostics.Stopwatch]::StartNew()
& cmd /c "$Cmd 2>&1" | ForEach-Object { $_; Add-Content $out $_ }
$code = $LASTEXITCODE
Add-Content $out "# exit: $code`n# seconds: $([math]::Round($sw.Elapsed.TotalSeconds,1))"
exit $code