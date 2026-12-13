import { inflateSync } from "node:zlib";

export function isPdfBuffer(buf: Buffer): boolean {
  return buf.subarray(0, 5).toString("latin1") === "%PDF-";
}

export function extractPdfText(buf: Buffer): string {
  if (!isPdfBuffer(buf)) throw new Error("Not a PDF");
  const latin = buf.toString("latin1");
  const chunks: string[] = [];
  for (const m of latin.matchAll(/\((?:\\.|[^\\)]){1,400}\)\s*Tj/g)) {
    chunks.push(unescapePdfString(m[0].replace(/\)\s*Tj$/, "").slice(1)));
  }
  const streamRe = /stream\r?\n([\s\S]*?)endstream/g;
  let sm: RegExpExecArray | null;
  while ((sm = streamRe.exec(latin))) {
    const payload = Buffer.from(sm[1], "latin1");
    let decoded = payload;
    try {
      decoded = inflateSync(payload);
    } catch {
      decoded = payload;
    }
    const inner = decoded.toString("latin1");
    for (const m of inner.matchAll(/\((?:\\.|[^\\)]){1,400}\)\s*Tj/g)) {
      chunks.push(unescapePdfString(m[0].replace(/\)\s*Tj$/, "").slice(1)));
    }
  }
  const text = chunks.join(" ").replace(/\s+/g, " ").trim();
  if (!text) throw new Error("PDF contained no extractable text");
  return text;
}

function unescapePdfString(s: string): string {
  return s
    .replaceAll("\\n", "\n")
    .replaceAll("\\r", "\r")
    .replaceAll("\\t", "\t")
    .replaceAll("\\(", "(")
    .replaceAll("\\)", ")")
    .replaceAll("\\\\", "\\");
}
