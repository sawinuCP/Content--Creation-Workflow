import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { EpisodeScript, EpisodeStoryboard } from "../packages/composition-templates/src/kit/episode.js";
import { checkEpisodeProductionPlan, validateProductionPlan, type ProductionPlan } from "./productionPlan.js";

const script = { episodeId: "sample", beats: [{ id: "hook" }] } as EpisodeScript;
const storyboard = {
  look: "clean",
  scenes: [{ id: "s1", beatId: "hook", setting: "city", transition: "cut", components: [{ type: "EvidenceFocus", slot: "hero", props: {} }], actions: [{ kind: "focus", target: "hero.highlight", wordIndex: 2 }], soundCues: [] }],
} as EpisodeStoryboard;
const plan: ProductionPlan = { schemaVersion: "1.0", episodeId: "sample", audience: "mobile viewers", storyArc: "a claim is tested", scenes: [{ sceneId: "s1", beatId: "hook", purpose: "show source", emotion: "curiosity", viewerSees: "an evidence excerpt", shotSize: "detail", bindings: [{ kind: "component", target: "EvidenceFocus" }, { kind: "action", target: "hero.highlight" }] }] };

describe("production plan render contract", () => {
  it("accepts shot directions grounded in actual storyboard components and actions", () => {
    expect(() => validateProductionPlan(plan, script, storyboard)).not.toThrow();
  });
  it("rejects a claimed camera move without a media crop", () => {
    expect(() => validateProductionPlan({ ...plan, scenes: [{ ...plan.scenes[0], bindings: [{ kind: "mediaCrop" }] }] }, script, storyboard)).toThrow(/mediaCrop/);
  });
  it("requires an actual pictured subject, not just a setting or transition", () => {
    expect(() => validateProductionPlan({ ...plan, scenes: [{ ...plan.scenes[0], bindings: [{ kind: "setting", target: "city" }] }] }, script, storyboard)).toThrow(/primary pictured subject/);
  });
  it("rejects an unsupported technique rather than silently rendering nothing", () => {
    expect(() => validateProductionPlan({ ...plan, scenes: [{ ...plan.scenes[0], bindings: [{ kind: "orbitCamera" } as never] }] }, script, storyboard)).toThrow(/unknown binding/);
  });
  it("requires coverage of every storyboard scene", () => {
    expect(() => validateProductionPlan({ ...plan, scenes: [] }, script, storyboard)).toThrow(/exactly one shot/);
  });
  it("requires a production plan for a real episode but permits legacy fixtures", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "production-plan-check-"));
    try {
      expect(checkEpisodeProductionPlan(dir, { ...script, fixture: true }, storyboard)).toBe(false);
      expect(() => checkEpisodeProductionPlan(dir, { ...script, fixture: false }, storyboard)).toThrow(/needs .*production-plan/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
