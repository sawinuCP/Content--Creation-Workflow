import type { RiskFinding } from "@content-workflow/domain-schemas";
import { CANVAS, type SafeZones, type ThemeConfig } from "./config.js";
import { contrastValidator, safeZoneValidator, type LayoutBox } from "./guards.js";

export type ComponentKind = "hook" | "body" | "caption" | "source-card" | "chart" | "artifact";

/** Deterministic vertical layout for a component inside the safe area. */
export function componentBoxes(kind: ComponentKind, zones: SafeZones, canvas = CANVAS): LayoutBox[] {
  const x = zones.leftPx;
  const width = canvas.width - zones.leftPx - zones.rightPx;
  const top = zones.topPx;
  const bottom = canvas.height - zones.bottomPx;
  const contentHeight = bottom - top;
  const captionHeight = 160;
  switch (kind) {
    case "hook":
      return [{ id: "hook", x, y: top, width, height: Math.round(contentHeight * 0.38), role: "hook" }];
    case "body":
      return [{ id: "body", x, y: top + Math.round(contentHeight * 0.4), width, height: Math.round(contentHeight * 0.32), role: "body" }];
    case "caption":
      return [{ id: "caption", x, y: bottom - captionHeight, width, height: captionHeight, role: "caption" }];
    case "source-card":
      return [{ id: "source", x, y: bottom - 260, width, height: 220, role: "source" }];
    case "chart":
      return [{ id: "chart", x, y: top + Math.round(contentHeight * 0.22), width, height: Math.round(contentHeight * 0.5), role: "body" }];
    case "artifact":
      return [{ id: "artifact", x: x + 40, y: top + Math.round(contentHeight * 0.2), width: width - 80, height: Math.round(contentHeight * 0.5), role: "body" }];
  }
}

export function validateThemeLayout(theme: ThemeConfig): RiskFinding[] {
  const findings: RiskFinding[] = [];
  for (const kind of ["hook", "body", "caption", "source-card", "chart", "artifact"] as ComponentKind[]) {
    findings.push(...safeZoneValidator(componentBoxes(kind, theme.safeZones), theme.safeZones));
  }
  findings.push(
    ...contrastValidator(
      theme.contrastPairs.map((p) => ({ id: p.id, fg: p.fg, bg: p.bg, min: p.min })),
      theme.palette,
    ),
  );
  if (!theme.components.hookLayouts.includes("statement")) {
    findings.push({ code: "THEME_HOOK_SET", severity: "error", message: "Theme must include the statement hook layout." });
  }
  return findings;
}

/** Deterministic round-robin that avoids repeating the immediately previous value. */
export function pickVariant<T>(options: readonly T[], previous: T | undefined, offset = 0): T {
  if (options.length === 0) throw new Error("No variants configured");
  if (options.length === 1) return options[0];
  const previousIndex = previous === undefined ? -1 : options.indexOf(previous);
  const next = (previousIndex + 1 + offset) % options.length;
  return options[next < 0 ? 0 : next];
}

export function sourceCardText(publisher: string, title: string): string {
  return `${publisher} · ${title}`;
}
