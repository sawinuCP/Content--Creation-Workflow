import * as fs from "node:fs";
import { resolve } from "node:path";

const REPO = resolve(".");
const TRACKER_JSON = resolve(REPO, "docs", "MASTER_TRACKER.json");

interface Row {
  id: string;
  task: string;
  status: string;
  evidence?: string;
  owner: string;
  effort: string;
  depends_on: string[];
}

const VALID_STATUSES = new Set([
  "DONE_VERIFIED",
  "REPORTED_DONE",
  "PARTIAL",
  "NOT_STARTED",
  "PARKED_API",
  "BLOCKED_USER",
  "DEFERRED",
  "DROPPED",
  "EXTRA",
  "NS",
  "PT",
  "RD",
  "verify",
  "PA",
  "BU",
  "DF",
]);

function loadTracker(): Row[] {
  const raw = fs.readFileSync(TRACKER_JSON, "utf8");
  const obj = JSON.parse(raw);
  const phases = obj.phases || [];
  const rows: Row[] = [];
  for (const phase of phases) {
    if (phase.rows && Array.isArray(phase.rows)) {
      for (const row of phase.rows) {
        rows.push({
          id: row.id,
          task: row.task,
          status: row.status,
          evidence: row.evidence,
          owner: row.owner,
          effort: row.effort,
          depends_on: row.depends_on || [],
        });
      }
    }
  }
  return rows;
}

function statusIsValid(s: string): boolean {
  return VALID_STATUSES.has(s);
}

function idIsUnique(rows: Row[]): boolean {
  const ids = rows.map((r) => r.id);
  const set = new Set(ids);
  return set.size === ids.length;
}

function evidenceRequired(status: string): boolean {
  return status === "DONE_VERIFIED";
}

function checkRows(rows: Row[]): { pass: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!idIsUnique(rows)) {
    errors.push("Duplicate row IDs found.");
  }

  for (const row of rows) {
    if (!statusIsValid(row.status)) {
      errors.push(`Invalid status "${row.status}" for row ${row.id}: ${row.task}`);
    }
  }

  for (const row of rows) {
    if (evidenceRequired(row.status) && (!row.evidence || row.evidence.trim() === "")) {
      errors.push(`Row ${row.id} status DONE_VERIFIED but no evidence provided: ${row.task}`);
    }
  }

  for (const row of rows) {
    if (row.status === "PARKED_API" && (!row.evidence || !row.evidence.includes("unparks_when"))) {
      errors.push(`Row ${row.id} is PARKED_API but evidence does not contain "unparks_when": ${row.task}`);
    }
  }

  for (const row of rows) {
    if (!row.id || !row.task || !row.status || !row.owner || !row.effort) {
      errors.push(`Row ${row.id ?? "<missing-id>"} missing required field (id/task/status/owner/effort).`);
    }
  }

  return { pass: errors.length === 0, errors };
}

function main() {
  const rows = loadTracker();
  const { pass, errors } = checkRows(rows);

  if (pass) {
    console.log("✓ tracker:check PASSED");
    console.log(`  ${rows.length} rows validated; all IDs unique; statuses valid; evidence where required.`);
    process.exit(0);
  } else {
    console.error("✗ tracker:check FAILED");
    console.error(`  ${errors.length} error(s) found:`);
    for (const e of errors) {
      console.error(`    - ${e}`);
    }
    const statusCounts: Record<string, number> = {};
    for (const r of rows) {
      statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
    }
    console.error(`  Status counts: ${JSON.stringify(statusCounts)}`);
    process.exit(1);
  }
}

main();
