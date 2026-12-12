#!/usr/bin/env node
import { Command } from "commander";
import { registerMediaCommands, registerProjectCommands } from "./commands/project.js";
import { registerGenerateCommands } from "./commands/generate.js";
import { startLocalServer } from "./http/server.js";
import { loadAppConfig } from "@content-workflow/local-storage";

const program = new Command();
program.name("content-workflow").description("Local-first shorts workflow CLI").version("0.1.0");
registerProjectCommands(program);
registerMediaCommands(program);
registerGenerateCommands(program);
program
  .command("serve")
  .description("Start the loopback HTTP API for the local UI")
  .option("--port <port>", "port", "3847")
  .action(async (opts: { port: string }) => {
    await loadAppConfig();
    const server = await startLocalServer(Number(opts.port));
    console.log(`content-workflow API on http://127.0.0.1:${server.port}`);
  });
program.parseAsync(process.argv).catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(message);
  process.exitCode = 1;
});
