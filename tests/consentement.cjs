const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const files = new Set(['index.html', 'outils.html', 'cookies.html', 'consentement.js', 'consentement.css']);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const file = req.url.slice(1);
  if (!files.has(file)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] });
  res.end(fs.readFileSync(path.join(root, file)));
});

async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext();
    const external = [];
    const errors = [];
    // Observe every outbound request, but do not transmit data to third parties in tests.
    await ctx.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith(origin)) return route.continue();
      external.push(url);
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': origin.slice(0, -1), 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': 'content-type' }, body: JSON.stringify({ tools: [], editingEnabled: false }) });
    });
    const page = await ctx.newPage();
    page.on('pageerror', error => errors.push(error.message));
    const dialog = page.locator('.consent-dialog');
    const key = 'codex-prime3:consentement';
    const stored = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    for (const file of ['index.html', 'outils.html']) {
      await page.goto(origin + file);
      await dialog.waitFor({ state: 'visible' });
      await page.waitForLoadState('networkidle');
      assert.deepEqual(external, [], `External request before choice on ${file}`);
      const buttons = dialog.locator('[data-consent-first] button');
      assert.equal(await buttons.count(), 3);
      const styles = await buttons.evaluateAll(nodes => nodes.map(node => {
        const s = getComputedStyle(node); return [s.color, s.backgroundColor, s.borderColor, s.fontWeight, s.fontSize];
      }));
      assert.deepEqual(styles[0], styles[1]);
      assert.deepEqual(styles[0], styles[2]);
    }
    console.log('PASS: no external request before choice on both pages; equal button styles');
    await dialog.getByRole('button', { name: 'Personnaliser' }).click();
    assert.equal(await dialog.getByRole('switch', { checked: false }).count(), 2);
    await dialog.getByRole('switch', { name: 'Statistiques' }).focus();
    await page.keyboard.press('Space');
    await dialog.getByRole('button', { name: 'Enregistrer mes choix' }).click();
    assert.deepEqual((await stored()).choix, { statistiques: true, videos: false });
    assert.equal((await stored()).version, '2026-12-07');
    await page.reload();
    assert.equal(await dialog.isVisible(), false);
    await page.getByRole('link', { name: 'Paramétrer vos choix' }).click();
    await page.keyboard.press('Escape');
    await page.waitForLoadState('networkidle');
    assert.deepEqual((await stored()).choix, { statistiques: false, videos: false });
    assert.deepEqual(external, []);
    console.log('PASS: keyboard toggle, persistence, Escape withdrawal, no external request after refusal');
    await page.getByRole('button', { name: 'Charger les données en ligne (Cloudflare)' }).click();
    await page.getByText('R2 vide. Authentification nécessaire pour initialiser.', { exact: true }).waitFor();
    assert(external.includes('https://codex-prime3-api.boite98-git.workers.dev/api/status'));
    assert(external.includes('https://codex-prime3-api.boite98-git.workers.dev/api/tools'));
    assert(external.every(url => url.startsWith('https://codex-prime3-api.boite98-git.workers.dev/api/')));
    console.log('PASS: Worker requested only through explicit activation (mocked response)');
    await page.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); s.version = 'obsolete'; localStorage.setItem(k, JSON.stringify(s)); }, key);
    await page.reload();
    await dialog.waitFor({ state: 'visible' });
    await dialog.getByRole('button', { name: 'Tout accepter' }).click();
    assert.deepEqual((await stored()).choix, { statistiques: true, videos: true });
    await page.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); s.date = '2020-01-01T00:00:00.000Z'; s.expiration = '2020-07-01T00:00:00.000Z'; localStorage.setItem(k, JSON.stringify(s)); }, key);
    await page.reload();
    await dialog.waitFor({ state: 'visible' });
    await dialog.getByRole('link').click();
    await page.waitForURL('**/cookies.html');
    assert.equal(await dialog.isVisible(), false);
    assert.equal(await page.getByRole('heading', { name: 'Cookies et traceurs' }).isVisible(), true);
    await page.getByRole('link', { name: 'Paramétrer vos choix' }).click();
    await dialog.getByRole('button', { name: 'Tout refuser' }).click();
    assert.deepEqual((await stored()).choix, { statistiques: false, videos: false });
    assert.deepEqual(errors, []);
    console.log('PASS: version, expiration, information page, refusal and no browser JS errors');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
