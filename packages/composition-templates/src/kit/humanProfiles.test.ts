import { describe, expect, it } from "vitest";
import { CHARACTER_PROFILES, characterParts } from "./rig";

const base = {
  pose: "standing" as const, height: 400, skin: "#c58d6c", hair: "#3c302b",
  shirt: "#f5f1ea", jacket: "#495e64", accent: "#d9ad4d", trousers: "#26313a",
};

describe("original human profiles", () => {
  it("offers two men and two women with distinct wardrobes and hair", () => {
    expect(CHARACTER_PROFILES).toEqual(["teacher-man", "office-man", "clerk-woman", "phone-woman"]);
    const signatures = CHARACTER_PROFILES.map((profile) => {
      const parts = characterParts({ ...base, profile });
      expect(parts.find((part) => part.id === "head")?.kind).toBe("path");
      expect(parts.find((part) => part.id === "left-upper")?.kind).toBe("path");
      expect(parts.find((part) => part.id === "right-lower")?.kind).toBe("path");
      return JSON.stringify([parts.find((part) => part.id === "hair"), parts.find((part) => part.id === "torso")?.fill]);
    });
    expect(new Set(signatures).size).toBe(4);
  });
});
