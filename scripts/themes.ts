/** Theme selection: every file in config/themes is a usable theme; an episode's storyboard may name its preferred one. */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

export const DEFAULT_THEME = "paper-office";

export function availableThemes(root: string): string[] {
  return readdirSync(path.join(root, "config", "themes")).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, "")).sort();
}

/** Explicit request wins; otherwise the storyboard's `themePreference` if that theme exists; otherwise paper-office. */
export function resolveTheme(root: string, requested: string | undefined, episodeDir?: string): string {
  const themes = availableThemes(root);
  if (requested !== undefined) {
    if (!themes.includes(requested)) throw new Error(`Unknown theme "${requested}" (available: ${themes.join(", ")})`);
    return requested;
  }
  if (episodeDir) {
    const file = path.join(episodeDir, "storyboard.json");
    if (existsSync(file)) {
      try {
        const preference = (JSON.parse(readFileSync(file, "utf8")) as { themePreference?: unknown }).themePreference;
        if (typeof preference === "string" && themes.includes(preference)) return preference;
      } catch { /* a malformed storyboard is reported by the loader with a better message */ }
    }
  }
  return DEFAULT_THEME;
}
