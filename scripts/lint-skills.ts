#!/usr/bin/env node
/**
 * Lint the v3 skill contract. Run with `npm run lint:skills`.
 * This script only reads source files; it never calls a model or the network.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lintSkills } from "@content-workflow/shorts-v3";

async function main(): Promise<void> {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const result = await lintSkills(repoRoot);

  for (const warning of result.warnings) console.warn(`warning: ${warning}`);
  for (const error of result.errors) console.error(`error: ${error}`);

  if (result.errors.length > 0) {
    console.error(`\n${result.errors.length} skill lint error(s) across ${result.checked} skill(s).`);
    process.exitCode = 1;
  } else {
    console.log(`Skills OK: ${result.checked} checked${result.warnings.length ? `, ${result.warnings.length} warning(s)` : ""}.`);
  }
}

void main();
