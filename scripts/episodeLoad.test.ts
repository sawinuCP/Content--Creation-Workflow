import { afterAll, describe, expect, test } from "vitest";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadEpisodeFixtures, spokenSha256, StaleTimingError } from "../packages/composition-templates/src/kit/episodeLoad";

const made: string[] = [];
afterAll(() => made.forEach((d) => rmSync(d, { recursive: true, force: true })));

function sandbox() {
  const root = mkdtempSync(path.join(os.tmpdir(), "ep-load "));
  made.push(root);
  const dir = path.join(root, "episode");
  cpSync("tests/fixtures/episode-d", dir, { recursive: true });
  mkdirSync(path.join(root, "out"));
  return { root, dir };
}

describe("loadEpisodeFixtures timing choice", () => {
  test("uses the episode's own timing.json when nothing was generated", () => {
    const { root, dir } = sandbox();
    expect(loadEpisodeFixtures(root, dir).timingSource).toMatch(/timing\.json$/);
  });

  test("uses generated timing only when it matches the current spoken text", () => {
    const { root, dir } = sandbox();
    const fx = loadEpisodeFixtures(root, dir);
    const t = { ...JSON.parse(readFileSync(path.join(dir, "timing.json"), "utf8")), scriptSha256: spokenSha256(fx.script) };
    writeFileSync(path.join(root, "out", `timing-${fx.script.episodeId}.json`), JSON.stringify(t));
    expect(loadEpisodeFixtures(root, dir).timingSource).toMatch(/timing-episode-d-fixture\.json$/);
  });

  test("a generated timing for an older script is refused, not silently replaced", () => {
    const { root, dir } = sandbox();
    const t = { ...JSON.parse(readFileSync(path.join(dir, "timing.json"), "utf8")), scriptSha256: "0".repeat(64) };
    writeFileSync(path.join(root, "out", "timing-episode-d-fixture.json"), JSON.stringify(t));
    expect(() => loadEpisodeFixtures(root, dir)).toThrow(StaleTimingError);
  });

  test("a generated timing with no hash (old format) is refused", () => {
    const { root, dir } = sandbox();
    writeFileSync(path.join(root, "out", "timing-episode-d-fixture.json"), readFileSync(path.join(dir, "timing.json")));
    expect(() => loadEpisodeFixtures(root, dir)).toThrow(/different version/);
  });

  test("a directed script cannot reuse undirected fixture timing", () => {
    const { root, dir } = sandbox();
    const scriptPath = path.join(dir, "script.json");
    const script = JSON.parse(readFileSync(scriptPath, "utf8"));
    script.narrationDirection = { voice: "af_sarah", sentences: Array.from({ length: 10 }, () => ({ speed: 1, pauseAfterMs: 180 })) };
    writeFileSync(scriptPath, JSON.stringify(script));
    expect(() => loadEpisodeFixtures(root, dir)).toThrow(/predates the current narration direction/);
  });

  test("missing timing everywhere is an error with the fix commands", () => {
    const { root, dir } = sandbox();
    rmSync(path.join(dir, "timing.json"));
    expect(() => loadEpisodeFixtures(root, dir)).toThrow(/prepare-narration/);
  });
});
