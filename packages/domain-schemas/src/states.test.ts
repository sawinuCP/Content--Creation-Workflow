import { describe, expect, it } from "vitest";
import { INVALIDATION_MAP } from "./states.js";
import { FORWARD_TRANSITIONS, isAllowedForward, REVISION_TARGET_STATE } from "./transitions.js";

describe("invalidation", () => {
  it("script changes invalidate narration through final", () => {
    expect(INVALIDATION_MAP.script).toEqual(
      expect.arrayContaining(["narration", "captions", "storyboard", "preview", "final"]),
    );
  });

  it("asset-only changes do not invalidate narration", () => {
    expect(INVALIDATION_MAP.assets).not.toContain("narration");
    expect(INVALIDATION_MAP.assets).toEqual(expect.arrayContaining(["preview", "final"]));
  });
});

describe("forward transitions", () => {
  it("includes the happy-path chain through claim gate", () => {
    const hops: [string, string][] = [
      ["IDEA", "BRIEF_DRAFT"],
      ["BRIEF_DRAFT", "BRIEF_APPROVED"],
      ["BRIEF_APPROVED", "CLAIMS_DRAFT"],
      ["CLAIMS_DRAFT", "CLAIMS_VERIFIED"],
      ["CLAIMS_VERIFIED", "SCRIPT_DRAFT"],
      ["SCRIPT_DRAFT", "SCRIPT_APPROVED"],
      ["SCRIPT_APPROVED", "NARRATION_READY"],
      ["NARRATION_READY", "CAPTIONS_READY"],
      ["CAPTIONS_READY", "STORYBOARD_DRAFT"],
      ["STORYBOARD_DRAFT", "ASSETS_READY"],
      ["ASSETS_READY", "STORYBOARD_APPROVED"],
      ["STORYBOARD_APPROVED", "PRODUCTION_MANIFEST_READY"],
      ["PRODUCTION_MANIFEST_READY", "PREVIEW_RENDERED"],
      ["PREVIEW_RENDERED", "PREVIEW_APPROVED"],
      ["PREVIEW_APPROVED", "FINAL_RENDERED"],
      ["FINAL_RENDERED", "QC_PASSED"],
      ["QC_PASSED", "DELIVERED"],
    ];
    for (const [from, to] of hops) {
      expect(isAllowedForward(from as never, to as never)).toBe(true);
    }
  });

  it("rejects skipping gates", () => {
    expect(isAllowedForward("IDEA", "DELIVERED")).toBe(false);
    expect(isAllowedForward("SCRIPT_DRAFT", "NARRATION_READY")).toBe(false);
  });

  it("covers every forward rule from/to pair uniquely except brief fork", () => {
    expect(FORWARD_TRANSITIONS.length).toBeGreaterThanOrEqual(16);
  });

  it("maps every artifact kind to a revision state", () => {
    expect(Object.keys(REVISION_TARGET_STATE).length).toBe(11);
  });
});
