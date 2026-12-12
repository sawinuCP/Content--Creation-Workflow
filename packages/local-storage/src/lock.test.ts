import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { withProjectLock } from "./lock.js";

describe("project lock", () => {
  it("serializes concurrent writers", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "cw-lock-"));
    const order: number[] = [];
    await Promise.all(
      [1, 2, 3].map((n) =>
        withProjectLock(root, async () => {
          order.push(n);
          await new Promise((r) => setTimeout(r, 20));
          order.push(n * 10);
        }),
      ),
    );
    for (let i = 0; i < order.length; i += 2) {
      expect(order[i + 1]).toBe(order[i] * 10);
    }
  });
});
