import { mkdtemp, mkdir, rm, writeFile, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { Claim, ClaimApproval, ClaimLedger, ProjectRecord } from "@content-workflow/domain-schemas";
import { isAllowedForward } from "@content-workflow/domain-schemas";
import { loadProject } from "@content-workflow/workflow-engine";
import type { FormatBook } from "./config.js";
import {
  chooseFormat,
  claimLedgerSha256,
  gate0Findings,
  invalidationTargets,
  readClaimApproval,
  readClaimLedger,
  writeClaimApproval,
  CLAIM_LEDGER_REL,
} from "./workflow.js";
import { approveClaims, fixtureWarning, Gate0Error, saveClaimLedger } from "./gate0.js";
import { hasErrors } from "./guards.js";

function claim(overrides: Partial<Claim> = {}): Claim {
  return {
    id: "c1",
    text: "Hiring rose 3.2 percent.",
    kind: "statistic",
    numbers: [3.2],
    sources: [
      { sourceId: "s1", title: "Jobs report", publisher: "BLS", excerpt: "quoted", untrusted: true },
    ],
    status: "supported",
    risk: "low",
    ...overrides,
  };
}

function ledger(claims: Claim[] = [claim()]): ClaimLedger {
  return { schemaVersion: "1.0", episodeId: "e1", title: "Test", fixture: true, createdAt: "2026-01-01T00:00:00.000Z", claims };
}

function approval(ids = ["c1"], sha = "sha"): ClaimApproval {
  return {
    schemaVersion: "1.0",
    gate: 0,
    claimLedgerSha256: sha,
    approvedAt: "2026-01-01T00:00:00.000Z",
    approvedBy: "local-user",
    decisions: ids.map((claimId) => ({ claimId, decision: "approved" as const })),
  };
}

const book: FormatBook = {
  version: "1",
  default: "decoder",
  rotation: { maxSameFormatInARow: 2, fallbackOrder: ["decoder", "job_check", "translator"] },
  formats: {
    decoder: { label: "Decoder", description: "", minDurationMs: 35000, maxDurationMs: 55000, targetDurationMs: 45000, wpm: { min: 145, max: 180 }, targetScenes: { min: 5, max: 8 }, hookMaxWords: 12, requiresSourceCard: true, chartRequired: true },
    job_check: { label: "Job check", description: "", minDurationMs: 35000, maxDurationMs: 55000, targetDurationMs: 45000, wpm: { min: 145, max: 180 }, targetScenes: { min: 5, max: 8 }, hookMaxWords: 12, requiresSourceCard: true, chartRequired: false },
    translator: { label: "Translator", description: "", minDurationMs: 15000, maxDurationMs: 30000, targetDurationMs: 22000, wpm: { min: 145, max: 180 }, targetScenes: { min: 3, max: 5 }, hookMaxWords: 10, requiresSourceCard: true, chartRequired: false },
  },
};

describe("gate 0", () => {
  it("passes a complete, sourced, approved ledger", () => {
    expect(gate0Findings(ledger(), approval(), "sha")).toEqual([]);
  });
  it("fails without an approval record", () => {
    expect(gate0Findings(ledger(), null, "sha").map((f) => f.code)).toContain("CLAIM_NOT_APPROVED");
  });
  it("fails an empty ledger", () => {
    expect(gate0Findings(ledger([]), approval(), "sha").map((f) => f.code)).toContain("GATE0_EMPTY");
  });
  it("fails an unverified claim", () => {
    expect(gate0Findings(ledger([claim({ status: "unverified" })]), approval(), "sha").map((f) => f.code)).toContain(
      "GATE0_UNVERIFIED",
    );
  });
  it("fails a statistic with no source", () => {
    expect(gate0Findings(ledger([claim({ sources: [] })]), approval(), "sha").map((f) => f.code)).toContain("GATE0_STAT_SOURCE");
  });
  it("fails when every claim has no decision", () => {
    expect(gate0Findings(ledger(), approval([]), "sha").map((f) => f.code)).toContain("GATE0_UNDECIDED");
  });
  it("fails when the ledger hash changed", () => {
    expect(gate0Findings(ledger(), approval(["c1"], "old"), "new").map((f) => f.code)).toContain("CLAIM_APPROVAL_HASH");
  });
  it("fails a high-risk claim with no source", () => {
    expect(gate0Findings(ledger([claim({ risk: "high", sources: [] })]), approval(), "sha").map((f) => f.code)).toContain(
      "GATE0_HIGH_RISK",
    );
  });
});

let temp: string | undefined;
afterEach(async () => {
  if (temp) await rm(temp, { recursive: true, force: true });
  temp = undefined;
});

describe("claim ledger persistence", () => {
  it("writes the ledger and approval and reads them back", async () => {
    temp = await mkdtemp(path.join(os.tmpdir(), "v3-claims-"));
    await mkdir(path.join(temp, "claims"), { recursive: true });
    const l = ledger();
    const result = await writeClaimApproval(temp, l, [{ claimId: "c1", decision: "approved" }]);
    expect(result.passed).toBe(true);
    expect(result.approval.claimLedgerSha256).toBe(claimLedgerSha256(l));
    const [readLedger, readApproval] = await Promise.all([readClaimLedger(temp), readClaimApproval(temp)]);
    expect(readLedger.claims[0].id).toBe("c1");
    expect(readApproval?.decisions[0].claimId).toBe("c1");
    expect(CLAIM_LEDGER_REL).toBe("claims/claim-ledger.json");
  });

  it("refuses when a decision is missing", async () => {
    temp = await mkdtemp(path.join(os.tmpdir(), "v3-claims-"));
    await mkdir(path.join(temp, "claims"), { recursive: true });
    const result = await writeClaimApproval(temp, ledger(), []);
    expect(result.passed).toBe(false);
    expect(hasErrors(result.findings)).toBe(true);
  });
});

describe("format rotation", () => {
  it("defaults to the first fallback", () => {
    expect(chooseFormat([], book)).toBe("decoder");
  });
  it("avoids a third repeat", () => {
    expect(chooseFormat(["decoder", "decoder"], book)).not.toBe("decoder");
  });
  it("prefers the least-used format", () => {
    expect(chooseFormat(["decoder", "job_check", "decoder"], book)).toBe("translator");
  });
  it("uses fallback order to break ties", () => {
    expect(chooseFormat(["translator"], book)).toBe("decoder");
  });
});

describe("v3 workflow edges", () => {
  it("allows the claim path", () => {
    expect(isAllowedForward("IDEA", "CLAIMS_DRAFT")).toBe(true);
    expect(isAllowedForward("CLAIMS_DRAFT", "CLAIMS_VERIFIED")).toBe(true);
    expect(isAllowedForward("CLAIMS_VERIFIED", "SCRIPT_DRAFT")).toBe(true);
  });
  it("allows packaging after QC", () => {
    expect(isAllowedForward("QC_PASSED", "PACKAGED")).toBe(true);
  });
  it("still blocks skipping gate 0", () => {
    expect(isAllowedForward("CLAIMS_DRAFT", "SCRIPT_DRAFT")).toBe(false);
  });
  it("still allows every legacy hop", () => {
    expect(isAllowedForward("SCRIPT_DRAFT", "SCRIPT_APPROVED")).toBe(true);
    expect(isAllowedForward("PREVIEW_RENDERED", "PREVIEW_APPROVED")).toBe(true);
    expect(isAllowedForward("QC_PASSED", "DELIVERED")).toBe(true);
  });
});

describe("v3 invalidation", () => {
  it("claims invalidate the whole downstream chain", () => {
    expect(invalidationTargets("claims")).toEqual(expect.arrayContaining(["script", "narration", "storyboard", "package"]));
  });
  it("assets do not invalidate narration", () => {
    expect(invalidationTargets("assets")).not.toContain("narration");
  });
  it("package is terminal", () => {
    expect(invalidationTargets("package")).toEqual([]);
  });
});

async function projectAt(state: ProjectRecord["state"] = "CLAIMS_DRAFT", fixture = true): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), "v3-gate0-"));
  await mkdir(path.join(root, "claims"), { recursive: true });
  const now = "2026-01-01T00:00:00.000Z";
  const record: ProjectRecord = {
    schemaVersion: "1.0",
    projectId: "e1",
    title: "Test",
    state,
    createdAt: now,
    updatedAt: now,
    language: "en",
    locale: "en-US",
    factual: true,
    currentArtifacts: {},
    approvals: [],
    fixture,
  };
  await writeFile(path.join(root, "project.json"), `${JSON.stringify(record, null, 2)}\n`, "utf8");
  await writeFile(path.join(root, "project.json.bak"), `${JSON.stringify(record, null, 2)}\n`, "utf8");
  return root;
}

