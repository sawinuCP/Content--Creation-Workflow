import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ACCESSORIES,
  AGE_BANDS,
  ARCHETYPES,
  BUILDS,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFITS,
  SKIN_TONES,
  castMember,
  representationGuard,
  sampleAppearance,
} from "./casting.js";
import { repoRootFromConfigModule } from "./config.js";

const repoRoot = path.resolve(repoRootFromConfigModule());

describe("cast appearance variety", () => {
  it("reaches every archetype x skin-tone combination and matches the published spec", async () => {
    const spec = JSON.parse(
      await readFile(path.join(repoRoot, "config", "visual-style.json"), "utf8"),
    ) as { characters: { variety: Record<string, string[]> } };
    // The code vocabulary and the spec must not drift.
    expect(spec.characters.variety.skinTone).toEqual([...SKIN_TONES]);
    expect(spec.characters.variety.hairStyle).toEqual([...HAIR_STYLES]);
    expect(spec.characters.variety.hairColor).toEqual([...HAIR_COLORS]);
    expect(spec.characters.variety.ageBand).toEqual([...AGE_BANDS]);
    expect(spec.characters.variety.build).toEqual([...BUILDS]);
    expect(spec.characters.variety.outfit).toEqual([...OUTFITS]);
    expect(spec.characters.variety.accessories).toEqual([...ACCESSORIES]);

    // For each skin tone, find a seed that produces it. That same seed must
    // pair with every archetype, proving all archetype x skin-tone casts exist.
    const seedByTone = new Map<string, number>();
    for (let seed = 0; seed < 2_000 && seedByTone.size < SKIN_TONES.length; seed += 1) {
      const tone = sampleAppearance(seed).skinTone;
      if (!seedByTone.has(tone)) seedByTone.set(tone, seed);
    }
    expect(seedByTone.size).toBe(SKIN_TONES.length);

    for (const archetype of ARCHETYPES) {
      for (const tone of SKIN_TONES) {
        const seed = seedByTone.get(tone)!;
        const member = castMember(seed, archetype);
        expect(member.appearance.skinTone).toBe(tone);
        expect(member.archetype).toBe(archetype);
        expect(representationGuard(member.appearance)).toEqual([]);
      }
    }
  });

  it("samples skin tone and age from the seed alone, with no archetype input", () => {
    // The sampler takes exactly one argument: the seed.
    expect(sampleAppearance.length).toBe(1);

    // The appearance object carries no archetype/role/villain field.
    expect(Object.keys(sampleAppearance("fixed")).sort()).toEqual([
      "accessories",
      "ageBand",
      "build",
      "hairColor",
      "hairStyle",
      "outfit",
      "skinTone",
    ]);

    // Same seed, different archetype: identical appearance.
    for (const seed of ["alpha", "bravo", 42, 7]) {
      const base = castMember(seed, "manager").appearance;
      for (const archetype of ARCHETYPES) {
        expect(castMember(seed, archetype).appearance).toEqual(base);
      }
    }

    // Different seeds give genuinely different appearances.
    const distinct = new Set(
      Array.from({ length: 50 }, (_, i) => JSON.stringify(sampleAppearance(`v-${i}`))),
    );
    expect(distinct.size).toBeGreaterThan(40);
  });

  it("keeps skin-tone distribution within tolerance across 200 seeded casts", () => {
    const counts = new Map<string, number>(SKIN_TONES.map((tone) => [tone, 0]));
    for (let i = 0; i < 200; i += 1) {
      const archetype = ARCHETYPES[i % ARCHETYPES.length];
      const { appearance } = castMember(`cast-${i}`, archetype);
      counts.set(appearance.skinTone, (counts.get(appearance.skinTone) ?? 0) + 1);
    }

    const expected = 200 / SKIN_TONES.length; // 25 per tone
    const tolerance = 10;
    for (const tone of SKIN_TONES) {
      const count = counts.get(tone) ?? 0;
      expect(count, `${tone} appeared ${count} times, expected ${expected} +/- ${tolerance}`).toBeGreaterThanOrEqual(
        expected - tolerance,
      );
      expect(count, `${tone} appeared ${count} times, expected ${expected} +/- ${tolerance}`).toBeLessThanOrEqual(
        expected + tolerance,
      );
    }
  });
});
