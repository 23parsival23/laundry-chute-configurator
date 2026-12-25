// Automated headless Chromium visual & functional verification against the real Rust/WASM build.
// Usage (in CI): node tests/e2e/visual.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const distDir = path.resolve('web/dist');
const outDir = path.resolve('e2e-screenshots');
fs.mkdirSync(outDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const full = path.join(distDir, rel);
  if (!full.startsWith(distDir) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(full);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(full).pipe(res);
});

await new Promise((resolve) => server.listen(4173, '127.0.0.1', resolve));

const errors = [];
let browser;
try {
  browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await page.waitForSelector('#status');
  await page.waitForFunction(() => {
    const el = document.getElementById('status');
    return el && el.textContent && el.textContent.includes('Bereit');
  }, { timeout: 20000 });
  await page.waitForTimeout(400);

  // Verify non-white initial render
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  if (bg === 'rgb(255, 255, 255)' || bg === 'rgba(0, 0, 0, 0)') {
    throw new Error(`White/empty background detected on startup: ${bg}`);
  }
  await page.screenshot({ path: path.join(outDir, '01_dn300_initial.png') });

  // Open 92°
  await page.evaluate(() => {
    const el = document.getElementById('openAng');
    el.value = '92';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, '02_dn300_open92.png') });

  // Section cut XZ at y = 0
  await page.evaluate(() => {
    const el = document.getElementById('openAng');
    el.value = '0';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    const cut = document.getElementById('secCut');
    cut.checked = true;
    cut.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.click('#vFront');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, '03_dn300_section_xz.png') });

  // Disable cut, set sleeve = 220 mm, clamp = 270 deg
  await page.evaluate(() => {
    const cut = document.getElementById('secCut');
    cut.checked = false;
    cut.dispatchEvent(new Event('change', { bubbles: true }));
    const h = document.getElementById('sleeveH');
    h.value = '220';
    h.dispatchEvent(new Event('input', { bubbles: true }));
    const c = document.getElementById('clampRot');
    c.value = '270';
    c.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.click('#vIso');
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(outDir, '04_dn300_clamp270_sleeve220.png') });

  // DN 110 proportional scaling
  await page.selectOption('#preset', 'dn110');
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(outDir, '05_dn110_scaled.png') });

  // Update button banner visibility
  await page.click('#btnUpdate');
  await page.waitForTimeout(300);
  const bannerHidden = await page.evaluate(() => document.getElementById('updateBanner')?.classList.contains('hidden'));
  if (bannerHidden) throw new Error('Update banner remained hidden after clicking #btnUpdate');
  await page.screenshot({ path: path.join(outDir, '06_update_banner.png') });

  // Arabic RTL check
  await page.selectOption('#langSelect', 'ar');
  await page.waitForTimeout(250);
  const dir = await page.evaluate(() => document.documentElement.dir);
  if (dir !== 'rtl') throw new Error(`Expected dir=rtl for Arabic, got ${dir}`);
  await page.screenshot({ path: path.join(outDir, '07_arabic_rtl.png') });

  if (errors.length > 0) {
    throw new Error(`Console/page errors detected:\n${errors.join('\n')}`);
  }
  console.log('E2E visual verification passed (7 screenshots captured, 0 errors).');
} finally {
  if (browser) await browser.close();
  server.close();
}
