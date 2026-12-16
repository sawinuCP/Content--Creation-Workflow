import { readFile } from "node:fs/promises";
import path from "node:path";
import { contrastRatio, parseHexColor } from "./color.js";
import type { ThemeConfig } from "./config.js";

/**
 * Theme packs. The order is the deterministic rotation table; `packId` is the
 * file stem under config/themes, `id` is the visual identity baked into the
 * pack (the storyboard schema pins the default to "evidence-office").
 */
export const THEME_PACKS = [
  { packId: "paper-office", id: "evidence-office", file: "paper-office.json" },
  { packId: "evidence-navy", id: "evidence-navy", file: "evidence-navy.json" },
  { packId: "teal-office", id: "teal-office", file: "teal-office.json" },
  { packId: "midnight-data", id: "midnight-data", file: "midnight-data.json" },
  { packId: "sunny-pop", id: "sunny-pop", file: "sunny-pop.json" },
] as const;

export type ThemePackId = (typeof THEME_PACKS)[number]["packId"];
export type ThemePack = (typeof THEME_PACKS)[number];

/** Never show the same pack twice in a row. */
export const THEME_HISTORY_WINDOW = 1;

export const THEME_CANVAS = { width: 1080, height: 1920 } as const;

export class ThemeError extends Error {
  constructor(
    readonly code: "THEME_UNKNOWN" | "THEME_PACK_INVALID" | "THEME_HISTORY_EXHAUSTED" | "THEME_ALIAS_INVALID",
    message: string,
  ) {
    super(message);
    this.name = "ThemeError";
  }
}

export function themePackIds(): ThemePackId[] {
  return THEME_PACKS.map((pack) => pack.packId);
}

/** Fail closed for anything that is not a registered pack. */
export function themePack(id: string): ThemePack {
  const pack = THEME_PACKS.find((candidate) => candidate.packId === id);
  if (!pack) {
    throw new ThemeError("THEME_UNKNOWN", `Unknown theme pack "${id}". Known: ${themePackIds().join(", ")}.`);
  }
  return pack;
}

/** The pack's visual identity, which is what a storyboard records in themeId. */
export function themeIdForPack(id: string): string {
  return themePack(id).id;
}

/**
 * Pick the next pack deterministically: rotate through the table, skipping any
 * pack used inside the recent-history window. Unknown history ids fail closed.
 */
export function selectTheme(history: readonly string[]): ThemePackId {
  for (const id of history) themePack(id);
  const order = themePackIds();
  const last = history.at(-1);
  const start = last === undefined ? -1 : order.indexOf(last as ThemePackId);
  const recent = history.slice(-THEME_HISTORY_WINDOW);
  for (let step = 1; step <= order.length; step += 1) {
    const candidate = order[(start + step + order.length) % order.length];
    if (!recent.includes(candidate)) return candidate;
  }
  throw new ThemeError(
    "THEME_HISTORY_EXHAUSTED",
    `No theme pack avoids the recent window (${recent.join(", ")}).`,
  );
}

const REQUIRED_PALETTE = ["paper", "ink", "accent", "muted", "highlight", "positive", "card", "line", "white"] as const;

/** WCAG and safe-zone checks for one pack. Returns [] when the pack is valid. */
export function validateThemePack(theme: ThemeConfig, expected: ThemePack): string[] {
  const issues: string[] = [];
  if (!theme || typeof theme !== "object") {
    return [`theme pack "${expected.packId}" is not an object`];
  }
  if (theme.id !== expected.id) {
    issues.push(`theme pack "${expected.packId}" id is "${theme.id}", expected "${expected.id}"`);
  }
  for (const key of REQUIRED_PALETTE) {
    const value = theme.palette?.[key];
    if (!value) {
      issues.push(`theme pack "${expected.packId}" is missing palette.${key}`);
      continue;
    }
    try {
      parseHexColor(value);
    } catch {
      issues.push(`theme pack "${expected.packId}" palette.${key} must be #rrggbb`);
    }
  }
  if (!theme.contrastPairs?.length) {
    issues.push(`theme pack "${expected.packId}" is missing contrastPairs`);
  }
  for (const pair of theme.contrastPairs ?? []) {
    if (pair.min < 4.5) {
      issues.push(`theme pack "${expected.packId}" pair ${pair.id} min is below 4.5`);
    }
    const fg = theme.palette?.[pair.fg];
    const bg = theme.palette?.[pair.bg];
    if (!fg || !bg) {
      issues.push(`theme pack "${expected.packId}" pair ${pair.id} references an unknown palette key`);
      continue;
    }
    try {
      const ratio = contrastRatio(fg, bg);
      if (ratio < pair.min - 1e-9) {
        issues.push(`theme pack "${expected.packId}" pair ${pair.id} is ${ratio}:1, below ${pair.min}:1`);
      }
    } catch {
      issues.push(`theme pack "${expected.packId}" pair ${pair.id} has an invalid colour`);
    }
  }
  const zones = theme.safeZones;
  if (!zones) {
    issues.push(`theme pack "${expected.packId}" is missing safeZones`);
  } else {
    for (const key of ["topPx", "bottomPx", "leftPx", "rightPx"] as const) {
      if (!Number.isFinite(zones[key]) || zones[key] < 0) {
        issues.push(`theme pack "${expected.packId}" safeZones.${key} must be non-negative`);
      }
    }
    if (zones.leftPx + zones.rightPx >= THEME_CANVAS.width) {
      issues.push(`theme pack "${expected.packId}" safe zones leave no horizontal room`);
    }
    if (zones.topPx + zones.bottomPx >= THEME_CANVAS.height) {
      issues.push(`theme pack "${expected.packId}" safe zones leave no vertical room`);
    }
  }
  for (const [name, list] of Object.entries(theme.components ?? {})) {
    if (!Array.isArray(list) || list.length === 0) {
      issues.push(`theme pack "${expected.packId}" components.${name} must not be empty`);
    }
  }
  return issues;
}

export async function loadThemePack(repoRoot: string, id: string): Promise<ThemeConfig> {
  const pack = themePack(id);
  const file = path.join(repoRoot, "config", "themes", pack.file);
  let theme: ThemeConfig;
  try {
    theme = JSON.parse(await readFile(file, "utf8")) as ThemeConfig;
  } catch (error) {
    throw new ThemeError(
      "THEME_PACK_INVALID",
      `Could not read theme pack "${id}": ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  const issues = validateThemePack(theme, pack);
  if (issues.length > 0) {
    throw new ThemeError("THEME_PACK_INVALID", issues.join("; "));
  }
  return theme;
}

/** `config/theme.json` is an alias (`{ "themePack": "<id>" }`). Anything else fails closed. */
export function validateThemeAlias(value: unknown): ThemePackId {
  if (!value || typeof value !== "object" || typeof (value as { themePack?: unknown }).themePack !== "string") {
    throw new ThemeError("THEME_ALIAS_INVALID", 'config/theme.json must be { "themePack": "<id>" }.');
  }
  return themePack((value as { themePack: string }).themePack).packId;
}

export async function resolveThemeAlias(
  repoRoot: string,
): Promise<{ packId: ThemePackId; theme: ThemeConfig }> {
  const raw = JSON.parse(await readFile(path.join(repoRoot, "config", "theme.json"), "utf8")) as unknown;
  const packId = validateThemeAlias(raw);
  return { packId, theme: await loadThemePack(repoRoot, packId) };
}
