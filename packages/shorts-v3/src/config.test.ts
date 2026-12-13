import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Claim, ClaimApproval, ClaimLedger, FormatId } from "@content-workflow/domain-schemas";
import { contrastRatio } from "./color.js";
import {
  applyPronunciations,
  ConfigError,
  loadV3Configs,
  repoRootFromConfigModule,
  validateChannel,
  validateFormats,
  validateTheme,
  type ChannelConfig,
  type FormatBook,
  type ThemeConfig,
} from "./config.js";

const repoRoot = path.resolve(repoRootFromConfigModule());

describe("v3 config loading", () => {
  it("loads the checked-in channel, theme, format, pronunciation, and model files", async () => {
    const configs = await loadV3Configs(repoRoot);
    expect(configs.channel.topics).toEqual(expect.arrayContaining(["AI", "layoffs", "economy", "jobs", "paychecks"]));
    expect(configs.theme.id).toBe("evidence-office");
    expect(Object.keys(configs.formats.formats)).toEqual(["decoder", "job_check", "translator"]);
    expect(configs.pronunciations.overrides.length).toBeGreaterThan(0);
    expect(configs.models.models.claims).toBeTruthy();
  });

  it("rejects a theme pair below 4.5:1", async () => {
    const configs = await loadV3Configs(repoRoot);
    const bad: ThemeConfig = {
      ...configs.theme,
      palette: { ...configs.theme.palette, muted: "#8A8A8A" },
    };
    expect(validateTheme(bad).join(" ")).toMatch(/below 4\.5/);
  });

  it("rejects a format whose target sits outside its range", async () => {
    const configs = await loadV3Configs(repoRoot);
    const bad: FormatBook = {
      ...configs.formats,
      formats: {
        ...configs.formats.formats,
        decoder: { ...configs.formats.formats.decoder, targetDurationMs: 90000 },
      },
    };
    expect(validateFormats(bad).join(" ")).toMatch(/targetDurationMs/);
  });

  it("rejects a channel without the required topic mix", async () => {
    const configs = await loadV3Configs(repoRoot);
    const bad: ChannelConfig = { ...configs.channel, topics: ["AI"] };
    expect(validateChannel(bad).join(" ")).toMatch(/layoffs/);
  });

  it("reports configuration issues instead of silently accepting bad values", async () => {
    const configs = await loadV3Configs(repoRoot);
    const bad = { ...configs, channel: { ...configs.channel, audience: "" } };
    const issues = validateChannel(bad.channel);
    expect(issues).toContain("channel.audience is required");
    expect(new ConfigError(issues).issues).toEqual(issues);
  });
});

describe("theme contrast maths", () => {
  it("matches WCAG reference ratios", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBe(21);
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBe(1);
  });
});

describe("pronunciations", () => {
  it("applies longest surface first and respects word boundaries", () => {
    const out = applyPronunciations("The API and GenAI use a W-2, not XAPI.", {
      version: "1",
      overrides: [
        { surface: "API", replacement: "A P I" },
        { surface: "GenAI", replacement: "gen A I" },
        { surface: "W-2", replacement: "W two" },
      ],
    });
    expect(out).toBe("The A P I and gen A I use a W two, not XAPI.");
  });
});

export type TestClaim = Claim;
export type TestLedger = ClaimLedger;
export type TestApproval = ClaimApproval;
export type TestFormat = FormatId;
