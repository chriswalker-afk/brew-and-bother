import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const roots = ["src", "tests", "tools", "vite.config.ts", "playwright.config.ts"];
const problems = [];
function walk(path) {
  if (!/\.[a-z]+$/i.test(path)) {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      if (entry.isDirectory() || /\.(ts|mjs|css)$/.test(entry.name)) walk(join(path, entry.name));
    }
    return;
  }
  const source = readFileSync(path, "utf8");
  if (!source.endsWith("\n")) problems.push(path + ": missing final newline");
  source.split("\n").forEach((line, i) => {
    if (/[ \t]+$/.test(line)) problems.push(path + ":" + (i + 1) + ": trailing whitespace");
  });
  if (path.endsWith(".ts")) {
    const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
    function visit(node) {
      if (node.kind === ts.SyntaxKind.AnyKeyword || node.kind === ts.SyntaxKind.DebuggerStatement) {
        const line = ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1;
        problems.push(path + ":" + line + ": disallowed any/debugger");
      }
      ts.forEachChild(node, visit);
    }
    visit(ast);
    if (/@ts-(ignore|nocheck)/.test(source)) problems.push(path + ": suppressed type safety");
  }
}
for (const root of roots) walk(root);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
} else {
  console.log("Source lint passed (format, explicit any/debugger and type-suppression checks).");
}
