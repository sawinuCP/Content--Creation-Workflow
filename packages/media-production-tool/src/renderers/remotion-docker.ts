import { spawn, type ChildProcess } from "node:child_process";
import { access, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ProductionManifest } from "@content-workflow/domain-schemas";
import type {
  RendererAvailability,
  VisualRenderRequest,
  VisualRenderResult,
  VisualRenderer,
} from "./types.js";

export const REMOTION_RENDERER_VERSION = "4.0.548";

export type RemotionRendererOptions = {
  image: string;
  imageDigest?: string;
  cpus?: string;
  memory?: string;
  shmSize?: string;
  concurrency?: number;
  timeoutMs?: number;
};

export class RendererEnvironmentError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "RendererEnvironmentError";
  }
}

export function remotionImageRef(opts: Pick<RemotionRendererOptions, "image" | "imageDigest">): string {
  const image = opts.image;
  const digest = (opts.imageDigest ?? "").trim();
  return digest && !image.includes("@") ? `${image}@${digest}` : image;
}

function runCapture(bin: string, args: string[], timeoutMs: number): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let settled = false;
    const child = spawn(bin, args, { shell: false, windowsHide: true });
    const timer = setTimeout(() => {
      if (!settled) child.kill("SIGKILL");
    }, timeoutMs);
    const finish = (code: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    };
    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", () => finish(null));
    child.on("close", (code) => finish(code));
  });
}

export async function dockerAvailable(timeoutMs = 2_500): Promise<boolean> {
  const res = await runCapture("docker", ["version", "--format", "{{.Server.Version}}"], timeoutMs);
  return res.code === 0;
}

function renderJob(manifest: ProductionManifest, req: VisualRenderRequest): Record<string, unknown> {
  return {
    schemaVersion: "1.0",
    contractVersion: REMOTION_RENDERER_VERSION,
    projectRoot: "/work",
    outputPath: "/render/visual.mp4",
    mode: req.mode,
    width: req.size.width,
    height: req.size.height,
    fps: req.size.fps,
    durationMs: manifest.output.durationMs,
    captionStyle: manifest.captions.style,
    scenes: manifest.scenes.map((scene) => ({
      id: scene.id,
      startMs: scene.startMs,
      endMs: scene.endMs,
      asset: scene.asset,
      fit: scene.fit,
      motion: scene.motion,
      overlayText: scene.overlayText ?? "",
      transitionOut: scene.transitionOut,
    })),
  };
}

export function dockerRunArgs(opts: RemotionRendererOptions, projectRoot: string, workDir: string, jobPath: string): string[] {
  const args = ["run", "--rm", "--network", "none"];
  if (opts.cpus) args.push("--cpus", opts.cpus);
  if (opts.memory) args.push("--memory", opts.memory);
  if (opts.shmSize) args.push("--shm-size", opts.shmSize);
  args.push("--tmpfs", "/tmp:rw,size=2g");
  args.push("-v", `${projectRoot}:/work:ro`);
  args.push("-v", `${workDir}:/render`);
  args.push("-e", `REMOTION_JOB=/render/${path.basename(jobPath)}`);
  if (opts.concurrency) args.push("-e", `REMOTION_CONCURRENCY=${opts.concurrency}`);
  args.push(remotionImageRef(opts));
  // The image ENTRYPOINT is `node dist/render.js`; the job path is the only argument.
  args.push(`/render/${path.basename(jobPath)}`);
  return args;
}

/**
 * Ordered image references to try, most specific first: a configured digest pin
 * only helps when the image was pushed; otherwise `image@sha256:<imageId>` never
 * resolves and we must fall back to the plain tag.
 */
export function imageRefCandidates(opts: Pick<RemotionRendererOptions, "image" | "imageDigest">): string[] {
  const pinned = remotionImageRef(opts);
  return pinned === opts.image ? [opts.image] : [pinned, opts.image];
}

async function resolveImageRef(
  opts: RemotionRendererOptions,
): Promise<{ ref: string; pinned: boolean; ok: boolean }> {
  const candidates = imageRefCandidates(opts);
  for (const candidate of candidates) {
    const inspected = await runCapture("docker", ["image", "inspect", candidate], 20_000);
    if (inspected.code === 0) {
      return { ref: candidate, pinned: candidate !== opts.image, ok: true };
    }
  }
  return { ref: candidates[0], pinned: candidates.length > 1, ok: false };
}

