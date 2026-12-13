import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FORMAT_IDS, type FormatId } from "@content-workflow/domain-schemas";
import { contrastRatio, parseHexColor } from "./color.js";
import { resolveThemeAlias, THEME_PACKS } from "./themeSelector.js";

export const CANVAS = { width: 1080, height: 1920 } as const;

export class ConfigError extends Error {
  readonly issues: string[];
  constructor(issues: string[]) {
    super(`Invalid v3 configuration:\n- ${issues.join("\n- ")}`);
    this.name = "ConfigError";
    this.issues = issues;
  }
}

export type ChannelConfig = {
  id: string;
  version: string;
  language: string;
  locale: string;
  audience: string;
  tone: {
    voice: string;
    humorRatio: number;
    usefulRatio: number;
    readingLevel: string;
    politics: string;
  };
  topics: string[];
  bannedPhrases: string[];
  advicePolicy: {
    blockPersonalizedFinancialAdvice: boolean;
    blockPersonalizedLegalAdvice: boolean;
    blockPersonalizedCareerAdvice: boolean;
    allowed: string;
  };
  disclosure: {
    aiAssistanceLabel: string;
    syntheticVoiceLabel: string;
    sponsorshipLabel: string;
    alwaysShowSourceCardForNumbers: boolean;
    minimumSourceCardMs: number;
  };
  variation: {
    maxSameFormatInARow: number;
    maxSameHookLayoutInARow: number;
    maxSameChartTypeInARow: number;
  };
  formats: FormatId[];
};

export type ThemeConfig = {
  id: string;
  version: string;
  font: {
    family: string;
    fallback: string;
    weights: number[];
    license: string;
    source: string;
  };
  palette: Record<string, string>;
  typography: Record<string, { sizePx: number; weight: number; lineHeight: number; maxLines: number }>;
  captions: Record<string, string | number>;
  sourceCard: Record<string, string | number>;
  sting: Record<string, string | number | boolean>;
  safeZones: { topPx: number; bottomPx: number; leftPx: number; rightPx: number; titleSafePx: number };
  components: {
    hookLayouts: string[];
    chartTypes: string[];
    artifactTypes: string[];
    sceneTypes: string[];
    transitions: string[];
  };
  contrastPairs: Array<{ id: string; fg: string; bg: string; min: number }>;
};

export type SafeZones = ThemeConfig["safeZones"];

export type FormatConfig = {
  label: string;
  description: string;
  minDurationMs: number;
  maxDurationMs: number;
  targetDurationMs: number;
  wpm: { min: number; max: number };
  targetScenes: { min: number; max: number };
  hookMaxWords: number;
  requiresSourceCard: boolean;
  chartRequired: boolean;
};

export type FormatBook = {
  version: string;
  default: FormatId;
  rotation: { maxSameFormatInARow: number; fallbackOrder: FormatId[] };
  formats: Record<FormatId, FormatConfig>;
};

export type PronunciationBook = {
  version: string;
  overrides: Array<{ surface: string; replacement: string; note?: string }>;
};

export type ModelBook = {
  provider: string;
  models: Record<string, string>;
  v3Routes?: Record<string, string>;
};

export type V3Configs = {
  channel: ChannelConfig;
  theme: ThemeConfig;
  formats: FormatBook;
  pronunciations: PronunciationBook;
  models: ModelBook;
};

export function repoRootFromConfigModule(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, "..", "..", "..");
}

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, "utf8")) as T;
}

export async function loadV3Configs(repoRoot = repoRootFromConfigModule()): Promise<V3Configs> {
  const configDir = path.join(repoRoot, "config");
  const [channel, themeResolution, formats, pronunciations, models] = await Promise.all([
    readJson<ChannelConfig>(path.join(configDir, "channel.json")),
    resolveThemeAlias(repoRoot),
    readJson<FormatBook>(path.join(configDir, "formats.json")),
    readJson<PronunciationBook>(path.join(configDir, "pronunciations.json")),
    readJson<ModelBook>(path.join(configDir, "models.json")),
  ]);
  const theme = themeResolution.theme;
  const issues = validateV3Configs({ channel, theme, formats, pronunciations, models });
  if (issues.length > 0) throw new ConfigError(issues);
  return { channel, theme, formats, pronunciations, models };
}

