import { afterAll, describe, expect, test } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { imageMatchesKit, imageTagFor, renderInputsHash } from "./renderImage";

const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

function fakeRepo(): string {
  const root = mkdtempSync(path.join(os.tmpdir(), "img "));
  dirs.push(root);
  mkdirSync(path.join(root, "packages/composition-templates/src/kit"), { recursive: true });
  mkdirSync(path.join(root, "containers/remotion-renderer/src"), { recursive: true });
  writeFileSync(path.join(root, "packages/composition-templates/src/kit/components.tsx"), "export const a = 1;");
  writeFileSync(path.join(root, "containers/remotion-renderer/Dockerfile"), "FROM x");
  // A minimal episode fixture so episodeInputsHash has something real to hash.
  const episode = path.join(root, "tests", "fixtures", "episode-d");
  mkdirSync(episode, { recursive: true });
  writeFileSync(path.join(episode, "script.json"), JSON.stringify({ episodeId: "e", fps: 30, beats: [{ spokenText: "hi" }] }));
  writeFileSync(path.join(episode, "storyboard.json"), JSON.stringify({ cast: {}, scenes: [] }));
  writeFileSync(path.join(episode, "claims.json"), JSON.stringify({ claims: [] }));
  writeFileSync(path.join(episode, "timing.json"), JSON.stringify({ durationSec: 1, words: [] }));
  mkdirSync(path.join(root, "config", "themes"), { recursive: true });
  writeFileSync(path.join(root, "config", "themes", "paper-office.json"), JSON.stringify({ paper: "#ffffff" }));
  mkdirSync(path.join(root, "out", "audio", "e"), { recursive: true });
  writeFileSync(path.join(root, "out", "audio", "e", "narration.wav"), "voice");
  writeFileSync(path.join(root, "out", "audio", "e", "mix.wav"), "mix");
  return root;
}

describe("renderer image tag", () => {
  test("is stable when nothing changed", () => {
    const r = fakeRepo();
    expect(renderInputsHash(r)).toBe(renderInputsHash(r));
  });
  test("keeps one tag but changes the kit hash when renderer code changes", () => {
    const r = fakeRepo();
    const before = renderInputsHash(r);
    writeFileSync(path.join(r, "packages/composition-templates/src/kit/components.tsx"), "export const a = 2;");
    const after = renderInputsHash(r);
    expect(after).not.toBe(before);
    expect(imageTagFor(after)).toBe(imageTagFor(before));
    expect(imageMatchesKit(before, after)).toBe(false);
  });
  test("changes when a new kit file is added", () => {
    const r = fakeRepo();
    const before = renderInputsHash(r);
    writeFileSync(path.join(r, "packages/composition-templates/src/kit/new.ts"), "export {};");
    expect(renderInputsHash(r)).not.toBe(before);
  });
  test("ignores test files", () => {
    const r = fakeRepo();
    const before = renderInputsHash(r);
    writeFileSync(path.join(r, "packages/composition-templates/src/kit/x.test.ts"), "test");
    expect(renderInputsHash(r)).toBe(before);
  });
  test("tag keeps the pinned Remotion version", () => {
    expect(imageTagFor("a".repeat(64))).toBe("content-workflow/remotion-renderer:4.0.548-local");
  });
});

import { createHash } from "node:crypto";
import { episodeInputsHash, lastRunProblems, runRecordPath } from "./renderImage";

const EPISODE = "tests/fixtures/episode-d";

describe("lastRunProblems", () => {
  function withRun(content: string, over: Record<string, unknown> = {}) {
    const r = fakeRepo();
    mkdirSync(path.join(r, "out"), { recursive: true });
    writeFileSync(path.join(r, "out", "v.mp4"), content);
    const rec = {
      runId: "1",
      builtAt: "x",
      video: "out/v.mp4",
      videoSha256: createHash("sha256").update(content).digest("hex"),
      kitHash: renderInputsHash(r),
      renderImage: "i",
      gitCommit: "c",
      gitDirty: false,
      theme: "paper-office",
      episodeDir: EPISODE,
      inputsSha256: episodeInputsHash(r, EPISODE, "paper-office"),
      audioScoped: true,
      ...over,
    };
    writeFileSync(path.join(r, "out", "last-run.json"), JSON.stringify(rec));
    return r;
  }
  test("fresh run has no problems", () => {
    const r = withRun("video-bytes");
    expect(lastRunProblems(r, path.join(r, "out", "v.mp4"))).toEqual([]);
  });
  test("an earlier episode uses its own run record after a later render", () => {
    const r = withRun("first-video");
    const first = path.join(r, "out", "v.mp4");
    const scoped = runRecordPath(r, first);
    mkdirSync(path.dirname(scoped), { recursive: true });
    writeFileSync(scoped, readFileSync(path.join(r, "out", "last-run.json")));
    writeFileSync(path.join(r, "out", "last-run.json"), JSON.stringify({ videoSha256: "newest episode" }));
    expect(lastRunProblems(r, first)).toEqual([]);
  });
  test("missing record means the video is old", () => {
    const r = fakeRepo();
    mkdirSync(path.join(r, "out"), { recursive: true });
    writeFileSync(path.join(r, "out", "v.mp4"), "x");
    expect(lastRunProblems(r, path.join(r, "out", "v.mp4"))[0]).toMatch(/OLD/);
  });
  test("kit changed after render is flagged", () => {
    const r = withRun("video-bytes");
    writeFileSync(path.join(r, "packages/composition-templates/src/kit/components.tsx"), "export const a = 9;");
    expect(lastRunProblems(r, path.join(r, "out", "v.mp4")).join(" ")).toMatch(/OLD/);
  });
  test("replaced video file is flagged", () => {
    const r = withRun("video-bytes");
    writeFileSync(path.join(r, "out", "v.mp4"), "something else");
    expect(lastRunProblems(r, path.join(r, "out", "v.mp4")).join(" ")).toMatch(/not the one/);
  });
  test("storyboard changed after render is flagged (no silent --skip-render reuse)", () => {
    const r = withRun("video-bytes");
    writeFileSync(path.join(r, EPISODE, "storyboard.json"), JSON.stringify({ cast: {}, scenes: [{ id: "new" }] }));
    expect(lastRunProblems(r, path.join(r, "out", "v.mp4")).join(" ")).toMatch(/storyboard.*OLD/);
  });
  test("narration or mix changed after render is flagged", () => {
    const narration = withRun("video-bytes");
    writeFileSync(path.join(narration, "out", "audio", "e", "narration.wav"), "new narration");
    expect(lastRunProblems(narration, path.join(narration, "out", "v.mp4")).join(" ")).toMatch(/narration.*OLD/);

    const mix = withRun("video-bytes");
    writeFileSync(path.join(mix, "out", "audio", "e", "mix.wav"), "new mix");
    expect(lastRunProblems(mix, path.join(mix, "out", "v.mp4")).join(" ")).toMatch(/mix.*OLD/);
  });
  test("a record that predates input tracking cannot prove freshness", () => {
    const r = withRun("video-bytes", { episodeDir: undefined, inputsSha256: undefined });
    expect(lastRunProblems(r, path.join(r, "out", "v.mp4")).join(" ")).toMatch(/cannot be proven/);
  });
});