export function createRemotionDockerRenderer(opts: RemotionRendererOptions): VisualRenderer {
  return {
    id: "remotion-docker",
    async isAvailable(): Promise<RendererAvailability> {
      if (!(await dockerAvailable())) {
        return { ok: false, code: "DOCKER_DOWN", reason: "Docker daemon is not available" };
      }
      const resolved = await resolveImageRef(opts);
      if (!resolved.ok) {
        return {
          ok: false,
          code: "REMOTION_IMAGE_MISSING",
          reason: `Docker image not found: ${resolved.ref}. Build it from containers/remotion-renderer.`,
        };
      }
      return { ok: true };
    },
    async render(req: VisualRenderRequest): Promise<VisualRenderResult> {
      const started = Date.now();
      if (!(await dockerAvailable())) {
        throw new RendererEnvironmentError("DOCKER_DOWN", "Docker daemon is not available");
      }
      const resolved = await resolveImageRef(opts);
      if (!resolved.ok) {
        throw new RendererEnvironmentError(
          "REMOTION_IMAGE_MISSING",
          `Docker image not found: ${resolved.ref}. Build it from containers/remotion-renderer.`,
        );
      }
      const jobPath = path.join(req.workDir, "remotion-job.json");
      await writeFile(jobPath, `${JSON.stringify(renderJob(req.manifest, req), null, 2)}\n`, "utf8");
      const runOpts: RemotionRendererOptions = resolved.pinned ? opts : { ...opts, imageDigest: "" };
      const args = dockerRunArgs(runOpts, req.projectRoot, req.workDir, jobPath);
      const totalFrames = Math.max(1, Math.round((req.manifest.output.durationMs / 1000) * req.size.fps));
      const warnings: string[] = [];

      await new Promise<void>((resolve, reject) => {
        const child: ChildProcess = spawn("docker", args, { shell: false, windowsHide: true });
        let stderr = "";
        let stdoutBuffer = "";
        let settled = false;
        let killTimer: NodeJS.Timeout | null = null;
        const timeoutMs = opts.timeoutMs ?? 1_800_000;
        const finish = (err?: Error) => {
          if (settled) return;
          settled = true;
          if (killTimer) clearTimeout(killTimer);
          req.signal?.removeEventListener("abort", onAbort);
          if (err) reject(err);
          else resolve();
        };
        const onAbort = () => {
          child.kill("SIGKILL");
          finish(new Error("Render cancelled"));
        };
        req.signal?.addEventListener("abort", onAbort, { once: true });
        if (req.signal?.aborted) {
          onAbort();
          return;
        }
        killTimer = setTimeout(() => {
          child.kill("SIGKILL");
          finish(new RendererEnvironmentError("REMOTION_TIMEOUT", `Remotion render exceeded ${timeoutMs}ms`));
        }, timeoutMs);
        child.stdout?.on("data", (chunk: Buffer) => {
          stdoutBuffer += chunk.toString("utf8");
          const lines = stdoutBuffer.split(/\r?\n/);
          stdoutBuffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.trim()) continue;
            try {
              const event = JSON.parse(line) as {
                type?: string;
                progress?: number;
                frame?: number;
                totalFrames?: number;
                message?: string;
                code?: string;
              };
              if (event.type === "progress" && typeof event.progress === "number") {
                req.onProgress?.({
                  value: Math.max(0, Math.min(1, event.progress)),
                  frame: event.frame,
                  totalFrames: event.totalFrames ?? totalFrames,
                  message: event.message,
                });
              }
              if (event.type === "warning" && event.message) warnings.push(event.message);
              if (event.type === "error") {
                finish(new RendererEnvironmentError(event.code ?? "REMOTION_RENDER_FAILED", event.message ?? "Remotion render failed"));
              }
            } catch {
              /* non-JSON worker output is ignored */
            }
          }
        });
        child.stderr?.on("data", (chunk: Buffer) => {
          stderr += chunk.toString("utf8");
        });
        child.on("error", (err) => finish(new RendererEnvironmentError("DOCKER_MISSING", String(err))));
        child.on("close", (code) => {
          if (settled) return;
          if (code === 0) finish();
          else finish(new RendererEnvironmentError("REMOTION_RENDER_FAILED", (stderr || `docker run exited ${code}`).slice(-1800)));
        });
      });

      const videoPath = path.join(req.workDir, "visual.mp4");
      try {
        await access(videoPath);
      } catch {
        throw new RendererEnvironmentError("REMOTION_OUTPUT_MISSING", "Remotion worker did not produce visual.mp4");
      }
      req.onProgress?.({ value: 1, message: "visual-ready", frame: totalFrames, totalFrames });
      return {
        videoPath,
        meta: {
          id: "remotion-docker",
          version: REMOTION_RENDERER_VERSION,
          image: opts.image,
          imageDigest: opts.imageDigest,
          renderMs: Date.now() - started,
          warnings,
        },
      };
    },
  };
}
