import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EPISODE_COMPONENT_NAMES } from "../packages/composition-templates/src/kit/episode.js";

describe("Episode D capability registry", () => {
  it("only labels wired components as supported", () => {
    const registry = JSON.parse(readFileSync("config/episode-capabilities.json", "utf8")) as { capabilities: Array<{ id: string; status: string; component?: string }> };
    expect(new Set(registry.capabilities.map((item) => item.id)).size).toBe(registry.capabilities.length);
    for (const item of registry.capabilities) {
      if (item.component) {
        expect(["supported", "supported-with-assets"]).toContain(item.status);
        expect(EPISODE_COMPONENT_NAMES).toContain(item.component);
      }
    }
  });
});
