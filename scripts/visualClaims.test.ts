import { describe, expect, it } from "vitest";
import type { ClaimLedger } from "@content-workflow/domain-schemas";
import type { EpisodeScript, EpisodeStoryboard } from "../packages/composition-templates/src/kit/episode.js";
import { auditVisualClaims, visibleNumbers } from "./visualClaims.js";

const script = { fixture: false, beats: [{ id: "b1", onScreenText: "≈21K cuts" }] } as EpisodeScript;
const storyboard = { scenes: [{ id: "s1", beatId: "b1", claimIds: ["c1"], components: [{ type: "BigNumber", slot: "hero", props: { value: "21,000", label: "cuts" } }] }] } as EpisodeStoryboard;
const ledger = { claims: [{ id: "c1", numbers: [21000] }] } as ClaimLedger;

describe("visual numeric claim audit", () => {
  it("normalizes compact values and matches explicit scene claims", () => {
    expect(visibleNumbers("≈21K, 1.2M and 5.6%")).toEqual([21000, 1200000, 5.6]);
    expect(auditVisualClaims(script, storyboard, ledger)).toEqual([]);
  });
  it("rejects an unmapped visible value", () => {
    const changed = structuredClone(storyboard);
    changed.scenes[0].components[0].props.value = "22K";
    expect(auditVisualClaims(script, changed, ledger).map((item) => item.value)).toEqual([22000]);
  });
  it("requires a scene claim ID and validates its existence", () => {
    const changed = structuredClone(storyboard);
    changed.scenes[0].claimIds = ["missing"];
    expect(auditVisualClaims(script, changed, ledger).map((item) => item.message)).toEqual(expect.arrayContaining([expect.stringContaining("Unknown claim ID"), expect.stringContaining("Visible number")]));
  });
  it("keeps the watermarked mock path available", () => {
    expect(auditVisualClaims({ ...script, fixture: true }, { ...storyboard, scenes: [{ ...storyboard.scenes[0], claimIds: [] }] }, ledger)).toEqual([]);
  });
});
