import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { spawn } from "node:child_process";
import { createReadStream } from "node:fs";
import { access, readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { createClaudeClient, createMockTransport, loadEndpointConfig } from "@content-workflow/claude-client";
import { loadAppConfig, projectDir, repoRootFromHere, resolveRendererId, writeInitialProject } from "@content-workflow/local-storage";
import { createSkillCatalog } from "@content-workflow/skill-loader";
import { createStageRuntime } from "@content-workflow/stage-runtime";
import {
  importSource,
  listRevisions,
  listScriptVersions,
  loadBrief,
  loadResearch,
  produceAudition,
  saveBrief,
  saveScript,
} from "@content-workflow/script-workflow";
import {
  archiveProject,
  cleanupTemp,
  deliverProject,
  restoreProject,
  scanInventory,
  softDeleteProject,
  writeCompliancePackage,
} from "@content-workflow/delivery";
import { produceShortVideo } from "@content-workflow/media-production-tool";
import { finalizeNarration, saveCaptionEdits } from "@content-workflow/narration";
import {
  approveGate2AndCompile,
  assignSceneAsset,
  attachFallbacksAndMarkAssetsReady,
  generateStoryboard,
  importAsset,
  lockScene,
  mergeStoryboardScenes,
  setSceneOverlay,
  splitStoryboardScene,
} from "@content-workflow/storyboard";
import type { CaptionWord } from "@content-workflow/domain-schemas";
import {
  approveArtifact,
  cancelProject,
  DEFAULT_GATE1,
  loadProject,
  retryFailed,
  WorkflowError,
} from "@content-workflow/workflow-engine";
import { mockClaudeResponse } from "../mock-handler.js";
import { detectCapabilities } from "../capabilities.js";
import { cancelRenderJob, startRenderJob } from "../jobs/runner.js";
import { recoverAllJobs } from "../jobs/recover.js";
import { listJobs, loadJob } from "../jobs/store.js";
import {
  approveClaims,
  fixtureWarning,
  gate0Findings,
  Gate0Error,
  readClaimApproval,
  readClaimLedger,
  saveClaimLedger,
} from "@content-workflow/shorts-v3";
import type { ClaimDecision, ClaimLedger, CreativeBrief, ScriptVersion } from "@content-workflow/domain-schemas";

type Json = Record<string, unknown> | unknown[];

function send(res: ServerResponse, status: number, body: unknown, headers?: Record<string, string>): void {
  const payload = typeof body === "string" ? body : JSON.stringify(body, null, 2);
  res.writeHead(status, {
    "content-type": typeof body === "string" ? "text/plain; charset=utf-8" : "application/json; charset=utf-8",
    "access-control-allow-origin": "http://127.0.0.1:5173",
    "access-control-allow-methods": "GET,POST,PATCH,OPTIONS",
    "access-control-allow-headers": "content-type",
    "cache-control": "no-store",
    ...headers,
  });
  res.end(payload);
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

async function readBodyBuffer(req: IncomingMessage, maxBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = chunk as Buffer;
    total += buf.length;
    if (total > maxBytes) throw new Error("Upload exceeds the maximum allowed size");
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

const MEDIA_TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".mkv": "video/x-matroska",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".json": "application/json",
};

function contentTypeFor(rel: string): string {
  return MEDIA_TYPES[path.extname(rel).toLowerCase()] ?? "application/octet-stream";
}

function safeUploadName(name: string): string {
  const base = path.basename(name || "upload.bin");
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "");
  return cleaned || "upload.bin";
}

async function runtime(mock: boolean) {
  const repoRoot = repoRootFromHere();
  const app = await loadAppConfig();
  const endpoint = await loadEndpointConfig(repoRoot);
  const catalog = await createSkillCatalog(path.join(repoRoot, "skills"));
  const useMock = mock || !process.env[endpoint.apiKeyEnv];
  const client = useMock
    ? createClaudeClient({ ...endpoint, provider: "mock" }, createMockTransport(mockClaudeResponse))
    : createClaudeClient(endpoint);
  return { app, runtime: createStageRuntime({ client, catalog, budgetUsd: app.budgetUsd }), mock: useMock };
}

export async function handleApi(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const host = req.headers.host ?? "";
  if (!host.startsWith("127.0.0.1") && !host.startsWith("localhost")) {
    send(res, 403, { error: "Local-only server" });
    return;
  }
  if (req.method === "OPTIONS") {
    send(res, 204, "");
    return;
  }
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  const mockFlag = url.searchParams.get("mock") === "1" || url.searchParams.get("mock") === "true";
  try {
    await route(req, res, url, mockFlag);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const status = err instanceof WorkflowError ? 400 : 500;
    send(res, status, { error: message });
  }
}

async function route(req: IncomingMessage, res: ServerResponse, url: URL, mockFlag: boolean): Promise<void> {
  const { app, runtime: stages, mock } = await runtime(mockFlag);
  const p = url.pathname;

  if (req.method === "GET" && p === "/api/health") {
    const capabilities = await detectCapabilities(app).catch(() => undefined);
    send(res, 200, { ok: true, mock, bind: "127.0.0.1", capabilities });
    return;
  }

  if (req.method === "GET" && p === "/api/projects") {
    const dir = path.join(app.root, "projects");
    let ids: string[] = [];
    try {
      ids = await readdir(dir);
    } catch {
      ids = [];
    }
    const projects = [];
    for (const id of ids) {
      try {
        projects.push(await loadProject(projectDir(app.root, id)));
      } catch {
        /* skip */
      }
    }
    send(res, 200, { projects, mock });
    return;
  }

  if (req.method === "POST" && p === "/api/projects") {
    const body = JSON.parse(await readBody(req)) as { id: string; title: string; factual?: boolean };
    const created = await writeInitialProject({
      root: app.root,
      projectId: body.id,
      title: body.title,
      factual: Boolean(body.factual),
    });
    send(res, 201, { record: created.record, brief: created.brief });
    return;
  }

  const match = p.match(/^\/api\/projects\/([^/]+)(?:\/(.*))?$/);
  if (!match) {
    send(res, 404, { error: "Not found" });
    return;
  }
  const id = decodeURIComponent(match[1]);
  const rest = match[2] ?? "";
  const root = projectDir(app.root, id);

  if (req.method === "GET" && rest === "jobs") {
    send(res, 200, { jobs: await listJobs(root) });
    return;
  }

  const jobMatch = rest.match(/^jobs\/([^/]+)(?:\/(cancel))?$/);
  if (jobMatch) {
    const jobId = decodeURIComponent(jobMatch[1]);
    if (jobMatch[2] === "cancel" && req.method === "POST") {
      send(res, 200, { job: await cancelRenderJob(root, jobId) });
      return;
    }
    if (!jobMatch[2] && req.method === "GET") {
      send(res, 200, { job: await loadJob(root, jobId) });
      return;
    }
    send(res, 405, { error: "Method not allowed" });
    return;
  }

  if (req.method === "GET" && rest === "") {
    const record = await loadProject(root);
    const brief = await loadBrief(root);
    const research = await loadResearch(root);
    const versions = await listScriptVersions(root);
    const revisions = await listRevisions(root);
    let script = null;
    if (record.currentArtifacts.script) {
      script = JSON.parse(await readFile(path.join(root, record.currentArtifacts.script.path), "utf8"));
    }
    let narration = null;
    let captions = null;
    try {
      narration = JSON.parse(await readFile(path.join(root, "narration", "narration.json"), "utf8"));
    } catch {
      /* optional */
    }
    try {
      captions = JSON.parse(await readFile(path.join(root, "captions", "captions.json"), "utf8"));
    } catch {
      /* optional */
    }
    let storyboard = null;
    let ledger = null;
    let manifest = null;
    let qc = null;
    let preview = null;
    let renderReport = null;
    try {
      storyboard = JSON.parse(await readFile(path.join(root, "storyboard", "storyboard.json"), "utf8"));
    } catch {
      /* optional */
    }
    try {
      ledger = JSON.parse(await readFile(path.join(root, "assets", "asset-ledger.json"), "utf8"));
    } catch {
      /* optional */
    }
    try {
      manifest = JSON.parse(await readFile(path.join(root, "manifests", "production.json"), "utf8"));
    } catch {
      /* optional */
    }
    try {
      renderReport = JSON.parse(await readFile(path.join(root, "output", "render-report.json"), "utf8"));
    } catch {
      try {
        renderReport = JSON.parse(await readFile(path.join(root, "previews", "render-report.json"), "utf8"));
      } catch {
        /* optional */
      }
    }
    try {
      qc = JSON.parse(await readFile(path.join(root, "output", "qc-report.json"), "utf8"));
    } catch {
      try {
        qc = JSON.parse(await readFile(path.join(root, "previews", "qc-report.json"), "utf8"));
      } catch {
        /* optional */
      }
    }
    try {
      await access(path.join(root, "previews", "preview.mp4"));
      preview = { path: "previews/preview.mp4" };
    } catch {
      preview = null;
    }
    let final: { path: string } | null = null;
    try {
      await access(path.join(root, "output", "final.mp4"));
      final = { path: "output/final.mp4" };
    } catch {
      final = null;
    }
    const stale = Object.values(record.currentArtifacts)
      .filter((a) => a?.stale)
      .map((a) => a!.kind);
    let inventory: unknown = [];
    let compliance: string | null = null;
    try {
      inventory = await scanInventory(root);
    } catch {
      inventory = [];
    }
    try {
      compliance = await readFile(path.join(root, "output", "compliance-checklist.md"), "utf8");
    } catch {
      compliance = null;
    }
    send(res, 200, {
      record,
      brief,
      research,
      versions,
      revisions,
      script,
      narration,
      captions,
      storyboard,
      ledger,
      manifest,
      qc,
      preview,
      final,
      renderReport,
      stale,
      inventory,
      compliance,
      lastError: record.lastError,
      outputDir: path.join(root, "output"),
      fixture: record.fixture ?? false,
      fixtureWarning: fixtureWarning(record),
      mock,
    });
    return;
  }

  if (req.method === "GET" && rest === "claims") {
    const ledger = await readClaimLedger(root).catch(() => null);
    const approval = await readClaimApproval(root);
    const findings = ledger ? gate0Findings(ledger, approval) : [];
    const record = await loadProject(root);
    send(res, 200, { ledger, approval, findings, fixtureWarning: fixtureWarning(record) });
    return;
  }

  if (req.method === "POST" && rest === "claims") {
    const body = JSON.parse(await readBody(req)) as { ledger: ClaimLedger };
    const sha256 = await saveClaimLedger(root, body.ledger);
    send(res, 200, { sha256 });
    return;
  }

  if (req.method === "POST" && rest === "claims/approve") {
    const body = JSON.parse(await readBody(req)) as { decisions: ClaimDecision[] };
    try {
      const result = await approveClaims(root, body.decisions);
      send(res, 200, result);
    } catch (err) {
      if (err instanceof Gate0Error) {
        send(res, 400, { error: err.message, findings: err.findings });
        return;
      }
      throw err;
    }
    return;
  }

  if (req.method === "POST" && rest === "brief/generate") {
    const body = JSON.parse(await readBody(req)) as { idea: string };
    const result = await stages.generateBrief(root, body.idea);
    send(res, 200, result);
    return;
  }

  if (req.method === "POST" && rest === "brief") {
    const brief = JSON.parse(await readBody(req)) as CreativeBrief;
    const saved = await saveBrief(root, brief);
    send(res, 200, { brief: saved });
    return;
  }

  if (req.method === "POST" && rest === "approve/brief") {
    const record = await approveArtifact(root, "brief");
    send(res, 200, { record });
    return;
  }

  if (req.method === "POST" && rest === "sources") {
    const body = JSON.parse(await readBody(req)) as { title: string; body: string; url?: string };
    const result = await importSource(root, body);
    send(res, 201, result);
    return;
  }

  if (req.method === "POST" && rest === "treatments/generate") {
    const result = await stages.generateTreatments(root);
    send(res, 200, result);
    return;
  }

  if (req.method === "POST" && rest === "script/generate") {
    const result = await stages.generateScript(root);
    send(res, 200, result);
    return;
  }

  if (req.method === "POST" && rest === "script") {
    const body = JSON.parse(await readBody(req)) as { script: ScriptVersion; comment?: string };
    const saved = await saveScript(root, body.script, body.comment);
    send(res, 200, { script: saved });
    return;
  }

  if (req.method === "POST" && rest === "audition") {
    const audition = await produceAudition(root, { ffmpegPath: app.ffmpegPath, ffprobePath: app.ffprobePath });
    send(res, 200, { audition, gate1: DEFAULT_GATE1 });
    return;
  }

  if (req.method === "GET" && rest.startsWith("file/")) {
    const rel = decodeURIComponent(rest.slice("file/".length));
    if (rel.includes("..")) {
      send(res, 400, { error: "Invalid path" });
      return;
    }
    const abs = path.join(root, rel);
    let stats;
    try {
      stats = await stat(abs);
    } catch {
      send(res, 404, { error: "File not found" });
      return;
    }
    if (!stats.isFile()) {
      send(res, 404, { error: "Not a file" });
      return;
    }
    const type = contentTypeFor(rel);
    const range = req.headers.range;
    const cors = { "access-control-allow-origin": "http://127.0.0.1:5173" };
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (match) {
        const start = match[1] ? Number(match[1]) : 0;
        const end = match[2] ? Math.min(Number(match[2]), stats.size - 1) : stats.size - 1;
        if (start >= stats.size || start > end) {
          res.writeHead(416, { "content-range": `bytes */${stats.size}`, ...cors });
          res.end();
          return;
        }
        res.writeHead(206, {
          "content-type": type,
          "accept-ranges": "bytes",
          "content-range": `bytes ${start}-${end}/${stats.size}`,
          "content-length": String(end - start + 1),
          ...cors,
        });
        createReadStream(abs, { start, end }).pipe(res);
        return;
      }
    }
    res.writeHead(200, {
      "content-type": type,
      "accept-ranges": "bytes",
      "content-length": String(stats.size),
      ...cors,
    });
    createReadStream(abs).pipe(res);
    return;
  }

  if (req.method === "POST" && rest === "narration") {
    const body = (await readBody(req).then((t) => (t ? JSON.parse(t) : {}))) as {
      voice?: string;
      overrides?: { surface: string; replacement: string }[];
    };
    const result = await finalizeNarration(root, {
      ffmpegPath: app.ffmpegPath,
      ffprobePath: app.ffprobePath,
      pythonPath: app.pythonPath,
      voice: body.voice,
    }, { overrides: body.overrides });
    send(res, 200, result);
    return;
  }

  if (req.method === "POST" && rest === "captions") {
    const body = JSON.parse(await readBody(req)) as { words: CaptionWord[] };
    const captions = await saveCaptionEdits(root, body.words);
    send(res, 200, { captions });
    return;
  }

  if (req.method === "POST" && rest === "storyboard/generate") {
    const body = (await readBody(req).then((t) => (t ? JSON.parse(t) : {}))) as { templateId?: string };
    const storyboard = await generateStoryboard(root, body.templateId ?? "bold-centered-safe");
    send(res, 200, { storyboard });
    return;
  }

  if (req.method === "POST" && rest === "storyboard/assets") {
    await attachFallbacksAndMarkAssetsReady(root, "generated-internal");
    send(res, 200, { ok: true });
    return;
  }

  // Browser upload: raw bytes in the body, metadata in the query string.
  if (req.method === "POST" && rest === "assets/upload") {
    const name = safeUploadName(url.searchParams.get("name") ?? "");
    const license = (url.searchParams.get("license") ?? "").trim();
    const source = (url.searchParams.get("source") ?? "uploaded").trim() || "uploaded";
    const attribution = url.searchParams.get("attribution") ?? undefined;
    if (!license) {
      send(res, 400, { error: "A license is required before importing an asset" });
      return;
    }
    let bytes: Buffer;
    try {
      bytes = await readBodyBuffer(req, 250 * 1024 * 1024);
    } catch (err) {
      send(res, 413, { error: err instanceof Error ? err.message : "Upload too large" });
      return;
    }
    if (!bytes.length) {
      send(res, 400, { error: "Empty upload" });
      return;
    }
    try {
      const imported = await importAsset(root, {
        sourcePath: name,
        filename: name,
        license,
        source,
        attribution,
        bytes,
      });
      send(res, 201, { asset: imported.asset, ledger: imported.ledger });
    } catch (err) {
      send(res, 400, { error: err instanceof Error ? err.message : String(err) });
    }
    return;
  }

  if (req.method === "POST" && rest === "storyboard/import") {
    const body = JSON.parse(await readBody(req)) as {
      sourcePath: string;
      license: string;
      source: string;
      attribution?: string;
    };
    const imported = await importAsset(root, {
      sourcePath: body.sourcePath,
      license: body.license,
      source: body.source,
      attribution: body.attribution,
    });
    send(res, 200, { asset: imported.asset });
    return;
  }

  if (req.method === "POST" && rest === "storyboard/overlay") {
    const body = JSON.parse(await readBody(req)) as { sceneId: string; overlayText: string };
    const storyboard = await setSceneOverlay(root, body.sceneId, body.overlayText);
    send(res, 200, { storyboard });
    return;
  }

  if (req.method === "POST" && rest === "storyboard/assign") {
    const body = JSON.parse(await readBody(req)) as { sceneId: string; assetId: string };
    const storyboard = await assignSceneAsset(root, body.sceneId, body.assetId);
    send(res, 200, { storyboard });
    return;
  }

  if (req.method === "POST" && rest === "storyboard/lock") {
    const body = JSON.parse(await readBody(req)) as { sceneId: string; locked: boolean };
    const storyboard = await lockScene(root, body.sceneId, body.locked);
    send(res, 200, { storyboard });
    return;
  }

  if (req.method === "POST" && rest === "storyboard/split") {
    const body = JSON.parse(await readBody(req)) as { sceneId: string; atMs: number };
    const storyboard = await splitStoryboardScene(root, body.sceneId, body.atMs);
    send(res, 200, { storyboard });
    return;
  }

  if (req.method === "POST" && rest === "storyboard/merge") {
    const body = JSON.parse(await readBody(req)) as { leftId: string };
    const storyboard = await mergeStoryboardScenes(root, body.leftId);
    send(res, 200, { storyboard });
    return;
  }

  if (req.method === "POST" && rest === "storyboard/approve") {
    const result = await approveGate2AndCompile(root, {
      targetIntegratedLufs: -14,
      truePeakCeilingDb: -1,
    });
    send(res, 200, result);
    return;
  }

  if (req.method === "POST" && rest === "produce") {
    const body = (await readBody(req).then((t) => (t ? JSON.parse(t) : {}))) as {
      mode?: "validate-only" | "preview" | "final";
      manifestPath?: string;
      renderer?: string;
      async?: boolean;
    };
    const renderer = body.renderer ? resolveRendererId(body.renderer) : undefined;
    if (body.renderer && !renderer) {
      send(res, 400, { error: "renderer must be ffmpeg or remotion" });
      return;
    }
    const mode = body.mode ?? "preview";
    const manifestPath = body.manifestPath ?? "manifests/production.json";
    const selectedRenderer = renderer ?? app.renderer.default;
    const wantsAsync = body.async === true || url.searchParams.get("async") === "1";
    if (wantsAsync) {
      const job = await startRenderJob({
        projectRoot: root,
        projectId: id,
        manifestPath,
        mode,
        renderer: selectedRenderer,
        config: {
          ffmpegPath: app.ffmpegPath,
          ffprobePath: app.ffprobePath,
          renderer: selectedRenderer,
          remotion: app.renderer.remotion,
        },
      });
      send(res, 202, { job });
      return;
    }
    const result = await produceShortVideo(
      {
        projectRoot: root,
        manifestPath,
        mode,
        renderer: selectedRenderer,
      },
      {
        ffmpegPath: app.ffmpegPath,
        ffprobePath: app.ffprobePath,
        renderer: selectedRenderer,
        remotion: app.renderer.remotion,
      },
    );
    send(res, result.status === "succeeded" ? 200 : 400, result);
    return;
  }

  if (req.method === "POST" && rest === "approve/preview") {
    const record = await approveArtifact(root, "preview");
    send(res, 200, { record });
    return;
  }

  if (req.method === "POST" && rest === "deliver") {
    const result = await deliverProject(root);
    send(res, 200, result);
    return;
  }

  if (req.method === "POST" && rest === "package") {
    const packed = await writeCompliancePackage(root);
    send(res, 200, packed);
    return;
  }

  if (req.method === "POST" && rest === "archive") {
    const result = await archiveProject({ contentRoot: app.root, projectId: id, projectRoot: root });
    send(res, 200, { archiveDir: result.archiveDir });
    return;
  }

  if (req.method === "POST" && rest === "restore") {
    const body = JSON.parse(await readBody(req)) as { archiveDir: string; projectId?: string };
    const dest = await restoreProject({
      contentRoot: app.root,
      archiveDir: body.archiveDir,
      projectId: body.projectId ?? id,
    });
    send(res, 200, { projectRoot: dest });
    return;
  }

  if (req.method === "POST" && rest === "delete") {
    const dest = await softDeleteProject({ contentRoot: app.root, projectId: id, projectRoot: root });
    send(res, 200, { trash: dest });
    return;
  }

  if (req.method === "POST" && rest === "cleanup") {
    await cleanupTemp(root);
    send(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && rest === "retry") {
    const record = await retryFailed(root);
    send(res, 200, { record });
    return;
  }

  if (req.method === "POST" && rest === "cancel") {
    const record = await cancelProject(root);
    send(res, 200, { record });
    return;
  }

  if (req.method === "POST" && rest === "open-output") {
    const folder = path.join(root, "output");
    const cmd = process.platform === "win32" ? "explorer" : process.platform === "darwin" ? "open" : "xdg-open";
    spawn(cmd, [folder], { shell: false, detached: true, stdio: "ignore" }).unref();
    send(res, 200, { opened: folder });
    return;
  }

  if (req.method === "POST" && rest === "approve/script") {
    const record = await approveArtifact(root, "script", {
      gate1: {
        minMs: app.targetDurationMs.min,
        maxMs: app.targetDurationMs.max,
        toleranceMs: app.targetDurationMs.toleranceMs,
      },
    });
    send(res, 200, { record });
    return;
  }

  send(res, 404, { error: "Not found" });
}

export function startLocalServer(port = 0): Promise<{ close: () => Promise<void>; port: number }> {
  void recoverAllJobs().catch(() => undefined);
  const server = createServer((req, res) => {
    void handleApi(req, res);
  });
  return new Promise((resolve, reject) => {
    server.listen(port, "127.0.0.1", () => {
      const addr = server.address();
      const actual = typeof addr === "object" && addr ? addr.port : port;
      resolve({
        port: actual,
        close: () =>
          new Promise((resClose, rej) => server.close((err) => (err ? rej(err) : resClose()))),
      });
    });
    server.on("error", reject);
  });
}
