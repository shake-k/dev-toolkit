import { logger, Spinner } from "../../lib/logger.js";
import { writeFile } from "../../lib/fs-utils.js";
import { analyzeProject } from "./analyzer.js";
import { generateReadme } from "./generator.js";

interface ReadmeOptions {
  output: string;
  dryRun?: boolean;
}

export async function run(options: ReadmeOptions): Promise<void> {
  // Validate output path
  if (!options.dryRun && (!options.output || !options.output.trim())) {
    logger.error("Output path cannot be empty");
    process.exit(1);
  }

  const spinner = new Spinner("Analyzing codebase...");

  try {
    spinner.start();

    // Analyze the project
    const analysis = await analyzeProject(process.cwd());

    spinner.stop("Analysis complete");

    // Generate README markdown
    const readme = generateReadme(analysis);

    // Handle dry-run or write to file
    if (options.dryRun) {
      logger.info("Preview mode - README content:");
      logger.dim("─".repeat(80));
      console.log(readme);
      logger.dim("─".repeat(80));
    } else {
      const success = await writeFile(options.output, readme);

      if (success) {
        logger.success(`README generated: ${options.output}`);
      } else {
        logger.error(`Failed to write ${options.output}`);
        process.exit(1);
      }
    }
  } catch (error) {
    spinner.fail("Analysis failed");
    logger.error(
      error instanceof Error ? error.message : "Unknown error occurred"
    );
    process.exit(1);
  }
}
