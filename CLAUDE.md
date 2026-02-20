# dev-toolkit

A Node.js CLI tool that automates developer documentation tasks. 
Installable globally via npm.

## Stack
- Runtime: Node.js
- Language: TypeScript
- CLI Framework: Commander.js
- Package: npm (publishable)

## Commands
- Dev: `node src/index.js`
- Build: `npm run build`
- Lint: `npm run lint`
- Test locally: `npm link` then `devkit <command>`

## Key Directories
- `src/commands/` — One folder per CLI command
- `src/lib/` — Shared utilities
- `src/agents/` — Subagent definition files

## Architecture Rules
- Each command lives in its own folder under src/commands/
- Subagents are defined as .md files in .claude/agents/
- Never write to files outside the target directory

## Git Workflow
- Branch from main with feature/<short-description>
- Never commit directly to main
- After completing a task, open a PR using `gh pr create`