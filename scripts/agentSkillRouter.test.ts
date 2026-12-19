import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { classifyAgentIntent, loadAgentSkillRegistry, loadSelectedSkillInstructions, routeAgentSkills, type SkillRecord } from "./agentSkillRouter.js";

describe("coding-agent skill routing", () => {
  it("discovers every installed agent and legacy skill without loading their bodies", async () => {
    const registry = await loadAgentSkillRegistry();
    expect(registry.length).toBeGreaterThan(20);
    expect(registry.some((skill) => skill.id === "professional-video-graphic-design" && skill.status === "ready")).toBe(true);
    expect(registry.some((skill) => skill.origin === "legacy-v3")).toBe(true);
  });
  it("loads only a selected stage and refuses unrelated instructions", async () => {
    const route = routeAgentSkills(await loadAgentSkillRegistry(), "create_video");
    const loaded = await loadSelectedSkillInstructions(process.cwd(), route, ["professional-video-graphic-design"]);
    expect(loaded).toHaveLength(1);
    expect(loaded[0].content).toContain("focal hierarchy");
    await expect(loadSelectedSkillInstructions(process.cwd(), route, ["trending-topic-discovery"])).rejects.toThrow(/outside selected route/);
  });
  it("runs as the repository's tsx CLI", () => {
    const cli = path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");
    const run = spawnSync(process.execPath, [cli, "scripts/agentSkillRouter.ts", "--intent", "fix_render"], { encoding: "utf8" });
    expect(run.status, run.stderr).toBe(0);
    const route = JSON.parse(run.stdout);
    expect(route.skills.map((skill: { id: string }) => skill.id)).toEqual(["remotion-best-practices"]);
  });
  it.each([
    ["Find recent trending AI topics", "discover_topics", ["trending-topic-discovery"]],
    ["Write a script about a salary negotiation", "write_script", ["expert-short-scriptwriter"]],
    ["Create an MP4 from this approved script", "create_video", ["professional-video-production", "professional-video-graphic-design", "remotion-best-practices"]],
    ["Make the animation more cinematic", "improve_animation", ["professional-video-graphic-design", "remotion-best-practices"]],
    ["Fix the render error", "fix_render", ["remotion-best-practices"]],
    ["Prepare the YouTube publishing handoff", "publish_handoff", ["youtube-publishing-handoff"]],
  ] as const)("routes %s to a minimum skill set", async (request, intent, expected) => {
    const registry = await loadAgentSkillRegistry();
    const route = routeAgentSkills(registry, classifyAgentIntent(request));
    expect(route.intent).toBe(intent);
    expect(route.skills.map((skill) => skill.id)).toEqual(expected);
  });
  it("rejects circular dependencies", () => {
    const base: SkillRecord = { id: "a", name: "a", description: "a", file: "a/SKILL.md", origin: "agent", version: "1", compatible: [], intents: ["fix_render"], tasks: [], triggers: [], inputs: [], outputs: [], dependencies: ["b"], conflicts: [], tools: [], context: "", approval: "", status: "ready" };
    expect(() => routeAgentSkills([base, { ...base, id: "b", name: "b", dependencies: ["a"] }], "fix_render")).toThrow(/circular/);
  });
});
