import { readFile } from "node:fs/promises";
import path from "node:path";
import type { AssetLedger, CreativeBrief, NarrationResult, ProjectRecord } from "@content-workflow/domain-schemas";

export type ComplianceFlag = {
  id: string;
  severity: "info" | "warning" | "blocking";
  ok: boolean;
  detail: string;
};

export async function buildComplianceFlags(projectRoot: string, record: ProjectRecord): Promise<ComplianceFlag[]> {
  const flags: ComplianceFlag[] = [];
  let brief: CreativeBrief | undefined;
  try {
    const rel = record.currentArtifacts.brief?.path ?? "brief/brief-v001.json";
    brief = JSON.parse(await readFile(path.join(projectRoot, rel), "utf8")) as CreativeBrief;
  } catch {
    brief = undefined;
  }
  let ledger: AssetLedger = { schemaVersion: "1.0", assets: [] };
  try {
    ledger = JSON.parse(await readFile(path.join(projectRoot, "assets", "asset-ledger.json"), "utf8")) as AssetLedger;
  } catch {
    /* none */
  }
  let narration: NarrationResult | undefined;
  try {
    narration = JSON.parse(await readFile(path.join(projectRoot, "narration", "narration.json"), "utf8")) as NarrationResult;
  } catch {
    narration = undefined;
  }

  const generated = ledger.assets.filter((a) => a.kind === "generated");
  flags.push({
    id: "generated-realistic-media",
    severity: "warning",
    ok: generated.length === 0,
    detail: generated.length
      ? `Disclose AI-generated stills/clips on upload (${generated.map((a) => a.id).join(", ")}).`
      : "No generated visual assets recorded.",
  });

  const missingLicense = ledger.assets.filter((a) => !a.license?.trim());
  flags.push({
    id: "missing-license",
    severity: "blocking",
    ok: missingLicense.length === 0,
    detail: missingLicense.length ? `Assets missing license: ${missingLicense.map((a) => a.id).join(", ")}` : "Every ledger asset has a license.",
  });

  const ccBy = ledger.assets.filter((a) => /CC-BY/i.test(a.license));
  flags.push({
    id: "attribution-required",
    severity: "warning",
    ok: ccBy.every((a) => Boolean(a.attribution?.trim())),
    detail: ccBy.length ? `Credit on-screen/description: ${ccBy.map((a) => `${a.id}${a.attribution ? "" : " (missing name)"}`).join(", ")}.` : "No third-party attribution required.",
  });

  const cloned = narration?.voiceKind === "cloned";
  const consentOk = Boolean(narration?.consentPath);
  flags.push({
    id: "cloned-voice-consent",
    severity: "blocking",
    ok: !cloned || consentOk,
    detail: cloned
      ? consentOk
        ? `Cloned voice consent on file: ${narration?.consentPath}`
        : "Cloned voice is recorded but consent file is missing."
      : "Voice is catalog/synthetic, not a personal clone.",
  });

  flags.push({
    id: "synthetic-voice-disclosure",
    severity: "info",
    ok: true,
    detail:
      narration?.voiceKind === "synthetic-catalog"
        ? `Synthetic catalog voice ${narration.voice}. Disclose synthetic speech where the destination requires it.`
        : "Voice kind not recorded as synthetic catalog.",
  });

  flags.push({
    id: "factual-evidence",
    severity: brief?.factual ? "blocking" : "info",
    ok: !brief?.factual || Boolean(record.currentArtifacts.research),
    detail: brief?.factual ? "Factual project: keep citations in the script and description." : "Evergreen/non-factual project.",
  });

  flags.push({
    id: "platform-ai-disclosure",
    severity: "info",
    ok: true,
    detail: "Manual upload: enable YouTube/TikTok/Instagram AI or realistic-content labels if the destination requires them. This app does not publish.",
  });

  return flags;
}

export function renderComplianceMarkdown(projectId: string, flags: ComplianceFlag[]): string {
  const lines = [
    "# Compliance checklist",
    "",
    `Project: ${projectId}`,
    "Generated deterministically from local ledger, voice, and brief flags. Not legal advice.",
    "",
    ...flags.map((f) => `- [${f.ok ? "x" : " "}] **${f.id}** (${f.severity}) — ${f.detail}`),
    "",
  ];
  return `${lines.join("\n")}\n`;
}
