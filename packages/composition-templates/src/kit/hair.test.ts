import { describe, expect, it } from "vitest";
import { hairPath } from "./rig";

describe("hairPath", () => {
  for (let i = 0; i < 8; i += 1) {
    it(`hairPath(${i}) is a non-empty string and has no NaN`, () => {
      const result = hairPath(i);
      expect(result.length).toBeGreaterThan(10);
      expect(result).not.toContain("NaN");
    });
  }

  it("all 8 hairPath strings are different from each other", () => {
    const styles = [0, 1, 2, 3, 4, 5, 6, 7];
    const paths = styles.map((s) => hairPath(s));
    for (let i = 0; i < paths.length; i += 1) {
      for (let j = i + 1; j < paths.length; j += 1) {
        expect(paths[i]).not.toBe(paths[j]);
      }
    }
  });

  it("hairPath(8) equals hairPath(0) and hairPath(-1) equals hairPath(7)", () => {
    expect(hairPath(8)).toBe(hairPath(0));
    expect(hairPath(-1)).toBe(hairPath(7));
  });
});
