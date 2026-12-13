import { describe, expect, it } from "vitest";
import { extractPdfText, isPdfBuffer } from "./pdf.js";

describe("pdf text extract", () => {
  it("reads uncompressed Tj strings from a minimal PDF", () => {
    const pdf = Buffer.from("%PDF-1.1\nBT (Hello PDF source) Tj ET\n%%EOF\n", "latin1");
    expect(isPdfBuffer(pdf)).toBe(true);
    expect(extractPdfText(pdf)).toMatch(/Hello PDF source/);
  });
});
