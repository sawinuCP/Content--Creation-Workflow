/**
 * Step 1 honesty check: the final-render row says PARTIAL, the timing label is
 * self-measured, and the final artifacts are still absent.
 */
import { existsSync, readFileSync } from "node:fs";

const timing = JSON.parse(readFileSync("out/timing-episode-d-fixture.json", "utf8")) as {
  accuracyBasis?: string;
};
const tracker = JSON.parse(readFileSync("docs/MASTER_TRACKER.json", "utf8")) as {
  phases: Array<{ rows: Array<{ id: string; status: string; evidence?: string }> }>;
};
const row = tracker.phases.flatMap((phase) => phase.rows).find((candidate) => candidate.id === "14.08");
if (!row) throw new Error("tracker row 14.08 missing");

console.log(`timing.accuracyBasis=${timing.accuracyBasis ?? "MISSING"}`);
console.log(`14.08.status=${row.status}`);
console.log(`14.08.evidence=${row.evidence ?? ""}`);
console.log(`out/final-episode-d.mp4 exists=${existsSync("out/final-episode-d.mp4")}`);
console.log(`out/contact-sheet.png exists=${existsSync("out/contact-sheet.png")}`);
console.log(`out/motion-strip.png exists=${existsSync("out/motion-strip.png")}`);
const pass =
  timing.accuracyBasis === "self-measured (same energy signal)" &&
  row.status === "PARTIAL" &&
  !existsSync("out/final-episode-d.mp4");
console.log(`PASS=${pass}`);
process.exit(pass ? 0 : 1);
