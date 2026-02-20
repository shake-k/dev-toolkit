import { logger } from "../../lib/logger.js";

interface ScaffoldOptions {
  force?: boolean;
  dryRun?: boolean;
}

export async function run(options: ScaffoldOptions): Promise<void> {
  logger.info("scaffold command not yet implemented");
  logger.info(`Options: force=${options.force}, dryRun=${options.dryRun}`);
}
