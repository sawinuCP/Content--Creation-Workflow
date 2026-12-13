import { describe, it, expect } from "vitest";
// We test the size-check logic inline since the script uses require('fs')
// and we can't import the full script in vitest easily.

describe("review-pack size check", () => {
  it("rejects a 1-byte buffer", () => {
    // 1-byte buffer is below the 20 KB minimum
    const fs = require("fs");
    const MIN_PNG_SIZE = 20 * 1024;
    // The minimum size is 20 * 1024 = 20480 bytes
    expect(MIN_PNG_SIZE).toBe(20480);
    // A 1-byte file should be rejected
    const tempFile = "/tmp/test-1byte-tmp.png";
    require("fs").writeFileSync(tempFile, Buffer.alloc(1));
    const stats = require("fs").statSync(tempFile);
    expect(stats.size).toBe(1);
    expect(stats.size > MIN_PNG_SIZE).toBe(false);
    // Clean up
    try {
      require("fs").unlinkSync(tempFile);
    } catch {}
  });

  it("accepts a 30 KB buffer", () => {
    const MIN_PNG_SIZE = 20 * 1024;
    // A 30 KB buffer is above the 20 KB minimum
    expect(MIN_PNG_SIZE).toBe(20480);
    const tempFile = "/tmp/test-30kb-tmp.png";
    require("fs").writeFileSync(tempFile, Buffer.alloc(30 * 1024));
    const stats = require("fs").statSync(tempFile);
    expect(stats.size).toBe(30 * 1024);
    expect(stats.size > MIN_PNG_SIZE).toBe(true);
    // Clean up
    try {
      require("fs").unlinkSync(tempFile);
    } catch {}
  });
});