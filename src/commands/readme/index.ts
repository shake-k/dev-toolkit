import { logger } from "../../lib/logger.js";

interface ReadmeOptions {
  output: string;
  dryRun?: boolean;
}

export async function run(options: ReadmeOptions): Promise<void> {
  logger.info("readme command not yet implemented");
  logger.info(`Options: output=${options.output}, dryRun=${options.dryRun}`);
}
