export const MIN_PNG_BYTES = 20 * 1024;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];

/** A still is valid only if it is a real PNG of a plausible size. */
export function isValidStill(bytes: Uint8Array): boolean {
  if (bytes.length < MIN_PNG_BYTES) return false;
  return PNG_MAGIC.every((b, i) => bytes[i] === b);
}

export function reviewHtml(seconds: number[], videoHref: string): string {
  const figures = seconds
    .map((s) => `<figure><img src="still-${String(s).padStart(2, "0")}s.png" width="270"><figcaption>${s}s</figcaption></figure>`)
    .join("\n");
  return `<!doctype html><meta charset="utf-8"><title>Episode D review</title>
<body style="font-family:sans-serif;background:#222;color:#eee">
<h1>Episode D review</h1>
<p>Final video with sound: <a href="${videoHref}" style="color:#8cf">final-episode-d.mp4</a></p>
<div style="display:flex;flex-wrap:wrap;gap:12px">
${figures}
</div></body>`;
}
