/** Minimal theme shape the visual kit needs. The full theme pack satisfies it. */

export interface KitSafeZones {
  topPx: number;
  bottomPx: number;
  leftPx: number;
  rightPx: number;
}

export interface KitTheme {
  palette: Record<string, string>;
  safeZones: KitSafeZones;
}

export const CANVAS = { width: 1080, height: 1920 } as const;

export function color(theme: KitTheme, key: string): string {
  const value = theme.palette[key];
  if (!value) throw new Error(`Theme is missing palette.${key}`);
  return value;
}
