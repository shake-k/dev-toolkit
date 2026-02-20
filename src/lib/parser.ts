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
      const infos = extractExportInfos(node, sourceFile);
      exports.push(...infos);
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

function extractExportInfos(
  node: ts.Node,
  sourceFile: ts.SourceFile
): ExportInfo[] {
  const line = sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1;
  const hasJSDoc = hasJSDocComment(node);

  if (ts.isFunctionDeclaration(node) && node.name) {
    return [{ name: node.name.text, kind: "function", hasJSDoc, line }];
  }
  if (ts.isClassDeclaration(node) && node.name) {
    return [{ name: node.name.text, kind: "class", hasJSDoc, line }];
  }
  if (ts.isVariableStatement(node)) {
    const results: ExportInfo[] = [];
    for (const declaration of node.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name)) {
        results.push({ name: declaration.name.text, kind: "variable", hasJSDoc, line });
      } else {
        // ObjectBindingPattern / ArrayBindingPattern: report each bound name
        for (const name of extractBindingNames(declaration.name)) {
          results.push({ name, kind: "variable", hasJSDoc, line });
        }
      }
    }
    return results;
  }
  if (ts.isTypeAliasDeclaration(node)) {
    return [{ name: node.name.text, kind: "type", hasJSDoc, line }];
  }
  if (ts.isInterfaceDeclaration(node)) {
    return [{ name: node.name.text, kind: "interface", hasJSDoc, line }];
  }
  if (ts.isEnumDeclaration(node)) {
    return [{ name: node.name.text, kind: "enum", hasJSDoc, line }];
  }

  return [];
}

function extractBindingNames(pattern: ts.BindingName): string[] {
  const names: string[] = [];
  if (ts.isObjectBindingPattern(pattern)) {
    for (const element of pattern.elements) {
      if (ts.isIdentifier(element.name)) {
        names.push(element.name.text);
      }
      // Nested destructuring is skipped — JSDoc can't meaningfully cover it
    }
  } else if (ts.isArrayBindingPattern(pattern)) {
    for (const element of pattern.elements) {
      if (ts.isBindingElement(element) && ts.isIdentifier(element.name)) {
        names.push(element.name.text);
      }
    }
  }
  return names;
}

function hasJSDocComment(node: ts.Node): boolean {
  return ts.getJSDocCommentsAndTags(node).length > 0;
}

export function findUndocumentedExports(analysis: FileAnalysis): ExportInfo[] {
  return analysis.exports.filter((e) => !e.hasJSDoc);
}
