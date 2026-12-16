import { afterAll, describe, expect, test } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { imageTagFor, renderInputsHash } from "./renderImage";

const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

function fakeRepo(): string {
  const root = mkdtempSync(path.join(os.tmpdir(), "img "));
  dirs.push(root);
  mkdirSync(path.join(root, "packages/composition-templates/src/kit"), { recursive: true });
  mkdirSync(path.join(root, "containers/remotion-renderer/src"), { recursive: true });
  writeFileSync(path.join(root, "packages/composition-templates/src/kit/components.tsx"), "export const a = 1;");
  writeFileSync(path.join(root, "containers/remotion-renderer/Dockerfile"), "FROM x");
  return root;
}

describe("renderer image tag", () => {
  test("is stable when nothing changed", () => {
    const r = fakeRepo();
    expect(renderInputsHash(r)).toBe(renderInputsHash(r));
  });
  test("changes when a kit file changes (so an old image is never reused)", () => {
    const r = fakeRepo();
    const before = imageTagFor(renderInputsHash(r));
    writeFileSync(path.join(r, "packages/composition-templates/src/kit/components.tsx"), "export const a = 2;");
    expect(imageTagFor(renderInputsHash(r))).not.toBe(before);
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
    expect(imageTagFor("a".repeat(64))).toBe("content-workflow/remotion-renderer:4.0.548-aaaaaaaaaaaa");
  });
});

import { createHash } from "node:crypto";
import { lastRunProblems } from "./renderImage";

describe("lastRunProblems", () => {
  function withRun(content: string, over: Record<string, unknown> = {}) {
    const r = fakeRepo();
    mkdirSync(path.join(r, "out"));
    writeFileSync(path.join(r, "out", "v.mp4"), content);
    const rec = { runId: "1", builtAt: "x", video: "out/v.mp4", videoSha256: createHash("sha256").update(content).digest("hex"), kitHash: renderInputsHash(r), renderImage: "i", gitCommit: "c", gitDirty: false, ...over };
    writeFileSync(path.join(r, "out", "last-run.json"), JSON.stringify(rec));
    return r;
  }
  test("fresh run has no problems", () => {
    const r = withRun("video-bytes");
    expect(lastRunProblems(r, path.join(r, "out", "v.mp4"))).toEqual([]);
  });
  test("missing record means the video is old", () => {
    const r = fakeRepo();
    mkdirSync(path.join(r, "out"));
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
});
