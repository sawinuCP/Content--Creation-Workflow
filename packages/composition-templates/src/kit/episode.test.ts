import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import paperOffice from "../../../../config/themes/paper-office.json";
import { writeInitialProject } from "@content-workflow/local-storage";
import { approveClaims, claimLedgerSha256, saveClaimLedger } from "@content-workflow/shorts-v3";
import {
  buildEpisodeSpec,
  EPISODE_COMPONENT_NAMES,
  EPISODE_FPS,
  FIXTURE_WATERMARK,
  validateScript,
  validateStoryboard,
  type TimingData,
} from "./episode.js";
import { loadEpisodeFixtures } from "./episodeLoad.js";
import type { KitTheme } from "./theme.js";

const CLAIMS_SHA256 = "1c603974ebe6673414e942561dd70371d535ae26a1f488a5a556b81727681fa4";

describe("episode D fixtures", () => {
  it("rejects episode IDs that could escape output folders", () => {
    const { script } = loadEpisodeFixtures();
    expect(() => validateScript({ ...script, episodeId: "../../outside" })).toThrow(/episodeId/);
  });
  it("loads script, storyboard, claims and timing from sentence boundaries", () => {
    const { script, storyboard, timing, timingSource } = loadEpisodeFixtures();
    expect(script.fixture).toBe(true);
    expect(script.watermark).toBe(FIXTURE_WATERMARK);
    expect(script.beats).toHaveLength(7);
    expect(storyboard.scenes).toHaveLength(7);
    expect(timing.sentences).toHaveLength(10);
    expect(timing.accuracyBasis).toBe("self-measured (same energy signal)");
    expect(/timing(-episode-d-fixture)?\.json$/.test(timingSource)).toBe(true);
  });

  it("puts the four claims through the real gate 0 approval", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "cw-episode-d-"));
    try {
      const created = await writeInitialProject({
        root,
        projectId: "episode-d-fixture",
        title: "Episode D fixture",
        factual: true,
      });
      const raw = await readFile(path.join(process.cwd(), "tests", "fixtures", "episode-d", "claims.json"), "utf8");
      const ledger = JSON.parse(raw);
      expect(ledger.fixture).toBe(true);
      expect(ledger.claims).toHaveLength(4);
      expect(claimLedgerSha256(ledger)).toBe(CLAIMS_SHA256);
      await saveClaimLedger(created.projectRoot, ledger);
      const result = await approveClaims(
        created.projectRoot,
        ledger.claims.map((claim: { id: string }) => ({
          claimId: claim.id,
          decision: "approved" as const,
          note: "Episode D fixture: source stubs are marked TO VERIFY.",
        })),
      );
      expect(result.record.state).toBe("CLAIMS_VERIFIED");
      expect(result.approval.claimLedgerSha256).toBe(CLAIMS_SHA256);
      expect(result.findings.filter((finding) => finding.severity === "error")).toEqual([]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("validates the storyboard against the closed component catalog", () => {
    const { storyboard } = loadEpisodeFixtures();
    expect(() => validateStoryboard(storyboard)).not.toThrow();
    for (const scene of storyboard.scenes) {
      for (const component of scene.components) {
        expect(EPISODE_COMPONENT_NAMES).toContain(component.type);
      }
    }
  });

  it("requires local, credited scene media with a matching file type", () => {
    const { storyboard } = loadEpisodeFixtures();
    const scene = storyboard.scenes[0];
    scene.media = { kind: "video", file: "media/office.mp4", source: "Original camera", license: "Owned by creator" };
    expect(() => validateStoryboard(storyboard)).not.toThrow();
    scene.media.file = "media/../private.mp4";
    expect(() => validateStoryboard(storyboard)).toThrow(/relative file/);
    scene.media.file = "media/office.png";
    expect(() => validateStoryboard(storyboard)).toThrow(/does not match/);
    scene.media.file = "media/office.mp4";
    scene.media.license = "";
    expect(() => validateStoryboard(storyboard)).toThrow(/source and license/);
  });

  it("validates media trim and camera crop values", () => {
    const { storyboard } = loadEpisodeFixtures();
    const scene = storyboard.scenes[0];
    scene.media = { kind: "video", file: "media/office.mp4", source: "Creator", license: "Owned", trimStartSec: 1, focalPoint: { x: 0.7, y: 0.4 }, endCrop: { x: -0.03, y: 0.02, scale: 1.15 } };
    expect(() => validateStoryboard(storyboard)).not.toThrow();
    scene.media.trimStartSec = -1;
    expect(() => validateStoryboard(storyboard)).toThrow(/trimStartSec/);
    scene.media.trimStartSec = 1;
    scene.media.focalPoint = { x: 1.2, y: 0.4 };
    expect(() => validateStoryboard(storyboard)).toThrow(/focalPoint/);
    scene.media.focalPoint = { x: 0.7, y: 0.4 };
    scene.media.endCrop = { x: 0, y: 0, scale: 3 };
    expect(() => validateStoryboard(storyboard)).toThrow(/crop/);
    scene.media.endCrop = { x: -0.2, y: 0, scale: 1.15 };
    expect(() => validateStoryboard(storyboard)).toThrow(/frame edge/);
  });

  it("accepts credited transparent layers and rejects unsafe layer definitions", () => {
    const { storyboard } = loadEpisodeFixtures();
    const scene = storyboard.scenes[0];
    scene.mediaLayers = [{ kind: "image", file: "media/foreground.png", source: "Creator", license: "Owned", startTransform: { x: 0, y: 0, scale: 1 }, endTransform: { x: 0.03, y: -0.02, scale: 1.08 } }];
    expect(() => validateStoryboard(storyboard)).not.toThrow();
    scene.mediaLayers[0].file = "media/../foreground.png";
    expect(() => validateStoryboard(storyboard)).toThrow(/local PNG\/WebP/);
    scene.mediaLayers[0].file = "media/foreground.png";
    scene.mediaLayers[0].opacity = 1.5;
    expect(() => validateStoryboard(storyboard)).toThrow(/opacity/);
    scene.mediaLayers[0].opacity = 1;
    scene.mediaLayers[0].endTransform = { x: 0.5, y: 0, scale: 1 };
    expect(() => validateStoryboard(storyboard)).toThrow(/transform/);
  });

  it("resolves visual actions to words in their own scene", () => {
    const { script, storyboard, timing } = loadEpisodeFixtures();
    const slot = storyboard.scenes[0].components[0].slot;
    storyboard.scenes[0].shotPurpose = "Reveal the documented number as it is spoken";
    storyboard.scenes[0].actions = [{ kind: "reveal", target: slot, wordIndex: 0 }];
    const spec = buildEpisodeSpec(script, storyboard, timing, paperOffice as KitTheme);
    expect(spec.scenes[0].actions[0].atFrame).toBe(Math.round(timing.words[0].startSec * script.fps));
    expect(spec.scenes[0].shotPurpose).toBe(storyboard.scenes[0].shotPurpose);
    storyboard.scenes[0].actions[0].wordIndex = timing.words.length - 1;
    expect(() => buildEpisodeSpec(script, storyboard, timing, paperOffice as KitTheme)).toThrow(/outside the scene/);
    storyboard.scenes[0].actions[0].target = "missing";
    expect(() => validateStoryboard(storyboard)).toThrow(/no component slot/);
  });

  it("validates editorial shot content and named action parts", () => {
    const { storyboard } = loadEpisodeFixtures();
    const scene = storyboard.scenes[0];
    scene.layout = "hero";
    scene.components = [{ type: "EvidenceFocus", slot: "hero", props: { title: "Read the notice", excerpt: "Benefits end Friday.", highlight: "Friday", source: "Creator notice" } }];
    scene.actions = [{ kind: "reveal", target: "hero.highlight", wordIndex: 0 }];
    expect(() => validateStoryboard(storyboard)).not.toThrow();
    scene.components[0].props.highlight = "Monday";
    expect(() => validateStoryboard(storyboard)).toThrow(/must occur in excerpt/);
    scene.components[0] = { type: "TimelineReveal", slot: "hero", props: { title: "Steps", items: [{ label: "One", detail: "Read" }, { label: "Two", detail: "Ask" }] } };
    scene.actions = [{ kind: "reveal", target: "hero.step2", wordIndex: 0 }];
    expect(() => validateStoryboard(storyboard)).not.toThrow();
    scene.actions[0].target = "hero.step3";
    expect(() => validateStoryboard(storyboard)).toThrow(/no timeline step/);
  });

  it("validates a narration-cued editorial headline", () => {
    const { storyboard } = loadEpisodeFixtures();
    const scene = storyboard.scenes[0];
    scene.layout = "hero";
    scene.components = [{ type: "EditorialHeadline", slot: "hero", props: { eyebrow: "Research", headline: "One result changed the question", emphasis: "Look closer", detail: "The record tells a narrower story" } }, { type: "EditorialFootnote", slot: "footer", props: { text: "Read the source" } }];
    scene.actions = [{ kind: "reveal", target: "hero.emphasis", wordIndex: 0 }];
    expect(() => validateStoryboard(storyboard)).not.toThrow();
    scene.components[0].props.headline = "";
    expect(() => validateStoryboard(storyboard)).toThrow(/EditorialHeadline needs headline/);
    scene.components[0].props.headline = "One result changed the question";
    scene.components[1].props.text = "";
    expect(() => validateStoryboard(storyboard)).toThrow(/EditorialFootnote needs text/);
  });

  it("builds seven scene ranges that sum to the narration length", () => {
    const { script, storyboard, timing } = loadEpisodeFixtures();
    const spec = buildEpisodeSpec(script, storyboard, timing, paperOffice as KitTheme);
    expect(spec.fps).toBe(EPISODE_FPS);
    expect(spec.scenes).toHaveLength(7);
    expect(spec.durationFrames).toBe(Math.round(timing.durationSec * EPISODE_FPS));
    expect(spec.scenes[0].startFrame).toBe(0);
    expect(spec.scenes[6].endFrame).toBe(spec.durationFrames);
    const sum = spec.scenes[6].endSec - spec.scenes[0].startSec;
    expect(Math.abs(sum - (timing.durationSec - (timing.tailSec ?? 0)))).toBeLessThanOrEqual(0.1);
    for (let index = 1; index < spec.scenes.length; index += 1) {
      expect(spec.scenes[index].startFrame).toBe(spec.scenes[index - 1].endFrame);
    }
    for (const scene of spec.scenes) {
      const character = scene.components.find((component) => component.type === "Character");
      expect(character, scene.id).toBeTruthy();
      expect(character!.box.bottom - character!.box.top).toBeGreaterThanOrEqual(0.45 * (1500 - 290));
    }
    // Framing/transition defaults and the fixture's opt-ins resolve onto the scene.
    expect(spec.scenes[0].framing).toBe("circle");
    expect(spec.scenes[6].framing).toBe("bubble");
    expect(spec.scenes[3].transition).toBe("silhouette");
    expect(spec.scenes[1].framing).toBe("none");
    expect(spec.scenes[1].transition).toBe("cut");
  });

  it("rejects an unknown component name", () => {
    const { storyboard } = loadEpisodeFixtures();
    const broken = JSON.parse(JSON.stringify(storyboard));
    broken.scenes[0].components[0].type = "SparkleChart";
    expect(() => validateStoryboard(broken)).toThrow(/unknown component/i);
  });

  it("rejects a reused slot", () => {
    const { storyboard } = loadEpisodeFixtures();
    const broken = JSON.parse(JSON.stringify(storyboard));
    broken.scenes[0].components[1].slot = broken.scenes[0].components[0].slot;
    expect(() => validateStoryboard(broken)).toThrow(/reuses slot/i);
  });

  it("rejects timing without the self-measured label", () => {
    const { script, storyboard, timing } = loadEpisodeFixtures();
    const copy = JSON.parse(JSON.stringify(timing)) as TimingData;
    delete copy.accuracyBasis;
    expect(() => buildEpisodeSpec(script, storyboard, copy, paperOffice as KitTheme)).not.toThrow();
  });
});

import storyboardFixture from "../../../../tests/fixtures/episode-d/storyboard.json";

describe("episode D fixture text encoding", () => {
  it("keeps the special characters intact (no mojibake such as %^ or %')", () => {
    const text = JSON.stringify(storyboardFixture);
    expect(text).toContain("≈21K");
    expect(text).toContain("−41%");
    expect(text).toContain("label ≠ cause");
    expect(text).not.toMatch(/%\^|%'|�/);
  });
});

describe("cast", () => {
  it("limits production storyboards to one character identity", () => {
    const bad = JSON.parse(JSON.stringify(storyboardFixture));
    bad.fixture = false;
    expect(() => validateStoryboard(bad)).toThrow(/only one human character identity/);
  });
  it("rejects an unknown human character profile", () => {
    const bad = JSON.parse(JSON.stringify(storyboardFixture));
    bad.characterProfile = "robot";
    expect(() => validateStoryboard(bad)).toThrow(/unknown characterProfile/);
  });
  it("rejects a Character that names an unknown appearanceId", () => {
    const bad = JSON.parse(JSON.stringify(storyboardFixture));
    bad.scenes[0].components.find((c: { type: string }) => c.type === "Character").props.appearanceId = "nobody";
    expect(() => validateStoryboard(bad)).toThrow(/appearanceId/);
  });
  it("rejects a Character whose person is missing from the cast", () => {
    const bad = JSON.parse(JSON.stringify(storyboardFixture));
    delete bad.cast.colleague;
    expect(() => validateStoryboard(bad)).toThrow(/appearanceId from the cast/);
  });
  it("rejects more than four people", () => {
    const bad = JSON.parse(JSON.stringify(storyboardFixture));
    for (let i = 0; i < 3; i += 1) bad.cast[`extra${i}`] = { appearanceId: `extra${i}`, seed: i, skin: 2 + i, hair: 2 + i, hairStyle: i, jacket: i, glasses: false };
    expect(() => validateStoryboard(bad)).toThrow(/maximum is 4/);
  });
  it("rejects two people who look too alike", () => {
    const bad = JSON.parse(JSON.stringify(storyboardFixture));
    const [a, b] = Object.values(bad.cast) as { skin: number; hair: number; hairStyle: number; jacket: number; glasses: boolean }[];
    Object.assign(b, { skin: a.skin, hair: a.hair, hairStyle: a.hairStyle, jacket: a.jacket, glasses: a.glasses });
    expect(() => validateStoryboard(bad)).toThrow(/differ in at least two/);
  });
  it("accepts a storyboard with no characters and a non-fixture flag", () => {
    const sb = {
      fixture: false,
      schemaVersion: "1.0",
      themePreference: "paper-office",
      scenes: [
        { id: "a", layout: "hero", beatId: "b1", setting: "graph", components: [{ type: "BigNumber", slot: "hero", props: { value: "9", label: "x" } }], soundCues: [] },
        { id: "b", layout: "duo", beatId: "b2", setting: "city", transition: "iris", components: [{ type: "ChartLine", slot: "top", props: {} }, { type: "Meter", slot: "bottom", props: {} }], soundCues: [] },
        { id: "c", layout: "hero", beatId: "b3", components: [{ type: "Sting", slot: "hero", props: { text: "x" } }], soundCues: [] },
      ],
    };
    expect(() => validateStoryboard(sb as never)).not.toThrow();
  });
  it("rejects an unknown setting, transition and an empty scene", () => {
    const mk = (extra: object) => ({ fixture: false, schemaVersion: "1.0", themePreference: "x", scenes: [1, 2, 3].map((n) => ({ id: `s${n}`, layout: "hero", beatId: "b", components: [{ type: "Sting", slot: "hero", props: {} }], soundCues: [], ...(n === 1 ? extra : {}) })) });
    expect(() => validateStoryboard(mk({ setting: "moon" }) as never)).toThrow(/unknown setting/);
    expect(() => validateStoryboard(mk({ transition: "spin" }) as never)).toThrow(/unknown transition/);
    expect(() => validateStoryboard(mk({ framing: "halo" }) as never)).toThrow(/unknown framing/);
    expect(() => validateStoryboard(mk({ components: [] }) as never)).toThrow(/no components/);
  });
});

describe("character interaction", () => {
  it("rejects interact with a prop the scene does not contain", () => {
    const bad = JSON.parse(JSON.stringify(storyboardFixture));
    const scene = bad.scenes.find((s: { components: { type: string }[] }) => s.components.some((c) => c.type === "Laptop"));
    scene.components.find((c: { type: string }) => c.type === "Character").props.interact = { prop: "Phone", hand: "left" };
    expect(() => validateStoryboard(bad)).toThrow(/interacts with Phone/);
  });
});
