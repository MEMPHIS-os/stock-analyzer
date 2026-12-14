// Keep the downloadable document offline. Only the two marked blocks are
// generated. The fixtures and the DOM adapter live in the HTML itself.
import { readFileSync, writeFileSync } from 'node:fs';
import ts from 'typescript';

const url = path => new URL('../' + path, import.meta.url);
const read = path => readFileSync(url(path), 'utf8').replace(/\r\n/g, '\n');
const target = 'design/StockAnalyzer-Pro.html';
const original = read(target);

function compile(path) {
  // The preview uses a single scope and h() instead of bundling React. The
  // same presentation functions, formatting and plot geometry serve both.
  const source = read(path).replace(/^import .*?;\s*$/gm, '').replace(/^export /gm, '');
  const result = ts.transpileModule(source, {
    fileName: path,
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.None,
      jsx: ts.JsxEmit.React, jsxFactory: 'h', newLine: ts.NewLineKind.LineFeed,
    },
  });
  if (result.diagnostics?.length || /\b(?:require\(|exports\.)/.test(result.outputText)) {
    throw new Error('Cannot inline ' + path + '. Check imports and compiler diagnostics.');
  }
  return result.outputText;
}

function replaceBlock(html, name, content) {
  const opening = '/* BEGIN desk ' + name + ' */\n';
  const closing = '/* END desk ' + name + ' */';
  const start = html.indexOf(opening);
  const end = html.indexOf(closing);
  if (start < 0 || end < start || start !== html.lastIndexOf(opening) || end !== html.lastIndexOf(closing)) {
    throw new Error('Invalid marker pair for ' + name);
  }
  return html.slice(0, start + opening.length) + content + html.slice(end);
}

const styles = read('src/components/split-flap.css') + read('src/desk/desk.css');
const modules = [
  'src/desk/model.ts', 'src/formatters.ts', 'src/components/flapParts.ts', 'src/desk/DeskView.tsx',
].map(compile).join('\n');
const styled = replaceBlock(original, 'styles', styles);
const next = replaceBlock(styled, 'modules', modules + '\n');
if (process.argv.includes('--check')) {
  if (next !== original) throw new Error('Preview out of sync. Run npm run design:sync');
} else if (next !== original) {
  writeFileSync(url(target), next, 'utf8');
}
