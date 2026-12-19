import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseRejects, recordMediaReview } from "./pixabay.js";

describe("pixabay media review log", () => {
  it("parses reject reasons and refuses vague ones", () => {
    expect(parseRejects("12:generic office, not a layoff;34:landscape loses subject")).toEqual([
      { id: 12, reason: "generic office, not a layoff" },
      { id: 34, reason: "landscape loses subject" },
    ]);
    expect(parseRejects(undefined)).toEqual([]);
    expect(() => parseRejects("12:no")).toThrow(/reject entries/);
  });
  it("merges list, reject and apply records for one scene without duplicating rejects", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "mr-"));
    recordMediaReview(dir, { scene: "s1", query: "empty desk", video: false, shortlisted: [1, 2, 3], rejected: [{ id: 1, reason: "stock handshake cliche" }] });
    const file = recordMediaReview(dir, { scene: "s1", query: "empty desk", video: false, shortlisted: [], rejected: [{ id: 1, reason: "stock handshake cliche" }, { id: 2, reason: "wrong industry shown" }], chosen: { id: 3, purpose: "empty desk matches the layoff beat" } });
    const log = JSON.parse(readFileSync(file, "utf8")) as { entries: Array<{ shortlisted: number[]; rejected: unknown[]; chosen?: { id: number } }> };
    expect(log.entries).toHaveLength(1);
    expect(log.entries[0]!.shortlisted).toEqual([1, 2, 3]);
    expect(log.entries[0]!.rejected).toHaveLength(2);
    expect(log.entries[0]!.chosen?.id).toBe(3);
  });
});
