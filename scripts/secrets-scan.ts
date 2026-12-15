import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { scanText } from "./secretsScan";

const files = execFileSync("git", ["ls-files"], { encoding: "utf8" }).split(/\r?\n/).filter(Boolean);
const SKIP = /\.(png|jpe?g|gif|mp4|wav|mp3|onnx|bin|woff2?|ico|pdf|zip|lock)$/i;
let bad = 0;
for (const f of files) {
  if (SKIP.test(f) || f === "scripts/secretsScan.test.ts") continue;
  let size = 0;
  try { size = statSync(f).size; } catch { continue; }
  if (size > 1_000_000) continue;
  for (const hit of scanText(readFileSync(f, "utf8"))) {
    bad++;
    console.error(`${f}:${hit.line} ${hit.rule} ${hit.excerpt}`);
  }
}
if (bad > 0) { console.error(`secrets-scan FAILED: ${bad} finding(s)`); process.exit(1); }
console.log(`secrets-scan PASSED (${files.length} tracked files checked)`);