describe("gate 0 transition", () => {
  it("writes the approval and moves to CLAIMS_VERIFIED", async () => {
    temp = await projectAt();
    await saveClaimLedger(temp, ledger());
    const result = await approveClaims(temp, [{ claimId: "c1", decision: "approved", note: "checked BLS" }]);
    expect(result.record.state).toBe("CLAIMS_VERIFIED");
    const state = await loadProject(temp);
    expect(state.state).toBe("CLAIMS_VERIFIED");
    const raw = JSON.parse(await readFile(path.join(temp, "claims", "claim-approval.json"), "utf8")) as ClaimApproval;
    expect(raw.decisions[0].note).toBe("checked BLS");
  });

  it("refuses without explicit decisions", async () => {
    temp = await projectAt();
    await saveClaimLedger(temp, ledger());
    await expect(approveClaims(temp, [])).rejects.toBeInstanceOf(Gate0Error);
    expect((await loadProject(temp)).state).toBe("CLAIMS_DRAFT");
  });

  it("refuses an unverified claim and leaves state untouched", async () => {
    temp = await projectAt();
    await saveClaimLedger(temp, ledger([claim({ status: "unverified" })]));
    await expect(approveClaims(temp, [{ claimId: "c1", decision: "approved" }])).rejects.toBeInstanceOf(Gate0Error);
    expect((await loadProject(temp)).state).toBe("CLAIMS_DRAFT");
  });

  it("refuses a ledger from another episode", async () => {
    temp = await projectAt();
    await saveClaimLedger(temp, { ...ledger(), episodeId: "other" });
    await expect(approveClaims(temp, [{ claimId: "c1", decision: "approved" }])).rejects.toBeInstanceOf(Gate0Error);
  });

  it("exposes a visible fixture warning", () => {
    expect(fixtureWarning({ fixture: true })).toBe("FIXTURE: DO NOT PUBLISH");
    expect(fixtureWarning({ fixture: false })).toBeNull();
  });
});
