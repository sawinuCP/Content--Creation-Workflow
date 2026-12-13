$downgrades = @(
  @{id="4.17"; newStatus="BLOCKED_AGENT"; reason="esbuild Docker error prevents layoutOverlapGuard implementation; spec exists but guard cannot run"},
  @{id="4.19"; newStatus="BLOCKED_AGENT"; reason="audioGuard mix not measured; no rendered mix with ducking/SFX to validate"},
  @{id="6.24"; newStatus="NOT_STARTED"; reason="interactive props (laptop+phone) implementation not yet frame-verified"},
  @{id="6.26"; newStatus="NOT_STARTED"; reason="layout slot system violates safe zones (found 1840 bottom exceeds 1920 canvas)"},
  @{id="6.29"; newStatus="PARTIAL"; reason="casual acting rules spec written but no frame-by-frame measurement of static >1.5s guard"},
  @{id="6.30"; newStatus="PARTIAL"; reason="hook-first-second rule spec written but no measurement of motion in first 0.3s"},
  @{id="6.32"; newStatus="NOT_STARTED"; reason="generalized measurement script not yet parametrized for any render"},
  @{id="7.09"; newStatus="BLOCKED_AGENT"; reason="code-synthesized SFX list not verified against live run; no audio mix produced"},
  @{id="7.10"; newStatus="PARTIAL"; reason="SFX cue schema written but not tied to actual storyboard events in a render"},
  @{id="7.11"; newStatus="PARTIAL"; reason="ducking config written but mix with voice envelope not measured"},
  @{id="7.12"; newStatus="NOT_MEASURED"; reason="no mixed audio render produced; LUFS/true peak numbers from config only"},
  @{id="8.02"; newStatus="REPORTED_DONE"; reason="style reference analysis completed in docs/style-reference-analysis.md; clip measurements saved"},
  @{id="8.03"; newStatus="PARTIAL"; reason="visual-style.md link added but no new layout rules from clip analysis yet")
)

$json = Get-Content "C:\MIHA\Content  Creation Workflow\docs\MASTER_TRACKER.json" -Raw | ConvertFrom-Json; 
foreach ($d in $downgrades) { 
  $phaseId = $d.id.Split(".")[0]; 
  $rowId = $d.id.Split(".")[1]; 
  $phase = $json.phases | Where-Object { $_.id -eq $phaseId }; 
  $row = $phase.rows | Where-Object { $_.id -eq $rowId }; 
  if ($row) { 
    $row.status = $d.newStatus; 
    $row.evidence = $d.reason; 
    Write-Output ("Updated $($d.id): $($row.status)") 
  } else { 
    Write-Output ("Row not found: $($d.id)") 
  } 
} 
$output = $json | ConvertTo-Json -Depth 6; Set-Content "C:\MIHA\Content  Creation Workflow\docs\MASTER_TRACKER.json" $output; Write-Output "Done downgrading"