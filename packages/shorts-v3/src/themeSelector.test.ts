import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { repoRootFromConfigModule, loadV3Configs } from "./config.js";
import {
  THEME_PACKS,
  ThemeError,
  loadThemePack,
  resolveThemeAlias,
  selectTheme,
  themeIdForPack,
  themePackIds,
  validateThemeAlias,
  validateThemePack,
} from "./themeSelector.js";

const repoRoot = path.resolve(repoRootFromConfigModule());

describe("theme selector", () => {
  it("rotates through the deterministic table from an empty history", () => {
    expect(selectTheme([])).toBe("paper-office");
    expect(selectTheme(["paper-office"])).toBe("evidence-navy");
    expect(selectTheme(["paper-office", "evidence-navy"])).toBe("teal-office");
    expect(selectTheme(["paper-office", "evidence-navy", "teal-office"])).toBe("midnight-data");
    expect(selectTheme(["paper-office", "evidence-navy", "teal-office", "midnight-data"])).toBe("sunny-pop");
    expect(selectTheme(["paper-office", "evidence-navy", "teal-office", "midnight-data", "sunny-pop"])).toBe("paper-office");
  });

  it("never repeats the immediately previous pack", () => {
    const history: string[] = [];
    for (let i = 0; i < 9; i += 1) {
      const next = selectTheme(history);
      if (history.length > 0) expect(next).not.toBe(history.at(-1));
      history.push(next);
    }
  });

  it("fails closed for an unknown pack id in history or a lookup", async () => {
    expect(() => selectTheme(["paper-office", "mystery-pack"])).toThrow(ThemeError);
    await expect(loadThemePack(repoRoot, "mystery-pack")).rejects.toMatchObject({ code: "THEME_UNKNOWN" });
  });

  it("fails closed when theme.json is not a valid alias", () => {
    expect(() => validateThemeAlias({ id: "evidence-office" })).toThrow(/themePack/);
    expect(() => validateThemeAlias({ themePack: "mystery-pack" })).toThrow(ThemeError);
  });

  it("resolves the theme.json alias to paper-office / evidence-office", async () => {
    const resolved = await resolveThemeAlias(repoRoot);
    expect(resolved.packId).toBe("paper-office");
    expect(resolved.theme.id).toBe("evidence-office");
    const configs = await loadV3Configs(repoRoot);
    expect(configs.theme.id).toBe("evidence-office");
  });

  it("loads and validates every registered pack", async () => {
    for (const pack of THEME_PACKS) {
      const theme = await loadThemePack(repoRoot, pack.packId);
      expect(theme.id).toBe(pack.id);
      expect(validateThemePack(theme, pack)).toEqual([]);
      expect(themeIdForPack(pack.packId)).toBe(pack.id);
    }
    expect(themePackIds()).toEqual(["paper-office", "evidence-navy", "teal-office", "midnight-data", "sunny-pop"]);
  });

  it("rejects a pack whose contrast pair is below WCAG AA", async () => {
    const theme = await loadThemePack(repoRoot, "paper-office");
    const bad = { ...theme, palette: { ...theme.palette, muted: "#8A8A8A" } };
    expect(validateThemePack(bad, THEME_PACKS[0]).join(" ")).toMatch(/below 4\.5/);
  });

  it("rejects a pack whose safe zones leave no room", async () => {
    const theme = await loadThemePack(repoRoot, "evidence-navy");
    const bad = {
      ...theme,
      safeZones: { ...theme.safeZones, leftPx: 600, rightPx: 600 },
    };
    expect(validateThemePack(bad, THEME_PACKS[1]).join(" ")).toMatch(/no horizontal room/);
  });

  it("teal-office uses the measured k-means palette", async () => {
    const evidence = JSON.parse(
      await readFile(path.join(repoRoot, "docs", "AUDIT_EVIDENCE", "v13", "palette-clips.json"), "utf8"),
    ) as { tealOffice: { palette: Record<string, string> } };
    const theme = await loadThemePack(repoRoot, "teal-office");
    expect(theme.palette).toEqual(evidence.tealOffice.palette);
  });
});