export function validateV3Configs(configs: V3Configs): string[] {
  return [
    ...validateChannel(configs.channel),
    ...validateTheme(configs.theme),
    ...validateFormats(configs.formats),
    ...validatePronunciations(configs.pronunciations),
    ...validateModels(configs.models),
  ];
}

const REQUIRED_TOPICS = ["AI", "layoffs", "economy", "jobs", "paychecks"];

export function validateChannel(c: ChannelConfig): string[] {
  const issues: string[] = [];
  if (!c.id) issues.push("channel.id is required");
  if (!c.audience) issues.push("channel.audience is required");
  if (!(c.tone?.humorRatio >= 0 && c.tone.humorRatio <= 1)) issues.push("channel.tone.humorRatio must be 0..1");
  if (!(c.tone?.usefulRatio >= 0 && c.tone.usefulRatio <= 1)) issues.push("channel.tone.usefulRatio must be 0..1");
  if (Math.abs((c.tone?.humorRatio ?? 0) + (c.tone?.usefulRatio ?? 0) - 1) > 0.001) {
    issues.push("channel.tone humorRatio + usefulRatio must equal 1");
  }
  if (!/non-partisan/i.test(c.tone?.politics ?? "")) issues.push("channel.tone.politics must state non-partisan");
  for (const topic of REQUIRED_TOPICS) {
    if (!c.topics?.some((t) => t.toLowerCase() === topic.toLowerCase())) {
      issues.push(`channel.topics must include ${topic}`);
    }
  }
  if (!Array.isArray(c.bannedPhrases) || c.bannedPhrases.length < 3) {
    issues.push("channel.bannedPhrases must list at least 3 phrases");
  }
  if (c.advicePolicy && !c.advicePolicy.blockPersonalizedFinancialAdvice) {
    issues.push("channel.advicePolicy must block personalized financial advice");
  }
  if (!c.disclosure?.minimumSourceCardMs || c.disclosure.minimumSourceCardMs < 1000) {
    issues.push("channel.disclosure.minimumSourceCardMs must be >= 1000");
  }
  if (!Array.isArray(c.formats) || c.formats.length !== FORMAT_IDS.length || !FORMAT_IDS.every((f) => c.formats.includes(f))) {
    issues.push("channel.formats must list decoder, job_check, translator");
  }
  return issues;
}

export function validateTheme(t: ThemeConfig): string[] {
  const issues: string[] = [];
  if (!THEME_PACKS.some((pack) => pack.id === t.id)) {
    issues.push(`theme.id must be one of ${THEME_PACKS.map((pack) => pack.id).join(", ")}`);
  }
  if (t.font?.family !== "Inter") issues.push("theme.font.family must be Inter");
  const paletteKeys = ["paper", "ink", "accent", "muted", "highlight", "positive", "card"];
  for (const key of paletteKeys) {
    if (!t.palette?.[key]) {
      issues.push(`theme.palette.${key} is required`);
      continue;
    }
    try {
      parseHexColor(t.palette[key]);
    } catch {
      issues.push(`theme.palette.${key} must be #rrggbb`);
    }
  }
  const z = t.safeZones;
  if (!z) {
    issues.push("theme.safeZones is required");
  } else {
    if (z.leftPx + z.rightPx >= CANVAS.width) issues.push("theme safe zones leave no horizontal room");
    if (z.topPx + z.bottomPx >= CANVAS.height) issues.push("theme safe zones leave no vertical room");
    if (z.topPx < 0 || z.bottomPx < 0 || z.leftPx < 0 || z.rightPx < 0) issues.push("theme safe zones must be non-negative");
  }
  if (!t.contrastPairs?.length) issues.push("theme.contrastPairs is required");
  for (const pair of t.contrastPairs ?? []) {
    const fg = t.palette?.[pair.fg];
    const bg = t.palette?.[pair.bg];
    if (!fg || !bg) {
      issues.push(`theme.contrastPairs.${pair.id} references an unknown palette key`);
      continue;
    }
    const ratio = contrastRatio(fg, bg);
    if (pair.min < 4.5) issues.push(`theme.contrastPairs.${pair.id} min must be >= 4.5`);
    if (ratio < pair.min) issues.push(`theme.contrastPairs.${pair.id} contrast ${ratio}:1 is below ${pair.min}:1`);
  }
  for (const [name, list] of Object.entries(t.components ?? {})) {
    if (!Array.isArray(list) || list.length === 0) issues.push(`theme.components.${name} must not be empty`);
  }
  return issues;
}

