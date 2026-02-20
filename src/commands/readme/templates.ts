import type { ExportInfo } from "../../lib/parser.js";
import type { StackInfo } from "../../lib/detector.js";

export const templates = {
  title(name: string): string {
    return `# ${name}\n`;
  },

  description(desc: string): string {
    if (!desc) return "";
    return `\n> ${desc}\n`;
  },

  techStack(stack: StackInfo): string {
    const items: string[] = [];

    if (stack.language !== "unknown") {
      items.push(stack.language === "typescript" ? "TypeScript" : "JavaScript");
    }

    if (stack.framework) {
      items.push(stack.framework);
    }

    if (stack.testFramework) {
      items.push(stack.testFramework);
    }

    if (items.length === 0) return "";

    return `\n## Tech Stack\n\n${items.map((item) => `- ${item}`).join("\n")}\n`;
  },

  installation(packageManager: string, packageName: string, isCLI: boolean): string {
    const pm = packageManager === "unknown" ? "npm" : packageManager;
    const installCmd = pm === "npm" ? "npm install" : pm === "yarn" ? "yarn add" : "pnpm add";

    if (isCLI) {
      return `\n## Installation\n\n\`\`\`bash\n${installCmd} -g ${packageName}\n\`\`\`\n`;
    }

    return `\n## Installation\n\n\`\`\`bash\n${installCmd} ${packageName}\n\`\`\`\n`;
  },

  usage(
    projectType: "library" | "cli" | "app" | "unknown",
    packageName: string,
    binName?: string,
    exports?: ExportInfo[]
  ): string {
    if (projectType === "cli") {
      return `\n## Usage\n\n\`\`\`bash\n${binName || packageName} [command] [options]\n\`\`\`\n\nRun \`${binName || packageName} --help\` for more information.\n`;
    }

    if (projectType === "library" && exports && exports.length > 0) {
      const firstExport = exports[0];
      const importExample =
        firstExport.kind === "function" || firstExport.kind === "class"
          ? `import { ${firstExport.name} } from '${packageName}'`
          : `import type { ${firstExport.name} } from '${packageName}'`;

      return `\n## Usage\n\n\`\`\`typescript\n${importExample}\n\`\`\`\n`;
    }

    if (projectType === "app") {
      return `\n## Usage\n\nRefer to the documentation for usage instructions.\n`;
    }

    return "";
  },

  scripts(scripts: Record<string, string>): string {
    if (Object.keys(scripts).length === 0) return "";

    const scriptList = Object.entries(scripts)
      .map(([name, command]) => `- \`npm run ${name}\` - ${command}`)
      .join("\n");

    return `\n## Available Scripts\n\n${scriptList}\n`;
  },

  api(exports: ExportInfo[], limit = 10): string {
    if (exports.length === 0) return "";

    const documented = exports.filter((e) => e.hasJSDoc);
    const undocumented = exports.filter((e) => !e.hasJSDoc);

    // Show documented exports first, then undocumented
    const sorted = [...documented, ...undocumented].slice(0, limit);

    const apiList = sorted
      .map((exp) => {
        const kindBadge = exp.kind.charAt(0).toUpperCase() + exp.kind.slice(1);
        return `### ${exp.name}\n\n**Type**: ${kindBadge}\n${exp.hasJSDoc ? "\n*Documented*" : "\n*No documentation available*"}\n`;
      })
      .join("\n");

    const truncated = exports.length > limit ? `\n*...and ${exports.length - limit} more exports*\n` : "";

    return `\n## API\n\n${apiList}${truncated}`;
  },

  development(
    packageManager: string,
    hasTests: boolean,
    testFramework: string | null
  ): string {
    const pm = packageManager === "unknown" ? "npm" : packageManager;
    const installCmd = pm === "npm" ? "npm install" : pm === "yarn" ? "yarn" : "pnpm install";

    let content = `\n## Development\n\n1. Clone the repository\n2. Install dependencies:\n   \`\`\`bash\n   ${installCmd}\n   \`\`\`\n`;

    if (hasTests) {
      const testCmd = pm === "npm" ? "npm test" : pm === "yarn" ? "yarn test" : "pnpm test";
      content += `3. Run tests:\n   \`\`\`bash\n   ${testCmd}\n   \`\`\`\n`;
    }

    return content;
  },

  testing(testFramework: string): string {
    return `\n## Testing\n\nThis project uses ${testFramework} for testing.\n\n\`\`\`bash\nnpm test\n\`\`\`\n`;
  },

  license(license?: string): string {
    if (!license) return "";
    return `\n## License\n\n${license}\n`;
  },

  ci(): string {
    return `\n## CI/CD\n\nThis project uses continuous integration for automated testing and deployment.\n`;
  },

  repository(repo: string): string {
    // Handle both string and object formats
    let repoUrl = repo.trim();

    // Clean up git URL formats
    if (repoUrl.startsWith("git+")) {
      repoUrl = repoUrl.replace("git+", "");
    }
    if (repoUrl.endsWith(".git")) {
      repoUrl = repoUrl.replace(/\.git$/, "");
    }

    // Convert SSH format to HTTPS for markdown links
    if (repoUrl.startsWith("git@github.com:")) {
      repoUrl = repoUrl.replace("git@github.com:", "https://github.com/");
    }

    return `\n## Repository\n\n[${repoUrl}](${repoUrl})\n`;
  },
};
