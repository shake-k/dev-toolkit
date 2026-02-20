#!/usr/bin/env node

import { Command } from "commander";
import { logger } from "./lib/logger.js";

async function handleCommand(
  commandPath: string,
  options: unknown
): Promise<void> {
  try {
    const { run } = await import(commandPath);
    await run(options);
  } catch (error) {
    logger.error(
      `Command failed: ${error instanceof Error ? error.message : "Unknown error"}`
    );
    process.exit(1);
  }
}

const program = new Command();

program
  .name("devkit")
  .description("CLI tool that automates developer documentation tasks")
  .version("1.0.0");

program
  .command("readme")
  .description("Analyze codebase and generate a comprehensive README.md")
  .option("-o, --output <path>", "Output file path", "README.md")
  .option("--dry-run", "Preview without writing to file")
  .action(async (options) => {
    await handleCommand("./commands/readme/index.js", options);
  });

program
  .command("audit")
  .description("Scan for documentation gaps in the codebase")
  .option("-d, --dir <path>", "Directory to audit", ".")
  .option("--json", "Output results as JSON")
  .action(async (options) => {
    await handleCommand("./commands/audit/index.js", options);
  });

program
  .command("scaffold")
  .description("Generate boilerplate config files based on detected stack")
  .option("--force", "Overwrite existing config files")
  .option("--dry-run", "Preview without writing files")
  .action(async (options) => {
    await handleCommand("./commands/scaffold/index.js", options);
  });

program.parse();
