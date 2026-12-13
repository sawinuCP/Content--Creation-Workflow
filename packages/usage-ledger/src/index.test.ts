import { describe, expect, it } from "vitest";
import { assertBudget } from "./index.js";

describe("budget gate", () => {
  it("blocks calls that would exceed the cap", () => {
    expect(() => assertBudget(0.9, 0.2, 1)).toThrow(/Budget exceeded/);
  });

  it("allows calls under the cap", () => {
    expect(() => assertBudget(0.1, 0.2, 1)).not.toThrow();
  });
});
