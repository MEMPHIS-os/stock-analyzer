// Keep the downloadable document offline. Only the marked blocks are
// generated. The fixtures and the DOM adapter live in the HTML files themselves.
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
function updateFile(path, current, expected) {
  if (current === expected) return;
  if (process.argv.includes('--check')) throw new Error(path + ' out of sync. Run npm run design:sync');
  writeFileSync(url(path), expected, 'utf8');
}
updateFile(target, original, next);

// Share the actual portfolio, index cards, mini charts and watchlist rows with
// the desktop dashboard. The demo shell stays independent of accounts and APIs.
function section(source, start, end) {
  const offset = source.indexOf(start);
  const stop = source.indexOf(end, offset + start.length);
  if (offset === -1 || stop === -1) throw new Error('Missing source section ' + start);
  return source.slice(offset, stop);
}
const dashboardPath = 'design/Dashboard.html';
const dashboard = read(dashboardPath);
const base = read('src/index.css');
const palette = section(base, '  :root {', '\n  * {').replace(/^  /gm, '');
const ticker = section(base, '.quote-strip {', '.stock-summary {');
const ink = section(base, '[data-theme="dark"] {\n  --accent-ink:', '.app-bg .text-accent');
const cards = section(base, '.market-overview { container:', '@media (prefers-reduced-motion: reduce)');
const dashboardStyles = [palette, ticker, ink, cards, read('src/components/split-flap.css'),
  read('src/dashboard.css')].join('\n');
const dashboardModules = [
  'src/desk/model.ts', 'src/formatters.ts', 'src/components/flapParts.ts',
  'src/components/QuoteSparkline.tsx', 'src/components/MarketReadouts.tsx', 'src/components/PortfolioPanel.tsx',
].map(compile).join('\n');
const icon = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(read('build/icon.svg'));
const adapter = section(next, '// Minimal DOM adapter', "const root = document.getElementById('preview');");
const script = 'const appIcon = ' + JSON.stringify(icon) + ';\n' + dashboardModules + '\n' + adapter;
const themed = replaceBlock(dashboard, 'styles', dashboardStyles);
const generated = replaceBlock(themed, 'modules', script);
updateFile(dashboardPath, dashboard, generated);
