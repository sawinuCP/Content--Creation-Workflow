import { Command } from "commander";
import { mkdir, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import type { ArtifactKind, ClaimDecision, ClaimLedger } from "@content-workflow/domain-schemas";
import {
  approveClaims,
  fixtureWarning,
  gate0Findings,
  Gate0Error,
  readClaimApproval,
  readClaimLedger,
  saveClaimLedger,
} from "@content-workflow/shorts-v3";
import { loadAppConfig, projectDir, repoRootFromHere, resolveRendererId, writeInitialProject } from "@content-workflow/local-storage";
import { archiveProject, cleanupTemp, deliverProject, restoreProject, softDeleteProject } from "@content-workflow/delivery";
import { detectCapabilities } from "../capabilities.js";
import { runRenderJob, startRenderJob, type StartRenderJobOptions } from "../jobs/runner.js";
import {
  approveArtifact,
  cancelProject,
  loadProject,
  retryFailed,
  reviseArtifact,
  startRevision,
  validateRecord,
} from "@content-workflow/workflow-engine";

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

function requireId(id: unknown): string {
  if (!id || typeof id !== "string") throw new Error("--id is required");
  if (!/^[a-z0-9][a-z0-9-]{1,80}$/i.test(id)) {
    throw new Error("project id must be letters, numbers, and dashes");
  }
  return id;
}

export function registerProjectCommands(program: Command): void {
  const project = program.command("project").description("Deterministic local project commands");

  project
    .command("doctor")
    .description("Report Docker/MFA/Remotion capabilities")
    .option("--download-models", "download MFA models once (needs network)", false)
    .action(async (opts: { downloadModels?: boolean }) => {
      const cfg = await loadAppConfig();
      const capabilities = await detectCapabilities(cfg);
      let download: unknown = null;
      if (opts.downloadModels) {
        const repoRoot = repoRootFromHere();
        const proc = spawnSync(cfg.pythonPath, [path.join("python", "alignment-worker", "worker.py")], {
          cwd: repoRoot,
          input: JSON.stringify({ op: "mfa-download" }),
          encoding: "utf8",
          timeout: 1_200_000,
        });
        download = {
          status: proc.status,
          result: safeJson(proc.stdout),
          error: proc.stderr || undefined,
        };
      }
      console.log(JSON.stringify({ ok: true, capabilities, download }, null, 2));
    });

  project
    .command("create")
    .requiredOption("--id <id>", "project id")
    .requiredOption("--title <title>", "working title")
    .option("--factual", "topic requires evidence", false)
    .action(async (opts: { id: string; title: string; factual?: boolean }) => {
      const cfg = await loadAppConfig();
      await mkdir(path.join(cfg.root, "projects"), { recursive: true });
      const created = await writeInitialProject({
        root: cfg.root,
        projectId: requireId(opts.id),
        title: opts.title,
        factual: Boolean(opts.factual),
      });
      console.log(
        JSON.stringify(
          {
            ok: true,
            state: created.record.state,
            projectRoot: created.projectRoot,
            brief: created.record.currentArtifacts.brief?.path,
          },
          null,
          2,
        ),
      );
    });

  project
    .command("status")
    .requiredOption("--id <id>")
    .action(async (opts: { id: string }) => {
      const cfg = await loadAppConfig();
      const record = await loadProject(projectDir(cfg.root, requireId(opts.id)));
      console.log(JSON.stringify(record, null, 2));
    });

  project
    .command("approve")
    .requiredOption("--id <id>")
    .requiredOption("--artifact <kind>")
    .action(async (opts: { id: string; artifact: ArtifactKind }) => {
      const cfg = await loadAppConfig();
      const record = await approveArtifact(projectDir(cfg.root, requireId(opts.id)), opts.artifact);
      console.log(JSON.stringify({ ok: true, state: record.state, approvals: record.approvals }, null, 2));
    });

  project
    .command("claims-status")
    .description("Show the claim ledger, gate 0 approval, and open findings")
    .requiredOption("--id <id>")
    .action(async (opts: { id: string }) => {
      const cfg = await loadAppConfig();
      const root = projectDir(cfg.root, requireId(opts.id));
      const ledger = await readClaimLedger(root).catch(() => null);
      const approval = await readClaimApproval(root);
      const findings = ledger ? gate0Findings(ledger, approval) : [];
      const record = await loadProject(root);
      console.log(
        JSON.stringify(
          { ok: true, ledger, approval, findings, fixtureWarning: fixtureWarning(record) },
          null,
          2,
        ),
      );
      if (findings.some((f) => f.severity === "error")) process.exitCode = 1;
    });

  project
    .command("claims-save")
    .description("Save a draft claim ledger JSON file to the project")
    .requiredOption("--id <id>")
    .requiredOption("--file <path>", "JSON file containing a ClaimLedger")
    .action(async (opts: { id: string; file: string }) => {
      const cfg = await loadAppConfig();
      const root = projectDir(cfg.root, requireId(opts.id));
      const ledger = JSON.parse(await readFile(path.resolve(opts.file), "utf8")) as ClaimLedger;
      const sha256 = await saveClaimLedger(root, ledger);
      console.log(JSON.stringify({ ok: true, sha256 }, null, 2));
    });

  project
    .command("claims-approve")
    .description("Gate 0: record human decisions and move to CLAIMS_VERIFIED")
    .requiredOption("--id <id>")
    .requiredOption("--file <path>", "JSON file containing a ClaimDecision[]")
    .action(async (opts: { id: string; file: string }) => {
      const cfg = await loadAppConfig();
      const root = projectDir(cfg.root, requireId(opts.id));
      const decisions = JSON.parse(await readFile(path.resolve(opts.file), "utf8")) as ClaimDecision[];
      try {
        const result = await approveClaims(root, decisions);
        console.log(JSON.stringify({ ok: true, state: result.record.state, approval: result.approval }, null, 2));
      } catch (err) {
        if (err instanceof Gate0Error) {
          console.error(JSON.stringify({ ok: false, error: err.message, findings: err.findings }, null, 2));
          process.exitCode = 1;
          return;
        }
        throw err;
      }
    });

  project
    .command("revise")
    .requiredOption("--id <id>")
    .requiredOption("--artifact <kind>")
    .option("--reason <reason>", "why", "unspecified")
    .action(async (opts: { id: string; artifact: ArtifactKind; reason: string }) => {
      const cfg = await loadAppConfig();
      const root = projectDir(cfg.root, requireId(opts.id));
      await reviseArtifact(root, opts.artifact, opts.reason);
      const record = await startRevision(root);
      console.log(JSON.stringify({ ok: true, state: record.state, revisionTarget: record.revisionTarget }, null, 2));
    });

  project
    .command("validate")
    .requiredOption("--id <id>")
    .action(async (opts: { id: string }) => {
      const cfg = await loadAppConfig();
      const record = await loadProject(projectDir(cfg.root, requireId(opts.id)));
      const errors = validateRecord(record);
      console.log(JSON.stringify({ ok: errors.length === 0, state: record.state, errors }, null, 2));
      if (errors.length) process.exitCode = 1;
    });

  project
    .command("retry")
    .requiredOption("--id <id>")
    .action(async (opts: { id: string }) => {
      const cfg = await loadAppConfig();
      const record = await retryFailed(projectDir(cfg.root, requireId(opts.id)));
      console.log(JSON.stringify({ ok: true, state: record.state }, null, 2));
    });

  project
    .command("produce")
    .description("produce_short_video façade: validate-only | preview | final")
    .requiredOption("--id <id>")
    .requiredOption("--mode <mode>", "validate-only | preview | final")
    .option("--manifest <path>", "project-relative manifest", "manifests/production.json")
    .option("--renderer <renderer>", "ffmpeg | remotion")
    .option("--no-wait", "return a render job id instead of waiting")
    .action(runProduce);

  project
    .command("deliver")
    .requiredOption("--id <id>")
    .action(async (opts: { id: string }) => {
      const cfg = await loadAppConfig();
      const result = await deliverProject(projectDir(cfg.root, requireId(opts.id)));
      console.log(JSON.stringify(result, null, 2));
    });

  project
    .command("archive")
    .requiredOption("--id <id>")
    .action(async (opts: { id: string }) => {
      const cfg = await loadAppConfig();
      const id = requireId(opts.id);
      const result = await archiveProject({
        contentRoot: cfg.root,
        projectId: id,
        projectRoot: projectDir(cfg.root, id),
      });
      console.log(JSON.stringify(result, null, 2));
    });

  project
    .command("restore")
    .requiredOption("--id <id>")
    .requiredOption("--from <dir>", "archive directory under the content root")
    .action(async (opts: { id: string; from: string }) => {
      const cfg = await loadAppConfig();
      const dest = await restoreProject({ contentRoot: cfg.root, archiveDir: opts.from, projectId: requireId(opts.id) });
      console.log(JSON.stringify({ ok: true, projectRoot: dest }, null, 2));
    });

  project
    .command("delete")
    .requiredOption("--id <id>")
    .action(async (opts: { id: string }) => {
      const cfg = await loadAppConfig();
      const id = requireId(opts.id);
      const trash = await softDeleteProject({ contentRoot: cfg.root, projectId: id, projectRoot: projectDir(cfg.root, id) });
      console.log(JSON.stringify({ ok: true, trash }, null, 2));
    });

  project
    .command("cleanup")
    .requiredOption("--id <id>")
    .action(async (opts: { id: string }) => {
      const cfg = await loadAppConfig();
      await cleanupTemp(projectDir(cfg.root, requireId(opts.id)));
      console.log(JSON.stringify({ ok: true }, null, 2));
    });

  project
    .command("cancel")
    .requiredOption("--id <id>")
    .action(async (opts: { id: string }) => {
      const cfg = await loadAppConfig();
      const record = await cancelProject(projectDir(cfg.root, requireId(opts.id)));
      console.log(JSON.stringify({ ok: true, state: record.state }, null, 2));
    });
}

async function runProduce(opts: {
  id: string;
  mode: string;
  manifest: string;
  renderer?: string;
  wait?: boolean;
}): Promise<void> {
  const cfg = await loadAppConfig();
  const mode = opts.mode as "validate-only" | "preview" | "final";
  if (!["validate-only", "preview", "final"].includes(mode)) {
    throw new Error("mode must be validate-only, preview, or final");
  }
  const renderer = opts.renderer ? resolveRendererId(opts.renderer) : cfg.renderer.default;
  if (!renderer) throw new Error("renderer must be ffmpeg or remotion");
  const jobOpts: StartRenderJobOptions = {
    projectRoot: projectDir(cfg.root, requireId(opts.id)),
    projectId: requireId(opts.id),
    manifestPath: opts.manifest,
    mode,
    renderer,
    config: {
      ffmpegPath: cfg.ffmpegPath,
      ffprobePath: cfg.ffprobePath,
      renderer,
      remotion: cfg.renderer.remotion,
    },
  };
  if (opts.wait === false) {
    const job = await startRenderJob(jobOpts);
    console.log(JSON.stringify({ queued: true, job }, null, 2));
    return;
  }
  const job = await runRenderJob(jobOpts);
  console.log(JSON.stringify({ job, result: job.result }, null, 2));
  if (job.status !== "succeeded") process.exitCode = 1;
}

export function registerMediaCommands(program: Command): void {
  const media = program.command("media").description("Local produce_short_video (FFmpeg default, Remotion opt-in)");
  media
    .command("produce")
    .description("Alias of project produce: validate-only | preview | final")
    .requiredOption("--id <id>")
    .requiredOption("--mode <mode>", "validate-only | preview | final")
    .option("--manifest <path>", "project-relative manifest", "manifests/production.json")
    .option("--renderer <renderer>", "ffmpeg | remotion")
    .option("--no-wait", "return a render job id instead of waiting")
    .action(runProduce);
}
