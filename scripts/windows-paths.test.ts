import { afterAll, expect, test } from "vitest";
import { cp, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadV3Configs } from "../packages/shorts-v3/src/config";

const made: string[] = [];
afterAll(async () => {
  for (const d of made) await rm(d, { recursive: true, force: true });
});

test("configs load from a repo root whose path contains spaces", async () => {
  const base = await mkdtemp(path.join(os.tmpdir(), "cw test "));
  const root = path.join(base, "my repo");
  made.push(base);
  await cp(path.resolve(__dirname, "..", "config"), path.join(root, "config"), { recursive: true });
  const cfg = await loadV3Configs(root);
  expect(cfg.channel.id).toBeTruthy();
});
