import { readFile } from "node:fs/promises";

export type Rgb = { r: number; g: number; b: number };

/** Average RGB of an 8-bit PNG (IHDR + IDAT via ffmpeg-written files: use raw ppm instead). */
export function averageRgbFromPpm(buf: Buffer): Rgb {
  const text = buf.toString("latin1");
  const header = text.match(/^P6\s+(\d+)\s+(\d+)\s+(\d+)\s/);
  if (!header) throw new Error("Expected P6 PPM");
  const start = header[0].length;
  const pixels = buf.subarray(start);
  let r = 0;
  let g = 0;
  let b = 0;
  const n = Math.floor(pixels.length / 3);
  for (let i = 0; i < n; i++) {
    r += pixels[i * 3];
    g += pixels[i * 3 + 1];
    b += pixels[i * 3 + 2];
  }
  return { r: r / n, g: g / n, b: b / n };
}

export async function readPpmAverage(filePath: string): Promise<Rgb> {
  return averageRgbFromPpm(await readFile(filePath));
}

export function assertPlateColor(rgb: Rgb, expected: "red" | "blue", minDelta = 8): void {
  if (expected === "red" && !(rgb.r > rgb.g + minDelta && rgb.r > rgb.b + minDelta)) {
    throw new Error(`Expected red-dominant frame, got ${JSON.stringify(rgb)}`);
  }
  if (expected === "blue" && !(rgb.b > rgb.r + minDelta && rgb.b > rgb.g + minDelta)) {
    throw new Error(`Expected blue-dominant frame, got ${JSON.stringify(rgb)}`);
  }
}
