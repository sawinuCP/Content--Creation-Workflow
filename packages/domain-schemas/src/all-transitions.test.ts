import { describe, expect, it } from "vitest";
import { PROJECT_STATES, type ProjectState } from "./states.js";
import { FORWARD_TRANSITIONS, getForwardTargets, isAllowedForward } from "./transitions.js";

const ALLOWED = new Set(FORWARD_TRANSITIONS.map((t) => `${t.from}->${t.to}`));

describe("complete transition table", () => {
  it("enumerates allowed and forbidden hops for every state", () => {
    for (const from of PROJECT_STATES) {
      for (const to of PROJECT_STATES) {
        const allowed = ALLOWED.has(`${from}->${to}`);
        expect(isAllowedForward(from, to), `${from} -> ${to}`).toBe(allowed);
      }
    }
  });

  it("does not allow self-transitions as forward edges", () => {
    for (const state of PROJECT_STATES) {
      expect(isAllowedForward(state, state)).toBe(false);
    }
  });

  it("lists CLAIMS_DRAFT as the forward fork from BRIEF_APPROVED", () => {
    const targets = getForwardTargets("BRIEF_APPROVED" as ProjectState);
    expect(targets).toEqual(expect.arrayContaining(["CLAIMS_DRAFT"]));
  });
});
