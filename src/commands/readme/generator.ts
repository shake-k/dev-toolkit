import type { ProjectAnalysis } from "./analyzer.js";
import { templates } from "./templates.js";

export function generateReadme(analysis: ProjectAnalysis): string {
  const sections: string[] = [];

  // Title
  sections.push(templates.title(analysis.name));

  // Description
  if (analysis.description) {
    sections.push(templates.description(analysis.description));
  }

  // Tech Stack
  sections.push(templates.techStack(analysis.stack));

  // Installation
  const isCLI = analysis.projectType === "cli";
  sections.push(
    templates.installation(
      analysis.stack.packageManager,
      analysis.name,
      isCLI
    )
  );

  // Usage
  const binName = getBinName(analysis.packageJson.bin);
  sections.push(
    templates.usage(
      analysis.projectType,
      analysis.name,
      binName,
      analysis.publicAPI
    )
  );

  // Scripts (only if non-default scripts exist)
  if (Object.keys(analysis.scripts).length > 0) {
    sections.push(templates.scripts(analysis.scripts));
  }

  // API (only for libraries with exports)
  if (
    analysis.projectType === "library" &&
    analysis.publicAPI.length > 0
  ) {
    sections.push(templates.api(analysis.publicAPI));
  }

  // Development
  sections.push(
    templates.development(
      analysis.stack.packageManager,
      analysis.hasTests,
      analysis.stack.testFramework
    )
  );

  // Testing (only if test framework detected)
  if (analysis.hasTests && analysis.stack.testFramework) {
    sections.push(templates.testing(analysis.stack.testFramework));
  }

  // CI (only if CI detected)
  if (analysis.hasCI) {
    sections.push(templates.ci());
  }

  // Repository (if available)
  if (analysis.packageJson.repository) {
    const repo =
      typeof analysis.packageJson.repository === "string"
        ? analysis.packageJson.repository
        : analysis.packageJson.repository.url;
    if (repo) {
      sections.push(templates.repository(repo));
    }
  }

  // License
  if (analysis.packageJson.license) {
    sections.push(templates.license(analysis.packageJson.license));
  }

  // Join sections with proper spacing
  return sections.filter((s) => s.trim()).join("\n");
}

function getBinName(bin: string | Record<string, string> | undefined): string | undefined {
  if (!bin) return undefined;
  if (typeof bin === "string") return undefined; // Use package name as fallback
  return Object.keys(bin)[0]; // First bin command
}
