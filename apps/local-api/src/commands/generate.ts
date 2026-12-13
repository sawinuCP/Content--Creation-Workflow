import { Command } from "commander";
import { loadAppConfig, projectDir } from "@content-workflow/local-storage";
import { buildStageRuntime } from "../runtime-factory.js";

function requireId(id: unknown): string {
  if (!id || typeof id !== "string") throw new Error("--id is required");
  if (!/^[a-z0-9][a-z0-9-]{1,80}$/i.test(id)) {
    throw new Error("project id must be letters, numbers, and dashes");
  }
  return id;
}

export function registerGenerateCommands(program: Command): void {
  const project = program.commands.find((c) => c.name() === "project");
  if (!project) throw new Error("project command must be registered first");

  project
    .command("generate-brief")
    .requiredOption("--id <id>")
    .requiredOption("--idea <idea>")
    .option("--mock", "use fixture Claude responses (no API key)", false)
    .action(async (opts: { id: string; idea: string; mock?: boolean }) => {
      const cfg = await loadAppConfig();
      const runtime = await buildStageRuntime(Boolean(opts.mock));
      const result = await runtime.generateBrief(projectDir(cfg.root, requireId(opts.id)), opts.idea);
      console.log(JSON.stringify({ ok: true, model: result.model, brief: result.brief }, null, 2));
    });

  project
    .command("generate-script")
    .requiredOption("--id <id>")
    .option("--mock", "use fixture Claude responses (no API key)", false)
    .action(async (opts: { id: string; mock?: boolean }) => {
      const cfg = await loadAppConfig();
      const runtime = await buildStageRuntime(Boolean(opts.mock));
      const result = await runtime.generateScript(projectDir(cfg.root, requireId(opts.id)));
      console.log(JSON.stringify({ ok: true, model: result.model, script: result.script }, null, 2));
    });

  project
    .command("workflow-help")
    .requiredOption("--id <id>")
    .requiredOption("--question <question>")
    .option("--mock", "use fixture Claude responses (no API key)", false)
    .action(async (opts: { id: string; question: string; mock?: boolean }) => {
      const cfg = await loadAppConfig();
      const runtime = await buildStageRuntime(Boolean(opts.mock));
      const result = await runtime.workflowHelp(projectDir(cfg.root, requireId(opts.id)), opts.question);
      console.log(
        JSON.stringify(
          { ok: true, skill: result.skill, model: result.model, recommendation: result.recommendation },
          null,
          2,
        ),
      );
    });
}
