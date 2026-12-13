import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DebugLabel, InfoPanel, SceneView } from "./components.js";
import { FIXTURE_SCENES, SCENE_FRAMES } from "./fixture.js";
import { enterMotion, pushIn, seedFrom, seededRandom } from "./motion.js";
import { characterHands, characterParts } from "./rig.js";
import { SCENE_KINDS, slotBoxes, type SceneKind } from "./slots.js";
import type { KitTheme } from "./theme.js";

const theme: KitTheme = {
  palette: {
    paper: "#F5F1E8",
    ink: "#121212",
    accent: "#A9321B",
    muted: "#3B556D",
    highlight: "#F2C14E",
    positive: "#1F5C3D",
    card: "#FFFDF7",
    line: "#C9C2B2",
    white: "#FFFFFF",
  },
  safeZones: { topPx: 290, bottomPx: 420, leftPx: 60, rightPx: 130, titleSafePx: 48 },
};

describe("visual kit", () => {
  it("ships a 7-scene fixture covering every layout", () => {
    expect(FIXTURE_SCENES).toHaveLength(7);
    expect(new Set(FIXTURE_SCENES.map((scene) => scene.kind))).toEqual(new Set(SCENE_KINDS));
    expect(SCENE_FRAMES * FIXTURE_SCENES.length).toBe(840);
  });

  it("keeps every slot inside the safe rectangle", () => {
    const safe = theme.safeZones;
    for (const kind of SCENE_KINDS) {
      for (const box of slotBoxes(kind, safe, { width: 1080, height: 1920 })) {
        expect(box.left, `${kind}:${box.id}`).toBeGreaterThanOrEqual(safe.leftPx);
        expect(box.top, `${kind}:${box.id}`).toBeGreaterThanOrEqual(safe.topPx);
        expect(box.right, `${kind}:${box.id}`).toBeLessThanOrEqual(1080 - safe.rightPx);
        expect(box.bottom, `${kind}:${box.id}`).toBeLessThanOrEqual(1920 - safe.bottomPx);
      }
    }
  });

  it("parameterises the character rig deterministically", () => {
    const parts = characterParts({
      pose: "point",
      height: 600,
      skin: theme.palette.highlight,
      hair: theme.palette.ink,
      shirt: theme.palette.card,
      jacket: theme.palette.muted,
      accent: theme.palette.accent,
      trousers: theme.palette.ink,
    });
    expect(parts.length).toBeGreaterThan(10);
    expect(parts.filter((part) => part.id.endsWith("hand"))).toHaveLength(2);
    const again = characterParts({
      pose: "point",
      height: 600,
      skin: theme.palette.highlight,
      hair: theme.palette.ink,
      shirt: theme.palette.card,
      jacket: theme.palette.muted,
      accent: theme.palette.accent,
      trousers: theme.palette.ink,
    });
    expect(again).toEqual(parts);
    expect(characterHands({
      pose: "shrug",
      height: 600,
      skin: "",
      hair: "",
      shirt: "",
      jacket: "",
      accent: "",
      trousers: "",
    }).left[0]).toBeLessThan(72);
  });

  it("is deterministic across seeds and frames", () => {
    const a = seededRandom(seedFrom("hook:title"));
    const b = seededRandom(seedFrom("hook:title"));
    const streamA = [a(), a(), a()];
    const streamB = [b(), b(), b()];
    expect(streamA).toEqual(streamB);
    expect(streamA).not.toEqual([b(), b(), b()]);

    const m1 = enterMotion(12, 30, 1234);
    const m2 = enterMotion(12, 30, 1234);
    expect(m1).toEqual(m2);
    expect(m1.opacity).toBeGreaterThanOrEqual(0);
    expect(m1.opacity).toBeLessThanOrEqual(1);
    expect(pushIn(0, 120)).toBe(1);
    expect(pushIn(120, 120)).toBeGreaterThan(1);
  });

  it("renders the debug label only when debug is true", () => {
    const silent = renderToStaticMarkup(<DebugLabel debug={false} theme={theme} label="hook f0" />);
    const loud = renderToStaticMarkup(<DebugLabel debug theme={theme} label="hook f0" />);
    expect(silent).toBe("");
    expect(loud).toContain("data-debug");
    expect(loud).toContain("hook f0");
  });

  it("renders info panels and scene slots without debug chrome", () => {
    const panel = renderToStaticMarkup(
      <InfoPanel theme={theme} kicker="THE DECODER" title="AI got blamed for 21,000 cuts." body="Body" />,
    );
    expect(panel).toContain("THE DECODER");

    const scene = FIXTURE_SCENES[0];
    const markup = renderToStaticMarkup(<SceneView scene={scene} frame={10} fps={30} theme={theme} />);
    expect(markup).toContain(`data-slot="title"`);
    expect(markup).not.toContain("data-debug");
  });

  it("maps every scene kind to a known set of slot ids", () => {
    for (const kind of SCENE_KINDS) {
      const ids = slotBoxes(kind as SceneKind, theme.safeZones).map((box) => box.id);
      expect(ids).toContain("caption");
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});
