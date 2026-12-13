import { copyFile, readFile } from "node:fs/promises";
import path from "node:path";
import type { AssetLedger, CaptionTrack, ProductionManifest, RenderReport } from "@content-workflow/domain-schemas";
import { writeFileAtomic } from "@content-workflow/local-storage";
import { toSrt } from "@content-workflow/narration";

export async function writeDeliverySidecars(opts: {
  projectRoot: string;
  manifest: ProductionManifest;
  captions: CaptionTrack;
  report: RenderReport;
  transcriptRel?: string;
}): Promise<{ srtRel: string; transcriptRel: string; creditsRel: string }> {
  const srtRel = "output/final.srt";
  const transcriptRel = "output/transcript.txt";
  const creditsRel = "output/credits.md";
  await writeFileAtomic(path.join(opts.projectRoot, srtRel), toSrt(opts.captions.pages));
  const transcript = opts.captions.words.map((w) => w.text).join(" ");
  await writeFileAtomic(path.join(opts.projectRoot, transcriptRel), `${transcript}\n`);
  let ledger: AssetLedger = { schemaVersion: "1.0", assets: [] };
  try {
    ledger = JSON.parse(await readFile(path.join(opts.projectRoot, "assets", "asset-ledger.json"), "utf8")) as AssetLedger;
  } catch {
    /* optional */
  }
  const lines = [
    "# Credits",
    "",
    `Project: ${opts.manifest.projectId}`,
    `Compositor: ${opts.report.compositor} (Remotion contract ${opts.report.remotionContractVersion})`,
    "",
    "## Assets",
    ...ledger.assets.map((a) => `- ${a.id} · ${a.kind} · ${a.license} · ${a.source} · ${a.path}`),
    "",
  ];
  await writeFileAtomic(path.join(opts.projectRoot, creditsRel), `${lines.join("\n")}\n`);
  try {
    await copyFile(path.join(opts.projectRoot, "assets", "asset-ledger.json"), path.join(opts.projectRoot, "output", "asset-ledger.json"));
  } catch {
    /* ledger may be missing in fixtures */
  }
  return { srtRel, transcriptRel, creditsRel };
}
