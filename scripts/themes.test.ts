import { mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { availableThemes, resolveTheme } from "./themes.js";

const root = process.cwd();
describe("theme selection", () => {
  it("lists every theme in config/themes", () => {
    expect(availableThemes(root)).toEqual(["evidence-navy", "midnight-data", "paper-office", "sunny-pop", "teal-office"]);
  });
  it("accepts any listed theme and rejects an unknown one with the list", () => {
    expect(resolveTheme(root, "midnight-data")).toBe("midnight-data");
    expect(() => resolveTheme(root, "neon")).toThrow(/available: .*sunny-pop/);
  });
  it("uses the storyboard preference when no theme is requested, else paper-office", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "theme-"));
    writeFileSync(path.join(dir, "storyboard.json"), JSON.stringify({ themePreference: "teal-office" }));
    expect(resolveTheme(root, undefined, dir)).toBe("teal-office");
    expect(resolveTheme(root, "sunny-pop", dir)).toBe("sunny-pop");
    writeFileSync(path.join(dir, "storyboard.json"), JSON.stringify({ themePreference: "unknown" }));
    expect(resolveTheme(root, undefined, dir)).toBe("paper-office");
    expect(resolveTheme(root, undefined, path.join(dir, "missing"))).toBe("paper-office");
  });
});
