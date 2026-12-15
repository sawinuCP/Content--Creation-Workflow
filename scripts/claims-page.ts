import { claimsPageHtml, type Ledger } from "./claimsPage";
import { episodeDirFromArgv } from "./episodeArgs";
import path from "node:path";
import fs from "node:fs";

const root = process.cwd();
const episodeDir = episodeDirFromArgv(process.argv.slice(2), root);
const claimsPath = path.join(episodeDir, "claims.json");
const raw = fs.readFileSync(claimsPath, "utf-8");
const ledger = JSON.parse(raw);
const opts = { episodeDir };
const html = claimsPageHtml(ledger as Ledger, opts);
const outDir = path.join(root, "review");
const outPath = path.join(outDir, "claims.html");

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, html, "utf-8");
console.log(outPath);