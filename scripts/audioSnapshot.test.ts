import { afterEach, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { snapshotEpisodeAudio } from "./audioSnapshot.js";

const made: string[] = [];
afterEach(() => { for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true }); });
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

it("keeps alternating episodes' narration and mixes independent", () => {
  const root = mkdtempSync(path.join(process.cwd(), "out", "audio-snapshot-"));
  made.push(root);
  const out = path.join(root, "out");
  mkdirSync(path.join(out, "segments"), { recursive: true });
  const prepare = (id: string) => {
    writeFileSync(path.join(out, "narration-seg.wav"), `voice ${id}`);
    writeFileSync(path.join(out, "mix-final.wav"), `mix ${id}`);
    writeFileSync(path.join(out, "segments", "manifest.json"), JSON.stringify({ episodeId: id, scriptSha256: `script-${id}` }));
    writeFileSync(path.join(out, "mix-input.json"), JSON.stringify({ episodeId: id, scriptSha256: `script-${id}`, narrationSha256: sha(`voice ${id}`), mixSha256: sha(`mix ${id}`) }));
  };
  prepare("one");
  const one = snapshotEpisodeAudio(root, "one", "script-one");
  prepare("two");
  const two = snapshotEpisodeAudio(root, "two", "script-two");
  expect(readFileSync(one.narration, "utf8")).toBe("voice one");
  expect(readFileSync(one.mix, "utf8")).toBe("mix one");
  expect(readFileSync(two.narration, "utf8")).toBe("voice two");
  expect(() => snapshotEpisodeAudio(root, "one", "script-one")).toThrow(/do not match/);
});