export function validateFormats(book: FormatBook): string[] {
  const issues: string[] = [];
  if (!FORMAT_IDS.includes(book.default)) issues.push("formats.default must be a known format");
  for (const id of FORMAT_IDS) {
    const f = book.formats?.[id];
    if (!f) {
      issues.push(`formats.formats.${id} is required`);
      continue;
    }
    if (!(f.minDurationMs > 0 && f.minDurationMs < f.maxDurationMs)) issues.push(`formats.${id} duration range is invalid`);
    if (f.targetDurationMs < f.minDurationMs || f.targetDurationMs > f.maxDurationMs) {
      issues.push(`formats.${id} targetDurationMs must sit inside the range`);
    }
    if (!(f.wpm.min > 0 && f.wpm.min < f.wpm.max)) issues.push(`formats.${id} wpm range is invalid`);
    if (f.wpm.min < 100 || f.wpm.max > 220) issues.push(`formats.${id} wpm must sit in 100..220`);
    if (!(f.targetScenes.min > 0 && f.targetScenes.min <= f.targetScenes.max)) issues.push(`formats.${id} scene range is invalid`);
    if (!(f.hookMaxWords >= 5 && f.hookMaxWords <= 20)) issues.push(`formats.${id} hookMaxWords must be 5..20`);
  }
  if (!book.rotation?.fallbackOrder?.length) issues.push("formats.rotation.fallbackOrder is required");
  return issues;
}

export function validatePronunciations(book: PronunciationBook): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();
  for (const [i, entry] of (book.overrides ?? []).entries()) {
    if (!entry.surface?.trim()) issues.push(`pronunciations.overrides[${i}].surface is required`);
    if (!entry.replacement?.trim()) issues.push(`pronunciations.overrides[${i}].replacement is required`);
    const key = entry.surface?.toLowerCase();
    if (key && seen.has(key)) issues.push(`pronunciations.overrides[${i}].surface is duplicated`);
    if (key) seen.add(key);
  }
  return issues;
}

const REQUIRED_MODEL_STAGES = ["claims", "script", "narrationPlan", "storyboard", "visual", "chart", "compliance", "risk"];

export function validateModels(m: ModelBook): string[] {
  const issues: string[] = [];
  if (m.provider !== "anthropic") issues.push("models.provider must be anthropic");
  for (const stage of REQUIRED_MODEL_STAGES) {
    if (!m.models?.[stage]) issues.push(`models.models.${stage} is required`);
  }
  for (const [stage, route] of Object.entries(m.v3Routes ?? {})) {
    if (!m.models?.[route]) issues.push(`models.v3Routes.${stage} points at unknown model route ${route}`);
  }
  return issues;
}

/** Map a spoken script through the pronunciation book (longest surface first). */
export function applyPronunciations(text: string, book: PronunciationBook): string {
  const sorted = [...(book.overrides ?? [])].sort((a, b) => b.surface.length - a.surface.length);
  let out = text;
  for (const entry of sorted) {
    const escaped = entry.surface.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`\\b${escaped}\\b`, "g"), entry.replacement);
  }
  return out;
}
