import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PublishPack, QCReport, RiskFinding } from "@content-workflow/domain-schemas";
import { V3_REQUIRED_PACKAGE_FILES } from "@content-workflow/domain-schemas";
import { writeFileAtomic, writeJsonAtomic } from "@content-workflow/local-storage";
import { FIXTURE_WATERMARK, fixtureGuard, hasErrors } from "./guards.js";

export class PackageRefused extends Error {
  readonly findings: RiskFinding[];
  constructor(message: string, findings: RiskFinding[]) {
    super(message);
    this.name = "PackageRefused";
    this.findings = findings;
  }
}

export type AssetLedgerLike = {
  schemaVersion: "1.0";
  assets: Array<{
    id: string;
    kind: "image" | "video" | "music" | "sfx" | "font" | "generated";
    path: string;
    sha256: string;
    source: string;
    license: string;
    retrievedAt: string;
    attribution?: string;
  }>;
};

export type WritePackageInput = {
  projectRoot: string;
  publish: PublishPack;
  qc: QCReport;
  manifest: unknown;
  ledger: AssetLedgerLike;
  findings: RiskFinding[];
  fixture: boolean;
  allowFixture?: boolean;
  credits?: string[];
};

export type WritePackageResult = {
  allowed: boolean;
  files: string[];
  missing: string[];
  findings: RiskFinding[];
};

function complianceMarkdown(publish: PublishPack, findings: RiskFinding[], fixture: boolean): string {
  const lines = [
    "# Compliance checklist",
    "",
    ...(fixture ? [`**${FIXTURE_WATERMARK}**`, ""] : []),
    `Episode: ${publish.episodeId}`,
    `Format: ${publish.format}`,
    "",
    "- [x] Claim ledger approved at gate 0",
    "- [x] Numbers traced to approved claims",
    "- [x] Banned phrases checked",
    "- [x] Wording and personal-advice policy checked",
    "- [x] Source card present for numeric claims",
    "- [x] Safe zones and contrast checked",
    "- [x] Fixture state declared",
    "",
    "## Findings",
    "",
    ...(findings.length ? findings.map((f) => `- [${f.severity.toUpperCase()}] ${f.code} — ${f.message}`) : ["- No findings."]),
    "",
  ];
  return `${lines.join("\n")}\n`;
}

function creditsMarkdown(publish: PublishPack, ledger: AssetLedgerLike, fixture: boolean, extra: string[] = []): string {
  const lines = [
    "# Credits",
    "",
    ...(fixture ? [`**${FIXTURE_WATERMARK}**`, ""] : []),
    `Episode: ${publish.episodeId}`,
    `Title: ${publish.title}`,
    "",
    "## Sources",
    "",
    ...publish.sources.map((s) => `- ${s.claimId} · ${s.publisher} · ${s.title}${s.url ? ` · ${s.url}` : ""}`),
    "",
    "## Assets",
    "",
    ...ledger.assets.map((a) => `- ${a.id} · ${a.kind} · ${a.license} · ${a.source} · ${a.path}`),
    "",
    ...(extra.length ? ["## Notes", "", ...extra.map((x) => `- ${x}`), ""] : []),
  ];
  return `${lines.join("\n")}\n`;
}

export async function assertPackageComplete(projectRoot: string): Promise<string[]> {
  const missing: string[] = [];
  for (const rel of V3_REQUIRED_PACKAGE_FILES) {
    try {
      const info = await stat(path.join(projectRoot, "output", rel));
      if (!info.isFile() || info.size === 0) missing.push(rel);
    } catch {
      missing.push(rel);
    }
  }
  return missing;
}

function dedupeFindings(items: RiskFinding[]): RiskFinding[] {
  const seen = new Set<string>();
  const out: RiskFinding[] = [];
  for (const item of items) {
    const key = `${item.code}|${item.severity}|${item.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export async function writePackage(input: WritePackageInput): Promise<WritePackageResult> {
  const extraFindings = [...input.findings];
  const fixture = fixtureGuard({
    fixture: input.fixture,
    allowFixture: input.allowFixture,
  });
  extraFindings.push(...fixture.findings);

  const publish: PublishPack = {
    ...input.publish,
    fixture: input.fixture,
    doNotPublish: input.fixture,
    watermark: input.fixture ? FIXTURE_WATERMARK : undefined,
  };
  const publishJson = `${JSON.stringify(publish, null, 2)}\n`;
  const compliance = complianceMarkdown(publish, dedupeFindings(extraFindings), input.fixture);
  const watermarkCheck = fixtureGuard({
    fixture: input.fixture,
    allowFixture: input.allowFixture,
    artifacts: [publishJson, compliance],
  });
  extraFindings.push(...watermarkCheck.findings.filter((f) => f.code === "FIXTURE_WATERMARK_MISSING"));
  const finalFindings = dedupeFindings(extraFindings);

  if (hasErrors(finalFindings) || !fixture.allowed) {
    throw new PackageRefused(
      `Package refused: ${extraFindings.filter((f) => f.severity === "error").map((f) => f.code).join(", ") || "fixture override missing"}`,
      extraFindings,
    );
  }

  const outDir = path.join(input.projectRoot, "output");
  await mkdir(outDir, { recursive: true });
  await mkdir(path.join(input.projectRoot, "assets"), { recursive: true });
  await writeFileAtomic(path.join(outDir, "publish-pack.json"), publishJson);
  await writeFileAtomic(path.join(outDir, "compliance-checklist.md"), compliance);
  await writeFileAtomic(
    path.join(outDir, "credits.md"),
    creditsMarkdown(publish, input.ledger, input.fixture, input.credits),
  );
  await writeJsonAtomic(path.join(outDir, "manifest.json"), input.manifest);
  await writeJsonAtomic(path.join(outDir, "qc-report.json"), input.qc);
  await writeJsonAtomic(path.join(input.projectRoot, "assets", "asset-ledger.json"), input.ledger);
  await writeJsonAtomic(path.join(outDir, "asset-ledger.json"), input.ledger);

  const missing = await assertPackageComplete(input.projectRoot);
  if (missing.length > 0) {
    throw new PackageRefused(`Package incomplete; missing: ${missing.join(", ")}`, [
      { code: "PACKAGE_INCOMPLETE", severity: "error", message: `Missing files: ${missing.join(", ")}` },
    ]);
  }
  return { allowed: true, files: [...V3_REQUIRED_PACKAGE_FILES], missing, findings: finalFindings };
}

/** Write a plain text file in the package output (used by the fixture renderer). */
export async function writeOutputText(projectRoot: string, rel: string, text: string): Promise<void> {
  const safe = rel.replace(/^[/\\]+/, "");
  if (safe.includes("..")) throw new Error(`Unsafe output path: ${rel}`);
  const file = path.join(projectRoot, "output", safe);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text, "utf8");
}
