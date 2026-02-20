import * as path from "path";
import { logger, Spinner } from "../../lib/logger.js";
import { detectStack, type StackInfo } from "../../lib/detector.js";
import { writeFile, fileExists } from "../../lib/fs-utils.js";
import { templates } from "./templates.js";

interface ScaffoldOptions {
  force?: boolean;
  dryRun?: boolean;
}

interface ConfigFile {
  name: string;
  content: string;
}

export async function run(options: ScaffoldOptions): Promise<void> {
  const spinner = new Spinner("Detecting project stack...");

  try {
    spinner.start();

    // Detect the stack
    const targetDir = process.cwd();
    const stack = await detectStack(targetDir);

    spinner.stop("Stack detected");

    // Determine which config files to generate
    const configFiles = await determineConfigFiles(stack);

    if (configFiles.length === 0) {
      logger.warn("No config files needed based on detected stack");
      return;
    }

    // Show what will be generated
    logger.info(`Will generate ${configFiles.length} config file(s):`);
    configFiles.forEach((file) => {
      logger.info(`  - ${file.name}`);
    });

    if (options.dryRun) {
      logger.info("\nDry-run mode - no files written");
      return;
    }

    // Generate config files
    let created = 0;
    let skipped = 0;
    let overwritten = 0;

    for (const configFile of configFiles) {
      // Validate filename to prevent path traversal
      if (configFile.name.includes('..') || path.isAbsolute(configFile.name)) {
        logger.error(`Invalid filename: ${configFile.name}`);
        continue;
      }

      const targetPath = path.join(targetDir, configFile.name);
      const exists = await fileExists(targetPath);

      if (exists && !options.force) {
        logger.warn(`Skipped ${configFile.name} (already exists, use --force to overwrite)`);
        skipped++;
        continue;
      }

      const success = await writeFile(targetPath, configFile.content);

      if (success) {
        if (exists) {
          logger.success(`Overwritten ${configFile.name}`);
          overwritten++;
        } else {
          logger.success(`Created ${configFile.name}`);
          created++;
        }
      } else {
        logger.error(`Failed to write ${configFile.name}`);
      }
    }

    // Summary
    logger.info(
      `\nSummary: ${created} created, ${overwritten} overwritten, ${skipped} skipped`
    );

    if (created > 0 || overwritten > 0) {
      logger.info("\nNext steps:");
      if (stack.language === "typescript" && !stack.hasTsConfig) {
        logger.info("  - Review tsconfig.json settings for your project");
      }
      if (!stack.hasEslint) {
        logger.info("  - Install ESLint: npm install -D eslint @eslint/js typescript-eslint");
      }
      if (!stack.hasPrettier) {
        logger.info("  - Install Prettier: npm install -D prettier");
      }
    }
  } catch (error) {
    spinner.fail("Stack detection failed");
    logger.error(
      error instanceof Error ? error.message : "Unknown error occurred"
    );
    process.exit(1);
  }
}

/**
 * Determines which config files should be generated based on detected stack.
 * Only includes files that don't already exist in the project.
 */
async function determineConfigFiles(stack: StackInfo): Promise<ConfigFile[]> {
  const files: ConfigFile[] = [];

  // TypeScript config
  if (stack.language === "typescript" && !stack.hasTsConfig) {
    files.push({
      name: "tsconfig.json",
      content: templates.tsconfig,
    });
  }

  // ESLint config (use .mjs for ES module syntax)
  if (!stack.hasEslint) {
    files.push({
      name: "eslint.config.mjs",
      content: templates.eslintConfig,
    });
  }

  // Prettier config (use .mjs for ES module syntax)
  if (!stack.hasPrettier) {
    files.push({
      name: "prettier.config.mjs",
      content: templates.prettierConfig,
    });

    files.push({
      name: ".prettierignore",
      content: templates.prettierIgnore,
    });
  }

  return files;
}
