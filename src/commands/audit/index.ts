import { logger } from "../../lib/logger.js";

interface AuditOptions {
  dir: string;
  json?: boolean;
}

export async function run(options: AuditOptions): Promise<void> {
  logger.info("audit command not yet implemented");
  logger.info(`Options: dir=${options.dir}, json=${options.json}`);
}
