import * as path from "path";
import { readFileContent, fileExists } from "./fs-utils.js";

export interface StackInfo {
  language: "typescript" | "javascript" | "unknown";
  framework: string | null;
  testFramework: string | null;
  packageManager: "npm" | "yarn" | "pnpm" | "unknown";
  hasEslint: boolean;
  hasPrettier: boolean;
  hasTsConfig: boolean;
}

interface PackageJson {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  scripts?: Record<string, string>;
}

export async function detectStack(dir: string): Promise<StackInfo> {
  const stack: StackInfo = {
    language: "unknown",
    framework: null,
    testFramework: null,
    packageManager: "unknown",
    hasEslint: false,
    hasPrettier: false,
    hasTsConfig: false,
  };

  const packageJsonPath = path.join(dir, "package.json");
  const packageJsonContent = await readFileContent(packageJsonPath);

  if (!packageJsonContent) {
    return stack;
  }

  let pkg: PackageJson;
  try {
    pkg = JSON.parse(packageJsonContent);
  } catch {
    return stack;
  }

  const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };

  // Detect language
  stack.language = await detectLanguage(dir, allDeps);

  // Detect framework
  stack.framework = detectFramework(allDeps);

  // Detect test framework
  stack.testFramework = detectTestFramework(allDeps);

  // Detect package manager
  stack.packageManager = await detectPackageManager(dir);

  // Detect config files
  stack.hasEslint = await hasEslintConfig(dir);
  stack.hasPrettier = await hasPrettierConfig(dir);
  stack.hasTsConfig = await fileExists(path.join(dir, "tsconfig.json"));

  return stack;
}

async function detectLanguage(
  dir: string,
  deps: Record<string, string>
): Promise<"typescript" | "javascript" | "unknown"> {
  if (deps["typescript"] || (await fileExists(path.join(dir, "tsconfig.json")))) {
    return "typescript";
  }
  if (await fileExists(path.join(dir, "package.json"))) {
    return "javascript";
  }
  return "unknown";
}

function detectFramework(deps: Record<string, string>): string | null {
  const frameworks: Record<string, string> = {
    next: "Next.js",
    react: "React",
    vue: "Vue",
    "@angular/core": "Angular",
    svelte: "Svelte",
    express: "Express",
    fastify: "Fastify",
    koa: "Koa",
    hono: "Hono",
    "nuxt": "Nuxt",
  };

  for (const [pkg, name] of Object.entries(frameworks)) {
    if (deps[pkg]) return name;
  }
  return null;
}

function detectTestFramework(deps: Record<string, string>): string | null {
  const testFrameworks: Record<string, string> = {
    vitest: "Vitest",
    jest: "Jest",
    mocha: "Mocha",
    ava: "AVA",
    "@playwright/test": "Playwright",
    cypress: "Cypress",
  };

  for (const [pkg, name] of Object.entries(testFrameworks)) {
    if (deps[pkg]) return name;
  }
  return null;
}

async function detectPackageManager(
  dir: string
): Promise<"npm" | "yarn" | "pnpm" | "unknown"> {
  if (await fileExists(path.join(dir, "pnpm-lock.yaml"))) return "pnpm";
  if (await fileExists(path.join(dir, "yarn.lock"))) return "yarn";
  if (await fileExists(path.join(dir, "package-lock.json"))) return "npm";
  return "unknown";
}

async function hasEslintConfig(dir: string): Promise<boolean> {
  const eslintFiles = [
    ".eslintrc",
    ".eslintrc.js",
    ".eslintrc.cjs",
    ".eslintrc.json",
    ".eslintrc.yml",
    "eslint.config.js",
    "eslint.config.mjs",
  ];
  for (const file of eslintFiles) {
    if (await fileExists(path.join(dir, file))) return true;
  }
  return false;
}

async function hasPrettierConfig(dir: string): Promise<boolean> {
  const prettierFiles = [
    ".prettierrc",
    ".prettierrc.js",
    ".prettierrc.cjs",
    ".prettierrc.json",
    ".prettierrc.yml",
    "prettier.config.js",
    "prettier.config.mjs",
  ];
  for (const file of prettierFiles) {
    if (await fileExists(path.join(dir, file))) return true;
  }
  return false;
}
