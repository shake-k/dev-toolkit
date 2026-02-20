import * as fs from "fs";
import * as path from "path";
import { logger } from "./logger.js";

export interface WalkOptions {
  ignore?: string[];
  extensions?: string[];
  includeDirectories?: boolean;
}

const DEFAULT_IGNORE = [
  "node_modules",
  ".git",
  "dist",
  "build",
  "coverage",
  ".next",
  ".nuxt",
];

export async function walkDirectory(
  dir: string,
  options: WalkOptions = {}
): Promise<string[]> {
  const ignore = options.ignore ?? DEFAULT_IGNORE;
  const results: string[] = [];
  const baseDir = await fs.promises.realpath(dir);

  async function walk(currentDir: string): Promise<void> {
    try {
      const entries = await fs.promises.readdir(currentDir, {
        withFileTypes: true,
      });

      for (const entry of entries) {
        if (ignore.includes(entry.name)) continue;

        const fullPath = path.join(currentDir, entry.name);

        // Protect against path traversal
        try {
          const realPath = await fs.promises.realpath(fullPath);
          if (!realPath.startsWith(baseDir)) {
            logger.warn(`Skipping path outside base directory: ${fullPath}`);
            continue;
          }
        } catch {
          // Broken symlink or inaccessible file - skip it
          continue;
        }

        if (entry.isDirectory()) {
          if (options.includeDirectories) {
            results.push(fullPath);
          }
          await walk(fullPath);
        } else if (entry.isFile()) {
          if (options.extensions && options.extensions.length > 0) {
            const ext = path.extname(entry.name);
            if (options.extensions.includes(ext)) {
              results.push(fullPath);
            }
          } else if (!options.extensions) {
            results.push(fullPath);
          }
          // extensions: [] means "no files" — used to collect directories only
        }
      }
    } catch (error) {
      logger.warn(
        `Cannot read directory ${currentDir}: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }
  }

  await walk(baseDir);
  return results;
}

export async function readFileContent(filePath: string): Promise<string | null> {
  try {
    return await fs.promises.readFile(filePath, "utf-8");
  } catch (error) {
    logger.warn(
      `Cannot read file ${filePath}: ${error instanceof Error ? error.message : "Unknown error"}`
    );
    return null;
  }
}

export async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.promises.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export interface WriteOptions {
  dryRun?: boolean;
  backup?: boolean;
}

export async function writeFile(
  filePath: string,
  content: string,
  options: WriteOptions = {}
): Promise<boolean> {
  if (options.dryRun) {
    return true;
  }

  try {
    if (options.backup && (await fileExists(filePath))) {
      const backupPath = `${filePath}.bak`;
      await fs.promises.copyFile(filePath, backupPath);
    }

    await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
    await fs.promises.writeFile(filePath, content, "utf-8");
    return true;
  } catch (error) {
    logger.error(
      `Cannot write file ${filePath}: ${error instanceof Error ? error.message : "Unknown error"}`
    );
    return false;
  }
}

export function getRelativePath(from: string, to: string): string {
  return path.relative(from, to).split(path.sep).join("/");
}
