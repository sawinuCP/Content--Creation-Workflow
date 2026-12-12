import { readFile } from "node:fs/promises";
import path from "node:path";
import { sha256Buffer, writeJsonAtomic, writeFileAtomic } from "@content-workflow/local-storage";
import type { ClaimApproval, ClaimDecision, ClaimLedger, FormatId, RiskFinding } from "@content-workflow/domain-schemas";
import type { FormatBook } from "./config.js";
import { claimUseGuard, finding, hasErrors } from "./guards.js";

export const CLAIM_LEDGER_REL = "claims/claim-ledger.json";
export const CLAIM_APPROVAL_REL = "claims/claim-approval.json";

/** Canonical hash of the ledger as written to disk. */
export function claimLedgerSha256(ledger: ClaimLedger): string {
  return sha256Buffer(`${JSON.stringify(ledger, null, 2)}\n`);
}

export function gate0Findings(ledger: ClaimLedger, approval: ClaimApproval | null, ledgerSha256 = claimLedgerSha256(ledger)): RiskFinding[] {
  const findings: RiskFinding[] = [];
  if (!ledger.claims.length) {
    findings.push(finding("GATE0_EMPTY", "Claim ledger has no claims.", "error"));
    return findings;
  }
  const used = ledger.claims.filter((c) => c.usedInScript !== false).map((c) => ({ claimId: c.id, text: c.text }));
  findings.push(...claimUseGuard({ scriptClaims: used, ledger, approval, ledgerSha256 }));
  for (const claim of ledger.claims) {
    if (claim.status === "unverified") {
      findings.push(finding("GATE0_UNVERIFIED", `Claim "${claim.id}" is unverified.`, "error", { claimId: claim.id }));
    }
    if (claim.kind === "statistic" && claim.sources.length === 0) {
      findings.push(finding("GATE0_STAT_SOURCE", `Statistic "${claim.id}" needs a source before gate 0.`, "error", { claimId: claim.id }));
    }
    if (claim.risk === "high" && claim.sources.length === 0) {
      findings.push(finding("GATE0_HIGH_RISK", `High-risk claim "${claim.id}" needs a source.`, "error", { claimId: claim.id }));
    }
  }
  if (approval) {
    const decided = new Set(approval.decisions.map((d) => d.claimId));
    for (const claim of ledger.claims) {
      if (!decided.has(claim.id)) {
        findings.push(finding("GATE0_UNDECIDED", `Claim "${claim.id}" has no human decision.`, "error", { claimId: claim.id }));
      }
    }
  }
  return findings;
}

export async function readClaimLedger(projectRoot: string): Promise<ClaimLedger> {
  const raw = await readFile(path.join(projectRoot, CLAIM_LEDGER_REL), "utf8");
  return JSON.parse(raw) as ClaimLedger;
}

export async function readClaimApproval(projectRoot: string): Promise<ClaimApproval | null> {
  try {
    const raw = await readFile(path.join(projectRoot, CLAIM_APPROVAL_REL), "utf8");
    return JSON.parse(raw) as ClaimApproval;
  } catch {
    return null;
  }
}

/** Write the gate 0 approval record. The workflow engine owns the state transition. */
export async function writeClaimApproval(
  projectRoot: string,
  ledger: ClaimLedger,
  decisions: ClaimDecision[],
  approvedAt = new Date().toISOString(),
): Promise<{ approval: ClaimApproval; findings: RiskFinding[]; passed: boolean }> {
  const approval: ClaimApproval = {
    schemaVersion: "1.0",
    gate: 0,
    claimLedgerSha256: claimLedgerSha256(ledger),
    approvedAt,
    approvedBy: "local-user",
    decisions,
  };
  const findings = gate0Findings(ledger, approval);
  await writeFileAtomic(path.join(projectRoot, CLAIM_LEDGER_REL), `${JSON.stringify(ledger, null, 2)}\n`);
  await writeJsonAtomic(path.join(projectRoot, CLAIM_APPROVAL_REL), approval);
  return { approval, findings, passed: !hasErrors(findings) };
}

/**
 * Pick the next format deterministically:
 * 1. never exceed the rotation limit,
 * 2. prefer the least-used format,
 * 3. break ties with the configured fallback order.
 */
export function chooseFormat(history: FormatId[], book: FormatBook): FormatId {
  const limit = book.rotation.maxSameFormatInARow;
  const candidates = (book.rotation.fallbackOrder.length ? book.rotation.fallbackOrder : (Object.keys(book.formats) as FormatId[])).filter(
    (id) => {
      let trailing = 0;
      for (let i = history.length - 1; i >= 0; i--) {
        if (history[i] !== id) break;
        trailing++;
      }
      return trailing < limit;
    },
  );
  const pool = candidates.length ? candidates : book.rotation.fallbackOrder;
  let best = pool[0];
  let bestCount = Number.POSITIVE_INFINITY;
  for (const id of pool) {
    const count = history.filter((h) => h === id).length;
    if (count < bestCount) {
      best = id;
      bestCount = count;
    }
  }
  return best;
}

export function invalidationTargets(kind: "claims" | "script" | "storyboard" | "assets" | "package"): string[] {
  switch (kind) {
    case "claims":
      return ["script", "narration", "captions", "storyboard", "assets", "manifest", "preview", "final", "qc", "package"];
    case "script":
      return ["narration", "captions", "storyboard", "manifest", "preview", "final", "qc", "package"];
    case "storyboard":
      return ["manifest", "preview", "final", "qc", "package"];
    case "assets":
      return ["manifest", "preview", "final", "qc", "package"];
    case "package":
      return [];
  }
}
