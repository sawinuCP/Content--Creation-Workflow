import { describe, expect, it } from "vitest";
import { PROJECT_STATES, type ProjectState } from "./states.js";
import { FORWARD_TRANSITIONS, getForwardTargets } from "./transitions.js";

function reachable(from: ProjectState): Set<ProjectState> {
  const seen = new Set<ProjectState>([from]);
  const queue: ProjectState[] = [from];
  while (queue.length) {
    for (const next of getForwardTargets(queue.shift() as ProjectState)) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

describe("state graph", () => {
  const happyStates = PROJECT_STATES.filter((s) => !["NEEDS_REVISION", "FAILED", "CANCELLED"].includes(s));
  it("every working state is reachable from IDEA", () => {
    const seen = reachable("IDEA");
    expect(happyStates.filter((s) => !seen.has(s))).toEqual([]);
  });
  it("every working state can reach PACKAGED, except the sibling terminal DELIVERED", () => {
    const stuck = happyStates.filter((s) => s !== "DELIVERED" && s !== "PACKAGED" && !reachable(s).has("PACKAGED"));
    expect(stuck).toEqual([]);
  });
  it("PACKAGED and DELIVERED have no forward exits", () => {
    expect(getForwardTargets("PACKAGED")).toEqual([]);
    expect(getForwardTargets("DELIVERED")).toEqual([]);
  });
  it("transitions only name known states and have no duplicates", () => {
    const keys = FORWARD_TRANSITIONS.map((t) => `${t.from}>${t.to}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const t of FORWARD_TRANSITIONS) {
      expect(PROJECT_STATES).toContain(t.from);
      expect(PROJECT_STATES).toContain(t.to);
    }
  });
});
