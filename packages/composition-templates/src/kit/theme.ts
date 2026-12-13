/** Minimal theme shape the visual kit needs. The full theme pack satisfies it. */

export interface KitSafeZones {
  topPx: number;
  bottomPx: number;
  leftPx: number;
  rightPx: number;
}

export interface CharacterPalette {
  skins: string[];
  hairs: string[];
  shirts: string[];
  jackets: string[];
}

export interface KitTheme {
  palette: Record<string, string>;
  safeZones: KitSafeZones;
  characters?: CharacterPalette;
}

export const CANVAS = { width: 1080, height: 1920 } as const;

/** Large-graphic contrast floor for skin, hair and clothing against paper. */
export const CHARACTER_CONTRAST_MIN = 1.5;

/** Contrast floor for text (WCAG AA). */
export const TEXT_CONTRAST_MIN = 4.5;

export function color(theme: KitTheme, key: string): string {
  const value = theme.palette[key];
  if (!value) throw new Error(`Theme is missing palette.${key}`);
  return value;
}

export function characterPalette(theme: KitTheme): CharacterPalette {
  const fallback: CharacterPalette = {
    skins: [color(theme, "muted"), color(theme, "accent"), color(theme, "ink"), color(theme, "positive"), color(theme, "muted"), color(theme, "accent")],
    hairs: [color(theme, "ink"), color(theme, "muted"), color(theme, "accent"), color(theme, "positive"), color(theme, "ink"), color(theme, "muted")],
    shirts: [color(theme, "card"), color(theme, "highlight"), color(theme, "accent"), color(theme, "positive"), color(theme, "white"), color(theme, "muted")],
    jackets: [color(theme, "muted"), color(theme, "ink"), color(theme, "accent"), color(theme, "positive"), color(theme, "muted"), color(theme, "ink")],
  };
  const declared = theme.characters;
  if (!declared) return fallback;
  return {
    skins: declared.skins.length >= 6 ? declared.skins : fallback.skins,
    hairs: declared.hairs.length >= 6 ? declared.hairs : fallback.hairs,
    shirts: declared.shirts.length >= 6 ? declared.shirts : fallback.shirts,
    jackets: declared.jackets.length >= 6 ? declared.jackets : fallback.jackets,
  };
}

export function parseHex(value: string): { r: number; g: number; b: number } {
  const match = /^#([0-9a-f]{6})$/i.exec(value.trim());
  if (!match) throw new Error(`Expected #rrggbb, got "${value}"`);
  const n = Number.parseInt(match[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(value: string): number {
  const { r, g, b } = parseHex(value);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return (light + 0.05) / (dark + 0.05);
}

export interface CharacterContrastRow {
  group: keyof CharacterPalette;
  index: number;
  colour: string;
  paper: string;
  ratio: number;
  pass: boolean;
}

/** Compute and return every skin/hair/shirt/jacket colour against every paper. */
export function characterContrastReport(theme: KitTheme): CharacterContrastRow[] {
  const palette = characterPalette(theme);
  const papers = [color(theme, "paper"), color(theme, "card")];
  const rows: CharacterContrastRow[] = [];
  for (const group of ["skins", "hairs", "shirts", "jackets"] as const) {
    palette[group].forEach((colour, index) => {
      for (const paper of papers) {
        const ratio = contrastRatio(colour, paper);
        rows.push({ group, index, colour, paper, ratio, pass: ratio >= CHARACTER_CONTRAST_MIN });
      }
    });
  }
  return rows;
}
