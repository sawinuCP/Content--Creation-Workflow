import path from "node:path";
import { sha256Buffer, writeFileAtomic, writeJsonAtomic } from "@content-workflow/local-storage";
import { loadProject, transitionTo } from "@content-workflow/workflow-engine";
import type { ClaimApproval, ClaimDecision, ClaimLedger, ProjectRecord, RiskFinding } from "@content-workflow/domain-schemas";
import { FIXTURE_WATERMARK, hasErrors } from "./guards.js";
import {
  CLAIM_APPROVAL_REL,
  CLAIM_LEDGER_REL,
  claimLedgerSha256,
  gate0Findings,
  readClaimLedger,
} from "./workflow.js";

export class Gate0Error extends Error {
  readonly findings: RiskFinding[];
  constructor(message: string, findings: RiskFinding[]) {
    super(message);
    this.name = "Gate0Error";
    this.findings = findings;
  }
}

export async function saveClaimLedger(projectRoot: string, ledger: ClaimLedger): Promise<string> {
  const json = `${JSON.stringify(ledger, null, 2)}\n`;
  await writeFileAtomic(path.join(projectRoot, CLAIM_LEDGER_REL), json);
  return sha256Buffer(json);
}

/**
 * Gate 0: a human approves the claim ledger before a script may be generated.
 * The ledger hash is pinned into the approval, so later edits invalidate the gate.
 */
export async function approveClaims(
  projectRoot: string,
  decisions: ClaimDecision[],
): Promise<{ record: ProjectRecord; approval: ClaimApproval; findings: RiskFinding[] }> {
  const ledger = await readClaimLedger(projectRoot);
  let record = await loadProject(projectRoot);
  if (record.projectId !== ledger.episodeId) {
    throw new Gate0Error(
      `Claim ledger episode "${ledger.episodeId}" does not match project "${record.projectId}".`,
      [{ code: "GATE0_EPISODE", severity: "error", message: "Claim ledger belongs to another project." }],
    );
  }
  if (decisions.length === 0) {
    throw new Gate0Error("Gate 0 needs at least one explicit claim decision.", [
      { code: "GATE0_NO_DECISIONS", severity: "error", message: "No human decisions were supplied." },
    ]);
  }
  // Gate 0 owns the claim phase: any pre-claims project enters CLAIMS_DRAFT first.
  if (
    record.state === "IDEA" ||
    record.state === "BRIEF_DRAFT" ||
    record.state === "BRIEF_APPROVED" ||
    record.state === "RESEARCH_READY"
  ) {
    record = await transitionTo(projectRoot, "CLAIMS_DRAFT");
  }
  if (record.state !== "CLAIMS_DRAFT") {
    throw new Gate0Error(`Gate 0 must run from CLAIMS_DRAFT, not ${record.state}.`, [
      { code: "GATE0_STATE", severity: "error", message: `Project is in ${record.state}.` },
    ]);
  }
  const approval: ClaimApproval = {
    schemaVersion: "1.0",
    gate: 0,
    claimLedgerSha256: claimLedgerSha256(ledger),
    approvedAt: new Date().toISOString(),
    approvedBy: "local-user",
    decisions,
  };
  const findings = gate0Findings(ledger, approval);
  if (hasErrors(findings)) {
    throw new Gate0Error(`Gate 0 refused: ${findings.filter((f) => f.severity === "error").map((f) => f.code).join(", ")}`, findings);
  }
  await writeFileAtomic(path.join(projectRoot, CLAIM_LEDGER_REL), `${JSON.stringify(ledger, null, 2)}\n`);
  await writeJsonAtomic(path.join(projectRoot, CLAIM_APPROVAL_REL), approval);
  const updated = await transitionTo(projectRoot, "CLAIMS_VERIFIED");
  return { record: updated, approval, findings };
}

export function fixtureWarning(record: Pick<ProjectRecord, "fixture">): string | null {
  return record.fixture ? FIXTURE_WATERMARK : null;
}
