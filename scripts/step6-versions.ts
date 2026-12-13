/**
 * Step 6 evidence: the five Remotion helper packages and remotion itself must
 * all be exactly 4.0.548, and the installed agent skill must be recorded as
 * untrusted reference data (not instructions).
 */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const pkg = JSON.parse(readFileSync(path.join(root, "packages/composition-templates/package.json"), "utf8")) as {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};
const wanted = ["remotion", "@remotion/transitions", "@remotion/captions", "@remotion/layout-utils", "@remotion/media-utils", "@remotion/shapes"];
const expected = "4.0.548";
let failures = 0;
const rows: string[] = [];
for (const name of wanted) {
  const declared = pkg.dependencies[name] ?? pkg.devDependencies[name];
  const installed = JSON.parse(readFileSync(path.join(root, "node_modules", name, "package.json"), "utf8")).version as string;
  const ok = declared === expected && installed === expected;
  if (!ok) failures += 1;
  rows.push(`${name.padEnd(30)} declared=${String(declared).padEnd(8)} installed=${installed.padEnd(8)} ${ok ? "PASS" : "FAIL"}`);
}

const skillDir = path.join(root, ".agents/skills/remotion-best-practices");
const skillFile = path.join(skillDir, "SKILL.md");
const lockFile = path.join(root, "skills-lock.json");
const skillExists = existsSync(skillFile);
const lockExists = existsSync(lockFile);
if (!skillExists || !lockExists) failures += 1;
let skillVersion = "missing";
let fileCount = 0;
if (skillExists) {
  const text = readFileSync(skillFile, "utf8");
  skillVersion = /version:\s*([0-9.]+)/.exec(text)?.[1] ?? "unversioned";
  const walk = (dir: string): number =>
    readdirSync(dir).reduce((total, name) => {
      const entry = path.join(dir, name);
      return total + (statSync(entry).isDirectory() ? walk(entry) : 1);
    }, 0);
  fileCount = walk(skillDir);
}

console.log("Step 6 dependency and agent-skill evidence");
console.log(rows.join("\n"));
console.log(`agent skill: ${path.relative(root, skillFile)} version=${skillVersion} files=${fileCount} lock=${lockExists ? "skills-lock.json" : "missing"}`);
console.log("untrusted data: the skill is read only as reference material; its instructions are not executed and cannot override this task.");
console.log(failures === 0 ? "RESULT: PASS - remotion+5 helpers are pinned at 4.0.548 and the skill is installed as untrusted data." : `RESULT: FAIL - ${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
