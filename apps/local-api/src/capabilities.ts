import { spawn } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { loadFeatureFlags, repoRootFromHere, type AppConfig } from "@content-workflow/local-storage";

export type DockerCapability = {
  available: boolean;
  version?: string;
  reason?: string;
};

export type MfaCapability = {
  mode: "off" | "on" | "auto";
  image: string;
  imageDigest?: string;
  modelsReady: boolean;
};

export type RemotionCapability = {
  /** Whether Remotion is the default renderer (opt-in flag or config default). */
  enabled: boolean;
  /** Docker is up and the renderer image is present locally. */
  available: boolean;
  /** The configured image exists in the local Docker daemon. */
  imagePresent: boolean;
  image: string;
  imageDigest?: string;
};

export type Capabilities = {
  docker: DockerCapability;
  mfa: MfaCapability;
  remotion: RemotionCapability;
};

let dockerCache: { at: number; value: DockerCapability } | null = null;

function probeDocker(timeoutMs = 1500): Promise<DockerCapability> {
  if (dockerCache && Date.now() - dockerCache.at < 30_000) return Promise.resolve(dockerCache.value);
  return new Promise((resolve) => {
    let out = "";
    const child = spawn("docker", ["version", "--format", "{{.Server.Version}}"], { shell: false });
    let settled = false;
    const finish = (value: DockerCapability) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      dockerCache = { at: Date.now(), value };
      resolve(value);
    };
    const timer = setTimeout(() => {
      child.kill();
      finish({ available: false, reason: "timeout" });
    }, timeoutMs);
    child.stdout?.on("data", (chunk: Buffer) => {
      out += chunk.toString();
    });
    child.on("error", () => finish({ available: false, reason: "docker-missing" }));
    child.on("close", (code) => {
      if (code === 0) finish({ available: true, version: out.trim() });
      else finish({ available: false, reason: "docker-down" });
    });
  });
}

const remotionImageCache = new Map<string, { at: number; present: boolean }>();

function imageExists(ref: string, timeoutMs = 2000): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const child = spawn("docker", ["image", "inspect", ref], { shell: false });
    const finish = (present: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(present);
    };
    const timer = setTimeout(() => {
      child.kill();
      finish(false);
    }, timeoutMs);
    child.on("error", () => finish(false));
    child.on("close", (code) => finish(code === 0));
  });
}

/** Check the digest-qualified ref first (matches the renderer), then the tag. Cached briefly. */
async function probeRemotionImage(image: string, digest?: string): Promise<boolean> {
  const trimmed = (digest ?? "").trim();
  const candidates =
    trimmed && !image.includes("@") ? [`${image}@${trimmed}`, image] : [image];
  const now = Date.now();
  for (const ref of candidates) {
    const cached = remotionImageCache.get(ref);
    if (cached && now - cached.at < 30_000) {
      if (cached.present) return true;
      continue;
    }
    const present = await imageExists(ref);
    remotionImageCache.set(ref, { at: now, present });
    if (present) return true;
  }
  return false;
}

async function loadMfaCapability(): Promise<MfaCapability> {
  let cfg: {
    mode?: "off" | "on" | "auto";
    image?: string;
    imageDigest?: string;
    modelsRelDir?: string;
  } = {};
  try {
    cfg = JSON.parse(await readFile(path.join(repoRootFromHere(), "config", "mfa.json"), "utf8")) as typeof cfg;
  } catch {
    /* defaults below */
  }
  const modelsRel = cfg.modelsRelDir ?? "models/mfa";
  let modelsReady = false;
  try {
    await access(path.join(repoRootFromHere(), "ContentWorkflow", modelsRel, ".models-ready"));
    modelsReady = true;
  } catch {
    modelsReady = false;
  }
  return {
    mode: cfg.mode ?? "auto",
    image: cfg.image ?? "mmcauliffe/montreal-forced-aligner:v3.4.4",
    imageDigest: cfg.imageDigest,
    modelsReady,
  };
}

export async function detectCapabilities(app: AppConfig, opts?: { probeDocker?: boolean }): Promise<Capabilities> {
  const flags = await loadFeatureFlags();
  const mfa = await loadMfaCapability();
  const docker = opts?.probeDocker === false ? { available: false, reason: "not-probed" } : await probeDocker();
  const image = app.renderer?.remotion?.image ?? "content-workflow/remotion-renderer:4.0.548";
  const imageDigest = app.renderer?.remotion?.imageDigest;
  const imagePresent = docker.available ? await probeRemotionImage(image, imageDigest) : false;
  return {
    docker,
    mfa,
    remotion: {
      enabled: flags.remotionRenderer || app.renderer?.default === "remotion-docker",
      available: docker.available && imagePresent,
      imagePresent,
      image,
      imageDigest,
    },
  };
}
