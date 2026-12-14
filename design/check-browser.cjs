// Run with npm run design:browser. This opens only the local sample page.
// No market server, test account or additional browser package is needed.
const { app, BrowserWindow } = require('electron');
const { mkdtempSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

function exercise(mode) {
  const one = selector => {
    const element = document.querySelector(selector);
    if (!element) throw new Error('Missing ' + selector);
    return element;
  };
  const count = selector => document.querySelectorAll(selector).length;
  const check = (ok, message) => {
    if (!ok) throw new Error(mode + ' @ ' + window.innerWidth + 'px — ' + message);
  };
  const click = selector => one(selector).click();
  const switchView = name => click('[data-view="' + name + '"]');
  const label = () => one('.md-price .split-flap').getAttribute('aria-label');
  const enter = value => {
    const input = one('.md-find input');
    input.focus();
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  document.querySelector('[aria-label="Animation anhalten"]')?.click();
  switchView(mode);
  check(one('.md-desk').dataset.mode === mode, 'wrong mode');
  check(count('.md-row') === 12, 'initial symbols');
  if (mode === 'parkett') {
    click('[data-symbol="ASML"]');
    const before = label();
    click('[aria-label="Nächster Beispielkurs"]');
    const pair = [before, label()].sort();
    check(pair.join(' / ') === '1.000,04 / 999,98', 'thousands carry');
    click('[aria-label="Nächster Beispielkurs"]');
    check(label() === before, 'reverse carry');
    click('[data-symbol="NVDA"]');
  }
  if (mode === 'fokus') {
    click('[data-range="1mo"]');
    check(count('.md-candle line') === 23, 'candle wicks');
    click('[aria-label="Linienchart"]');
    check(count('.md-candle') === 0 && count('.md-last') === 1, 'line chart');
    click('[aria-label="Kerzenchart"]');
    click('[data-range="1d"]');
    check(count('.md-candle') === 79, 'daily candles');
  }
  if (mode === 'journal') {
    check(count('.md-ranking') === 5, 'ranking');
    click('.md-ranking');
    check(one('.md-company').textContent.includes('NVIDIA'), 'ranking selection');
  }
  const plot = one('.md-plot');
  plot.focus();
  for (const key of ['Home', 'ArrowRight', 'Escape']) {
    plot.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  }
  check(plot.getAttribute('aria-valuenow') === '1' && !plot.classList.contains('md-reading'), 'chart keyboard');
  enter('asml');
  check(count('.md-row') === 1 && one('.md-row').dataset.symbol === 'ASML', 'search');
  check(document.activeElement === one('.md-find input'), 'search focus');
  enter('zz-no-hits');
  check(count('.md-row') === 0, 'empty result');
  click('.md-empty button');
  check(count('.md-row') === 12, 'reset filter');
  click('[data-symbol="NVDA"]');
  click('.md-focus-head button');
  check(one('#detail').open, 'details');
  click('#detail button:last-child');
  check(!one('#detail').open, 'closing details');

  const page = document.documentElement;
  check(page.scrollWidth <= page.clientWidth + 1, 'horizontal page overflow');
  const list = one('.md-scroll');
  check(list.scrollWidth <= list.clientWidth + 1, 'horizontal quote list overflow');
  const graph = one('.md-plot').getBoundingClientRect();
  check(graph.width > 100 && graph.height > 100, 'empty chart area');
  if (mode === 'parkett') {
    for (const digits of document.querySelectorAll('.md-listed-price .split-flap')) {
      const area = digits.parentElement.getBoundingClientRect();
      const quote = digits.getBoundingClientRect();
      check(quote.left >= area.left - 1 && quote.right <= area.right + 1, 'clipped price');
    }
  }
  check(!/NaN|undefined|Infinity/.test(one('#preview').textContent), 'invalid quote');
  document.activeElement?.blur();
  window.scrollTo(0, 0);
  one('.md-scroll').scrollTop = 0;
}

async function run() {
  const output = process.argv.includes('--screenshots')
    ? mkdtempSync(join(tmpdir(), 'stockanalyzer-preview-')) : null;
  if (output) console.log('PNG output', output);
  const win = new BrowserWindow({
    show: false, frame: false, useContentSize: true, enableLargerThanScreen: true,
    webPreferences: { backgroundThrottling: false, nodeIntegration: false, sandbox: true, contextIsolation: true },
  });
  const page = win.webContents;
  try {
    await win.loadFile(join(__dirname, 'StockAnalyzer-Pro.html'));
    for (const [width, height] of [[1440, 960], [1366, 768], [1024, 768], [820, 980], [390, 844], [320, 700]]) {
      win.setContentSize(width, height);
      // Wait until Chromium has received the new viewport and applied container queries.
      let resized = false;
      for (let attempt = 0; attempt < 50; attempt++) {
        const [w, h] = await page.executeJavaScript('[innerWidth, innerHeight]');
        if (Math.abs(w - width) <= 1 && Math.abs(h - height) <= 1) { resized = true; break; }
        await new Promise(resolve => setTimeout(resolve, 40));
      }
      if (!resized) throw new Error('Could not set viewport to ' + width + ' × ' + height);
      for (const mode of ['parkett', 'fokus', 'journal']) {
        await page.executeJavaScript('(' + exercise.toString() + ')(' + JSON.stringify(mode) + ')');
        if (output) {
          await new Promise(resolve => setTimeout(resolve, 400));
          const shot = await page.capturePage();
          if (shot.isEmpty()) throw new Error('No screenshot for ' + mode);
          writeFileSync(join(output, mode + '-' + width + '.png'), shot.toPNG());
        }
        console.log('OK', mode, width, height);
      }
    }
  } finally {
    win.destroy();
  }
}

app.on('window-all-closed', () => {});
app.whenReady().then(run).then(() => app.exit(0), error => {
  console.error(error);
  app.exit(1);
});
