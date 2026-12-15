import { claimsPageHtml } from "./claimsPage";
import { episodeDirFromArgv } from "./episodeArgs";
import path from "node:path";
import fs from "node:fs";

const episodeDir = episodeDirFromArgv(process.argv, process.cwd());
const claimsPath = path.join(episodeDir, "claims.json");
const raw = fs.readFileSync(claimsPath, "utf-8");
const ledger = JSON.parse(raw);
const opts = { episodeDir };
const html = claimsPageHtml(ledger as { fixture: boolean; claims: any[] }, opts);
const outDir = path.join(episodeDir, "..", "review");
const outPath = path.join(outDir, "claims.html");

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, html, "utf-8");
console.log(outPath);