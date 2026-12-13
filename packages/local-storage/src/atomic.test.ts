import { mkdtemp, readFile, readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { writeFileAtomic, writeJsonAtomic } from "./atomic.js";

describe("atomic writes", () => {
  it("keeps the destination valid under concurrent writers", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "cw-atomic-"));
    const file = path.join(dir, "record.json");
    await Promise.all(
      Array.from({ length: 60 }, (_, i) =>
        writeJsonAtomic(file, { i, payload: "x".repeat(200) }),
      ),
    );
    const parsed = JSON.parse(await readFile(file, "utf8")) as { i: number };
    expect(typeof parsed.i).toBe("number");
    const leftovers = (await readdir(dir)).filter((n) => n.endsWith(".tmp"));
    expect(leftovers).toHaveLength(0);
  });

  it("replaces an existing file", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "cw-atomic-replace-"));
    const file = path.join(dir, "a.txt");
    await writeFileAtomic(file, "one");
    await writeFileAtomic(file, "two");
    expect(await readFile(file, "utf8")).toBe("two");
  });
});
