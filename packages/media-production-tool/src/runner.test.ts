import { describe, expect, it } from "vitest";
import { assertSafeArg, ProcessRunnerError } from "./runner.js";

describe("process runner safety", () => {
  it("rejects shell metacharacters and absolute model-style paths never get a shell", () => {
    expect(() => assertSafeArg("ffmpeg")).not.toThrow();
    expect(() => assertSafeArg("C:\\ffmpeg\\bin\\ffmpeg.exe")).not.toThrow();
    expect(() => assertSafeArg("rm -rf /; cat /etc/passwd")).toThrow(ProcessRunnerError);
    expect(() => assertSafeArg("file && calc")).toThrow(ProcessRunnerError);
    expect(() => assertSafeArg("$(whoami)")).toThrow(ProcessRunnerError);
  });
});
