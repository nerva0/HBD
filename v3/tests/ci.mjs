// Запуск браузерных автотестов HBD v2 в CI: node tests/ci.mjs (нужен пакет playwright).
import { chromium } from 'playwright';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.md': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(ROOT, '.' + rel);
    if (!file.startsWith(ROOT + path.sep) && file !== ROOT) { res.writeHead(403); res.end('forbidden'); return; }
    const data = await readFile(file);
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(data);
  } catch (e) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('not found');
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

let code = 0;
let browser = null;
try {
  browser = await chromium.launch();
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String((e && e.stack) || e)));
  const consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/tests.html`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => !!window.__TEST_RESULTS__, null, { timeout: 60000 });
  const results = await page.evaluate(() => window.__TEST_RESULTS__);
  console.log(`[HBD CI] passed=${results.passed} failed=${results.failed}`);
  for (const f of results.failures || []) console.log('  FAIL: ' + f);
  for (const e of pageErrors) console.log('  PAGEERROR: ' + e);
  for (const e of consoleErrors) console.log('  CONSOLE: ' + e);
  if (results.failed > 0 || pageErrors.length > 0) code = 1;
} catch (e) {
  console.error('[HBD CI] ошибка запуска тестов:', e);
  code = 1;
} finally {
  if (browser) await browser.close();
  server.close();
}
process.exit(code);
