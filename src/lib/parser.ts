import * as ts from "typescript";
import { readFileContent } from "./fs-utils.js";

export interface ExportInfo {
  name: string;
  kind: "function" | "class" | "variable" | "type" | "interface" | "enum";
  hasJSDoc: boolean;
  line: number;
}

export interface FileAnalysis {
  filePath: string;
  exports: ExportInfo[];
  undocumentedCount: number;
}

export async function analyzeFile(filePath: string): Promise<FileAnalysis | null> {
  const content = await readFileContent(filePath);
  if (!content) return null;

  const sourceFile = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    true
  );

  const exports: ExportInfo[] = [];

  function visit(node: ts.Node): void {
    if (isExportedDeclaration(node)) {
      const exportInfo = extractExportInfo(node, sourceFile);
      if (exportInfo) {
        exports.push(exportInfo);
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);

  return {
    filePath,
    exports,
    undocumentedCount: exports.filter((e) => !e.hasJSDoc).length,
  };
}

function isExportedDeclaration(node: ts.Node): boolean {
  if (!ts.canHaveModifiers(node)) return false;
  const modifiers = ts.getModifiers(node);
  if (!modifiers) return false;
  return modifiers.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword);
}

function extractExportInfo(
  node: ts.Node,
  sourceFile: ts.SourceFile
): ExportInfo | null {
  const line = sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1;
  const hasJSDoc = hasJSDocComment(node);

  if (ts.isFunctionDeclaration(node) && node.name) {
    return { name: node.name.text, kind: "function", hasJSDoc, line };
  }
  if (ts.isClassDeclaration(node) && node.name) {
    return { name: node.name.text, kind: "class", hasJSDoc, line };
  }
  if (ts.isVariableStatement(node)) {
    const declaration = node.declarationList.declarations[0];
    if (ts.isIdentifier(declaration.name)) {
      return { name: declaration.name.text, kind: "variable", hasJSDoc, line };
    }
  }
  if (ts.isTypeAliasDeclaration(node)) {
    return { name: node.name.text, kind: "type", hasJSDoc, line };
  }
  if (ts.isInterfaceDeclaration(node)) {
    return { name: node.name.text, kind: "interface", hasJSDoc, line };
  }
  if (ts.isEnumDeclaration(node)) {
    return { name: node.name.text, kind: "enum", hasJSDoc, line };
  }

  return null;
}

function hasJSDocComment(node: ts.Node): boolean {
  const jsDocs = ts.getJSDocTags(node);
  if (jsDocs.length > 0) return true;

  // Check for leading comment
  const sourceFile = node.getSourceFile();
  const fullText = sourceFile.getFullText();
  const nodeStart = node.getFullStart();
  const leadingText = fullText.slice(Math.max(0, nodeStart - 500), nodeStart);

  return /\/\*\*[\s\S]*?\*\/\s*$/.test(leadingText);
}

export function findUndocumentedExports(analysis: FileAnalysis): ExportInfo[] {
  return analysis.exports.filter((e) => !e.hasJSDoc);
}
