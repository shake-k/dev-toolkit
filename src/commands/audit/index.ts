import * as path from "path";
import { logger, Spinner } from "../../lib/logger.js";
import {
  walkDirectory,
  fileExists,
  getRelativePath,
} from "../../lib/fs-utils.js";
import { analyzeFile } from "../../lib/parser.js";
import type { ExportInfo } from "../../lib/parser.js";

interface AuditOptions {
  dir: string;
  json?: boolean;
}

type Severity = "error" | "warn" | "info";

interface AuditIssue {
  severity: Severity;
  type: "missing-jsdoc" | "missing-readme";
  file: string;
  line?: number;
  symbol?: string;
  symbolKind?: string;
  message: string;
}

interface AuditReport {
  scannedDir: string;
  totalFiles: number;
  totalDirectories: number;
  issues: AuditIssue[];
  summary: {
    errors: number;
    warnings: number;
    info: number;
    total: number;
  };
}

const SEVERITY_ORDER: Record<Severity, number> = { error: 0, warn: 1, info: 2 };

function getSeverityForExport(exp: ExportInfo): Severity {
  if (exp.kind === "function" || exp.kind === "class") return "error";
  if (exp.kind === "variable") return "warn";
  return "info";
}

function printReport(report: AuditReport): void {
  const C = {
    reset: "\x1b[0m",
    bold: "\x1b[1m",
    red: "\x1b[31m",
    yellow: "\x1b[33m",
    blue: "\x1b[34m",
    gray: "\x1b[90m",
  };

  const icons: Record<Severity, string> = {
    error: `${C.red}✖ error${C.reset}`,
    warn: `${C.yellow}⚠ warn ${C.reset}`,
    info: `${C.blue}ℹ info ${C.reset}`,
  };

  const relDir =
    path.relative(process.cwd(), report.scannedDir) || ".";

  console.log();
  console.log(
    `${C.bold}Audit Report${C.reset}  ${C.gray}${relDir}${C.reset}`
  );
  console.log(
    `${C.gray}Scanned ${report.totalFiles} files in ${report.totalDirectories} directories${C.reset}`
  );
  console.log();

  if (report.issues.length === 0) {
    logger.success("No documentation gaps found!");
    console.log();
    return;
  }

  const sorted = [...report.issues].sort(
    (a, b) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      a.file.localeCompare(b.file) ||
      (a.line ?? 0) - (b.line ?? 0)
  );

  for (const issue of sorted) {
    const loc = issue.line ? `${issue.file}:${issue.line}` : issue.file;
    const locPadded = loc.padEnd(48);
    console.log(
      `  ${icons[issue.severity]}  ${C.gray}${locPadded}${C.reset}  ${issue.message}`
    );
  }

  const { errors, warnings, info, total } = report.summary;
  console.log();
  console.log(
    `${C.bold}Summary:${C.reset}  ` +
      `${C.red}${errors} error${errors !== 1 ? "s" : ""}${C.reset}  ` +
      `${C.yellow}${warnings} warning${warnings !== 1 ? "s" : ""}${C.reset}  ` +
      `${C.blue}${info} info${C.reset}  ` +
      `${C.gray}(${total} total)${C.reset}`
  );
  console.log();
}

export async function run(options: AuditOptions): Promise<void> {
  const targetDir = path.resolve(options.dir);
  const spinner = options.json
    ? null
    : new Spinner("Scanning for documentation gaps...");
  spinner?.start();

  try {
    // Collect TypeScript/JavaScript source files, excluding declaration files
    const allSourceFiles = await walkDirectory(targetDir, {
      extensions: [".ts", ".tsx", ".js", ".jsx"],
    });
    const sourceFiles = allSourceFiles.filter((f) => !f.endsWith(".d.ts"));

    // Collect all subdirectories (extensions:[] returns no files, only dirs)
    const subDirs = await walkDirectory(targetDir, {
      includeDirectories: true,
      extensions: [],
    });

    spinner?.stop();

    const issues: AuditIssue[] = [];

    // --- README checks ---

    // Root directory (error severity)
    const rootHasReadme = await fileExists(
      path.join(targetDir, "README.md")
    );
    if (!rootHasReadme) {
      issues.push({
        severity: "error",
        type: "missing-readme",
        file: ".",
        message: "Root directory is missing README.md",
      });
    }

    // Subdirectories that directly contain source files (warn severity)
    const dirsWithSource = new Set<string>(
      sourceFiles.map((f) => path.dirname(f))
    );
    dirsWithSource.delete(targetDir); // root already handled above

    for (const dir of dirsWithSource) {
      const hasReadme = await fileExists(path.join(dir, "README.md"));
      if (!hasReadme) {
        issues.push({
          severity: "warn",
          type: "missing-readme",
          file: getRelativePath(targetDir, dir),
          message: "Directory missing README.md",
        });
      }
    }

    // --- JSDoc checks ---
    for (const file of sourceFiles) {
      const analysis = await analyzeFile(file);
      if (!analysis) continue;

      const relFile = getRelativePath(targetDir, file);
      for (const exp of analysis.exports) {
        if (!exp.hasJSDoc) {
          issues.push({
            severity: getSeverityForExport(exp),
            type: "missing-jsdoc",
            file: relFile,
            line: exp.line,
            symbol: exp.name,
            symbolKind: exp.kind,
            message: `Exported ${exp.kind} '${exp.name}' is missing JSDoc`,
          });
        }
      }
    }

    const report: AuditReport = {
      scannedDir: targetDir,
      totalFiles: sourceFiles.length,
      // +1 to include the root directory itself
      totalDirectories: subDirs.length + 1,
      issues,
      summary: {
        errors: issues.filter((i) => i.severity === "error").length,
        warnings: issues.filter((i) => i.severity === "warn").length,
        info: issues.filter((i) => i.severity === "info").length,
        total: issues.length,
      },
    };

    if (options.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      printReport(report);
    }

    // Explicit exit ensures no dangling async handles keep the process alive
    process.exit(report.summary.errors > 0 ? 1 : 0);
  } catch (error) {
    const msg = `Audit failed: ${error instanceof Error ? error.message : "Unknown error"}`;
    if (spinner) {
      spinner.fail(msg);
    } else {
      logger.error(msg);
    }
    process.exit(1);
  }
}
