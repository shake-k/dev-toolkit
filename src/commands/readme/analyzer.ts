import * as path from "path";
import { detectStack, type StackInfo } from "../../lib/detector.js";
import { readFileContent, walkDirectory, fileExists } from "../../lib/fs-utils.js";
import { analyzeFile, type ExportInfo } from "../../lib/parser.js";
import { logger } from "../../lib/logger.js";

export interface PackageJson {
  name?: string;
  version?: string;
  description?: string;
  main?: string;
  bin?: string | Record<string, string>;
  exports?: unknown;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  license?: string;
  author?: string | { name: string };
  repository?: string | { url: string };
}

export interface ProjectAnalysis {
  name: string;
  description: string;
  stack: StackInfo;
  packageJson: PackageJson;
  mainEntryPoints: string[];
  publicAPI: ExportInfo[];
  scripts: Record<string, string>;
  hasTests: boolean;
  hasCI: boolean;
  projectType: "library" | "cli" | "app" | "unknown";
}

export async function analyzeProject(dir: string): Promise<ProjectAnalysis> {
  // Read package.json
  const packageJsonPath = path.join(dir, "package.json");
  const packageJsonContent = await readFileContent(packageJsonPath);

  if (!packageJsonContent) {
    throw new Error("No package.json found in current directory");
  }

  let packageJson: PackageJson;
  try {
    packageJson = JSON.parse(packageJsonContent);
  } catch (error) {
    throw new Error(
      `Invalid package.json - unable to parse JSON: ${error instanceof Error ? error.message : "Unknown error"}`
    );
  }

  // Detect stack
  const stack = await detectStack(dir);

  // Determine project type
  const projectType = determineProjectType(packageJson);

  // Find main entry points
  const mainEntryPoints = await findEntryPoints(dir, packageJson);

  // Analyze public API from main entry point
  const publicAPI = await extractPublicAPI(dir, mainEntryPoints);

  // Get non-default scripts
  const scripts = filterNonDefaultScripts(packageJson.scripts || {});

  // Detect tests
  const hasTests = await detectTests(dir, stack);

  // Detect CI
  const hasCI = await detectCI(dir);

  return {
    name: packageJson.name || path.basename(dir),
    description: packageJson.description || "",
    stack,
    packageJson,
    mainEntryPoints,
    publicAPI,
    scripts,
    hasTests,
    hasCI,
    projectType,
  };
}

function determineProjectType(pkg: PackageJson): "library" | "cli" | "app" | "unknown" {
  if (pkg.bin) return "cli";
  if (pkg.main || pkg.exports) return "library";
  return "app";
}

async function findEntryPoints(dir: string, pkg: PackageJson): Promise<string[]> {
  const entryPoints: string[] = [];

  // Check bin
  if (pkg.bin) {
    if (typeof pkg.bin === "string") {
      entryPoints.push(pkg.bin);
    } else {
      entryPoints.push(...Object.values(pkg.bin));
    }
  }

  // Check main
  if (pkg.main) {
    entryPoints.push(pkg.main);
  }

  // Fallback to common entry points
  if (entryPoints.length === 0) {
    const candidates = [
      "src/index.ts",
      "src/index.js",
      "index.ts",
      "index.js",
      "lib/index.ts",
      "lib/index.js",
    ];

    for (const candidate of candidates) {
      const fullPath = path.join(dir, candidate);
      if (await fileExists(fullPath)) {
        entryPoints.push(candidate);
        break;
      }
    }
  }

  return entryPoints;
}

async function extractPublicAPI(
  dir: string,
  entryPoints: string[]
): Promise<ExportInfo[]> {
  if (entryPoints.length === 0) return [];

  // Analyze the first entry point for public API
  const mainEntry = path.join(dir, entryPoints[0]);

  // Path traversal protection: ensure entry point is within project directory
  try {
    const fs = await import("fs");
    const realDir = await fs.promises.realpath(dir);
    const realEntry = await fs.promises.realpath(mainEntry);
    if (!realEntry.startsWith(realDir)) {
      logger.warn(`Skipping entry point outside project directory: ${entryPoints[0]}`);
      return [];
    }
  } catch {
    // File doesn't exist or can't be resolved
    return [];
  }

  // Only analyze TypeScript/JavaScript files
  if (!/\.(ts|js|tsx|jsx)$/.test(mainEntry)) {
    return [];
  }

  if (!(await fileExists(mainEntry))) {
    return [];
  }

  try {
    const analysis = await analyzeFile(mainEntry);
    return analysis?.exports || [];
  } catch (error) {
    logger.warn(
      `Could not analyze ${entryPoints[0]}: ${error instanceof Error ? error.message : "Unknown error"}`
    );
    return [];
  }
}

function filterNonDefaultScripts(scripts: Record<string, string>): Record<string, string> {
  const defaultScripts = new Set(["test"]);
  const filtered: Record<string, string> = {};

  for (const [name, command] of Object.entries(scripts)) {
    // Skip default placeholder test script
    if (name === "test" && command.includes("Error: no test specified")) {
      continue;
    }
    // Skip if it's a known default
    if (defaultScripts.has(name) && !command) {
      continue;
    }
    filtered[name] = command;
  }

  return filtered;
}

async function detectTests(dir: string, stack: StackInfo): Promise<boolean> {
  // Has test framework detected
  if (stack.testFramework) return true;

  // Look for test files - walk once and check for test patterns
  try {
    const files = await walkDirectory(dir, {
      extensions: [".ts", ".js"],
    });
    return files.some((f) => /\.(test|spec)\.[jt]sx?$/.test(f));
  } catch {
    // Ignore errors and return false
    return false;
  }
}

async function detectCI(dir: string): Promise<boolean> {
  const ciFiles = [
    ".github/workflows",
    ".gitlab-ci.yml",
    ".circleci/config.yml",
    "azure-pipelines.yml",
    ".travis.yml",
    "Jenkinsfile",
  ];

  for (const file of ciFiles) {
    if (await fileExists(path.join(dir, file))) {
      return true;
    }
  }

  return false;
}
