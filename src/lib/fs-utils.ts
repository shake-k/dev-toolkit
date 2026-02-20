import * as fs from "fs";
import * as path from "path";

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

  async function walk(currentDir: string): Promise<void> {
    const entries = await fs.promises.readdir(currentDir, {
      withFileTypes: true,
    });

    for (const entry of entries) {
      if (ignore.includes(entry.name)) continue;

      const fullPath = path.join(currentDir, entry.name);

      if (entry.isDirectory()) {
        if (options.includeDirectories) {
          results.push(fullPath);
        }
        await walk(fullPath);
      } else if (entry.isFile()) {
        if (options.extensions) {
          const ext = path.extname(entry.name);
          if (options.extensions.includes(ext)) {
            results.push(fullPath);
          }
        } else {
          results.push(fullPath);
        }
      }
    }
  }

  await walk(dir);
  return results;
}

export async function readFileContent(filePath: string): Promise<string | null> {
  try {
    return await fs.promises.readFile(filePath, "utf-8");
  } catch {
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
  } catch {
    return false;
  }
}

export function getRelativePath(from: string, to: string): string {
  return path.relative(from, to);
}
