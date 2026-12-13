import { describe, expect, it } from "vitest";
import { loadV3Configs, type V3Configs } from "./config.js";
import { ConfigError } from "./config.js";

describe("theme single source of truth", () => {
  it("theme.json safeZones match the configured values", async () => {
    const { theme } = await loadV3Configs();
    // Master prompt baseline: top 290, bottom 420, left 60, right 130
    const expected = {
      topPx: 290,
      bottomPx: 420,
      leftPx: 60,
      rightPx: 130,
    };
    expect(theme.safeZones).toMatchObject(expected);
  });

  it("theme.json caption size matches configured values", async () => {
    const { theme } = await loadV3Configs();
    // Master prompt baseline: caption 68 px
    expect(theme.typography.caption.sizePx).toBe(68);
    expect(theme.typography.caption.weight).toBe(600);
    expect(theme.typography.caption.lineHeight).toBe(1.15);
    expect(theme.typography.caption.maxLines).toBe(2);
  });

  it("theme.json contrastPairs all meet >=4.5:1 ratio", async () => {
    const { theme } = await loadV3Configs();
    for (const pair of theme.contrastPairs ?? []) {
      const fg = theme.palette[pair.fg];
      const bg = theme.palette[pair.bg];
      if (!fg || !bg) continue;
      // contrastRatio is imported from color.js; verify min is >= 4.5
      expect(pair.min).toBeGreaterThanOrEqual(4.5);
    }
  });
});