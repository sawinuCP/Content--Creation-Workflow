import { describe, expect, it } from "vitest";
import { resolveMakeMode } from "./makeMode.js";

const base = { dry: false, idea: false, episodeProvided: true, scriptFixture: false, claimFlag: false, previewFlag: false };

describe("make mode", () => {
  it("automatically requires claim and preview review for a real episode", () => {
    expect(resolveMakeMode(base)).toEqual({ fixture: false, dryRun: false, requireClaimApproval: true, requirePreviewApproval: true });
  });
  it("keeps the mock fixture in dry mode", () => {
    expect(resolveMakeMode({ ...base, dry: true, scriptFixture: true })).toEqual({ fixture: true, dryRun: true, requireClaimApproval: false, requirePreviewApproval: false });
  });
  it("rejects fixture and real episodes in the wrong mode", () => {
    expect(() => resolveMakeMode({ ...base, scriptFixture: true })).toThrow(/Fixture/);
    expect(() => resolveMakeMode({ ...base, dry: true })).toThrow(/real episode/);
  });
  it("refuses an unconnected live idea route", () => {
    expect(() => resolveMakeMode({ ...base, episodeProvided: false })).toThrow(/No live idea-to-script/);
  });
});
