import type { RiskFinding } from "@content-workflow/domain-schemas";
import { finding } from "./guards.js";

/**
 * Cast appearance is sampled from a seed alone. It must never be derived from a
 * character's archetype, role, or villain status: a "manager" and an "engineer"
 * seeded the same way look identical. This module is the single place that
 * knows the appearance vocabulary; config/visual-style.json documents the same
 * lists and a test enforces parity so the spec cannot drift.
 */

export const SKIN_TONES = [
  "porcelain",
  "fair",
  "light",
  "medium",
  "olive",
  "tan",
  "brown",
  "deep",
] as const;

export const HAIR_STYLES = [
  "buzz",
  "short-crop",
  "side-part",
  "wavy",
  "curly",
  "coils",
  "bob",
  "ponytail",
  "bun",
  "braids",
  "locs",
] as const;

export const HAIR_COLORS = [
  "black",
  "dark-brown",
  "brown",
  "auburn",
  "blonde",
  "red",
  "silver",
  "gray",
] as const;

export const AGE_BANDS = ["young-adult", "adult", "middle-aged", "senior"] as const;

export const BUILDS = ["slim", "average", "athletic", "broad"] as const;

export const OUTFITS = [
  "business",
  "business-casual",
  "smart-casual",
  "casual",
  "workwear",
] as const;

export const ACCESSORIES = ["none", "glasses", "watch", "badge", "earrings", "cap", "scarf"] as const;

export const ARCHETYPES = [
  "manager",
  "recruiter",
  "new-grad",
  "accountant",
  "engineer",
  "hr",
  "delivery-driver",
  "small-business-owner",
] as const;

export type SkinTone = (typeof SKIN_TONES)[number];
export type HairStyle = (typeof HAIR_STYLES)[number];
export type HairColor = (typeof HAIR_COLORS)[number];
export type AgeBand = (typeof AGE_BANDS)[number];
export type Build = (typeof BUILDS)[number];
export type Outfit = (typeof OUTFITS)[number];
export type Accessory = (typeof ACCESSORIES)[number];
export type Archetype = (typeof ARCHETYPES)[number];

export type Appearance = {
  skinTone: SkinTone;
  hairStyle: HairStyle;
  hairColor: HairColor;
  ageBand: AgeBand;
  build: Build;
  outfit: Outfit;
  accessories: Accessory[];
};

export type CastMember = {
  archetype: Archetype;
  /** Appearance depends only on the seed, never on the archetype. */
  appearance: Appearance;
};

/** FNV-1a over the string form of the seed. */
function hashSeed(seed: string | number): number {
  const text = String(seed);
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

/** Small deterministic PRNG (mulberry32). */
function mulberry32(state: number): () => number {
  let a = state >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, options: readonly T[]): T {
  return options[Math.floor(rng() * options.length)];
}

/**
 * Deterministic appearance for a seed. The signature takes a seed only, by
 * design: skin tone and age are independent of archetype, role, and villain
 * status. Two characters given the same seed look the same.
 */
export function sampleAppearance(seed: string | number): Appearance {
  const rng = mulberry32(hashSeed(seed));
  const accessoryCount = rng() < 0.65 ? 1 : 2;
  const accessories: Accessory[] = [];
  while (accessories.length < accessoryCount) {
    const accessory = pick(rng, ACCESSORIES);
    if (accessory === "none" || accessories.includes(accessory)) continue;
    accessories.push(accessory);
  }
  return {
    skinTone: pick(rng, SKIN_TONES),
    hairStyle: pick(rng, HAIR_STYLES),
    hairColor: pick(rng, HAIR_COLORS),
    ageBand: pick(rng, AGE_BANDS),
    build: pick(rng, BUILDS),
    outfit: pick(rng, OUTFITS),
    accessories,
  };
}

/** Pair an archetype label with a seed-only appearance. */
export function castMember(seed: string | number, archetype: Archetype): CastMember {
  return { archetype, appearance: sampleAppearance(seed) };
}

const MEMBERSHIP: Array<[Exclude<keyof Appearance, "accessories">, readonly string[]]> = [
  ["skinTone", SKIN_TONES],
  ["hairStyle", HAIR_STYLES],
  ["hairColor", HAIR_COLORS],
  ["ageBand", AGE_BANDS],
  ["build", BUILDS],
  ["outfit", OUTFITS],
];

/**
 * Guards the representation contract: every appearance field must use the
 * published vocabulary, and the vocabulary must stay wide enough (>=8 skin
 * tones, >=10 hair styles, >=3 builds) so variety cannot silently collapse.
 */
export function representationGuard(appearance: Appearance): RiskFinding[] {
  const findings: RiskFinding[] = [];
  for (const [field, allowed] of MEMBERSHIP) {
    const value: string = appearance[field];
    if (!allowed.includes(value)) {
      findings.push(finding("CAST_VALUE", `Appearance ${field}="${String(value)}" is outside the vocabulary.`));
    }
  }
  for (const accessory of appearance.accessories) {
    if (!(ACCESSORIES as readonly string[]).includes(accessory)) {
      findings.push(finding("CAST_ACCESSORY", `Accessory "${accessory}" is outside the vocabulary.`));
    }
  }
  if (SKIN_TONES.length < 8) findings.push(finding("CAST_VARIETY", "Fewer than 8 skin tones configured."));
  if (HAIR_STYLES.length < 10) findings.push(finding("CAST_VARIETY", "Fewer than 10 hair styles configured."));
  if (BUILDS.length < 3) findings.push(finding("CAST_VARIETY", "Fewer than 3 builds configured."));
  return findings;
}
