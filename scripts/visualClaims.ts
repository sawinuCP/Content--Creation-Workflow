import type { ClaimLedger } from "@content-workflow/domain-schemas";
import type { EpisodeScript, EpisodeStoryboard } from "../packages/composition-templates/src/kit/episode.js";

export interface VisualClaimFinding {
  sceneId: string;
  value: number;
  message: string;
}

/** Numeric tokens that viewers can read, including compact 21K / 1.2M labels. */
export function visibleNumbers(text: string): number[] {
  const values: number[] = [];
  for (const match of text.matchAll(/(?<![\w])\$?(\d[\d,]*(?:\.\d+)?)\s*([KMB])?(?=%|\b|[^\w])/gi)) {
    const base = Number(match[1].replaceAll(",", ""));
    const multiplier = ({ K: 1_000, M: 1_000_000, B: 1_000_000_000 } as const)[match[2]?.toUpperCase() as "K" | "M" | "B"] ?? 1;
    if (Number.isFinite(base)) values.push(base * multiplier);
  }
  return values;
}

function propNumbers(value: unknown): number[] {
  if (typeof value === "string") return visibleNumbers(value);
  if (typeof value === "number") return Number.isFinite(value) ? [value] : [];
  if (Array.isArray(value)) return value.flatMap(propNumbers);
  if (value && typeof value === "object") return Object.entries(value).flatMap(([key, item]) =>
    ["appearanceId", "interact", "seed", "skin", "hair", "hairStyle", "jacket", "glasses"].includes(key) ? [] : propNumbers(item));
  return [];
}

/** Checks production storyboard numerics against explicit scene-to-ledger IDs. */
export function auditVisualClaims(script: EpisodeScript, storyboard: EpisodeStoryboard, ledger: ClaimLedger): VisualClaimFinding[] {
  if (script.fixture) return [];
  const claims = new Map(ledger.claims.map((claim) => [claim.id, claim]));
  const beats = new Map(script.beats.map((beat) => [beat.id, beat]));
  const findings: VisualClaimFinding[] = [];
  for (const scene of storyboard.scenes) {
    const beat = beats.get(scene.beatId);
    const values = [...visibleNumbers(beat?.onScreenText ?? ""), ...scene.components.flatMap((component) => component.type === "Character" ? [] : propNumbers(component.props))];
    if (values.length === 0) continue;
    const ids = scene.claimIds ?? [];
    for (const id of ids) {
      if (!claims.has(id)) findings.push({ sceneId: scene.id, value: NaN, message: `Unknown claim ID ${id}` });
    }
    for (const value of new Set(values)) {
      if (!ids.some((id) => claims.get(id)?.numbers?.some((number) => Math.abs(Number(number) - value) < 1e-6))) {
        findings.push({ sceneId: scene.id, value, message: `Visible number ${value} needs a matching claim ID and ledger value` });
      }
    }
  }
  return findings;
}
