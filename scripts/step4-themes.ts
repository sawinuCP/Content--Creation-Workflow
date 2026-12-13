/**
 * Step 4: validate every theme pack (WCAG + safe zones), resolve the
 * config/theme.json alias, and exercise the deterministic selector.
 */

import path from "node:path";
import {
  THEME_PACKS,
  contrastRatio,
  loadThemePack,
  resolveThemeAlias,
  selectTheme,
  validateThemePack,
} from "@content-workflow/shorts-v3";

const ROOT = process.cwd();

async function main(): Promise<void> {
  const lines: string[] = [
    "Step 4 theme packs — WCAG, safe zones, alias and selector",
    "",
    `packs=${THEME_PACKS.map((pack) => pack.packId).join(", ")}`,
  ];
  let failed = false;

  for (const pack of THEME_PACKS) {
    const theme = await loadThemePack(ROOT, pack.packId);
    const issues = validateThemePack(theme, pack);
    lines.push("");
    lines.push(`## ${pack.packId} (id=${theme.id}, file=config/themes/${pack.file})`);
    lines.push(`palette=${JSON.stringify(theme.palette)}`);
    const zones = theme.safeZones;
    const width = 1080 - zones.leftPx - zones.rightPx;
    const height = 1920 - zones.topPx - zones.bottomPx;
    lines.push(
      `safeZones top=${zones.topPx} bottom=${zones.bottomPx} left=${zones.leftPx} right=${zones.rightPx} ` +
        `content=${width}x${height}`,
    );
    for (const pair of theme.contrastPairs) {
      const ratio = contrastRatio(theme.palette[pair.fg], theme.palette[pair.bg]);
      lines.push(
        `contrast ${pair.id}: ${pair.fg}/${pair.bg} ${ratio.toFixed(2)}:1 min ${pair.min} ` +
          `${ratio >= pair.min ? "PASS" : "FAIL"}`,
      );
      if (ratio < pair.min) failed = true;
    }
    lines.push(`validation=${issues.length === 0 ? "PASS" : `FAIL: ${issues.join("; ")}`}`);
    if (issues.length > 0) failed = true;
  }

  const resolved = await resolveThemeAlias(ROOT);
  lines.push("");
  lines.push(`alias config/theme.json -> ${resolved.packId} (theme id ${resolved.theme.id})`);

  const history: string[] = [];
  lines.push("");
  lines.push("selector (deterministic, no immediate repeat):");
  for (let i = 0; i < 6; i += 1) {
    const next = selectTheme(history);
    history.push(next);
    lines.push(`  episode ${i + 1}: ${next}`);
  }
  for (let i = 1; i < history.length; i += 1) {
    if (history[i] === history[i - 1]) failed = true;
  }
  try {
    selectTheme([...history, "unknown-pack"]);
    lines.push("unknown-id check: FAIL (did not throw)");
    failed = true;
  } catch {
    lines.push("unknown-id check: PASS (fail closed)");
  }

  lines.push("");
  lines.push(`PASS=${!failed}`);
  const report = lines.join("\n") + "\n";
  console.log(report);
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
