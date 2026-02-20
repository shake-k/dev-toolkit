#!/usr/bin/env node

import { Command } from "commander";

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
    const { run } = await import("./commands/readme/index.js");
    await run(options);
  });

program
  .command("audit")
  .description("Scan for documentation gaps in the codebase")
  .option("-d, --dir <path>", "Directory to audit", ".")
  .option("--json", "Output results as JSON")
  .action(async (options) => {
    const { run } = await import("./commands/audit/index.js");
    await run(options);
  });

program
  .command("scaffold")
  .description("Generate boilerplate config files based on detected stack")
  .option("--force", "Overwrite existing config files")
  .option("--dry-run", "Preview without writing files")
  .action(async (options) => {
    const { run } = await import("./commands/scaffold/index.js");
    await run(options);
  });

program.parse();
