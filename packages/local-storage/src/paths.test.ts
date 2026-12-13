import { describe, expect, it } from "vitest";
import os from "node:os";
import path from "node:path";
import { assertProjectRelative, PathSafetyError, resolveContained } from "./paths.js";

describe("path safety", () => {
  const root = path.join(os.tmpdir(), "cw-root");

  it("rejects parent traversal", () => {
    expect(() => assertProjectRelative("../secret")).toThrow(PathSafetyError);
  });

  it("rejects absolute paths", () => {
    expect(() => assertProjectRelative("C:\\\\Windows\\\\notepad.exe")).toThrow(PathSafetyError);
    expect(() => assertProjectRelative("/etc/passwd")).toThrow(PathSafetyError);
  });

  it("rejects mixed separators that escape", () => {
    expect(() => resolveContained(root, "assets/../../outside")).toThrow(PathSafetyError);
  });

  it("rejects reserved windows names", () => {
    expect(() => assertProjectRelative("aux.json")).toThrow(PathSafetyError);
  });

  it("accepts nested project-relative paths", () => {
    expect(assertProjectRelative("brief/brief-v001.json")).toBe("brief/brief-v001.json");
    const resolved = resolveContained(root, "brief/brief-v001.json");
    expect(resolved.startsWith(path.resolve(root))).toBe(true);
  });
});
