const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const pageUrl = require('url').pathToFileURL(require('path').join(__dirname, '..', 'index.html')).href + '#timer';

(async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext();
    const errors = [];
    ctx.on('page', p => p.on('pageerror', e => errors.push(e.message)));
    await ctx.route('https://fonts.**', r => r.abort());
    const ready = async p => p.waitForSelector('#tm-sess');
    const p = await ctx.newPage();
    await p.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      const solves = Array.from({ length: 1101 }, (_, i) => ({ d: i, t: 23000 + i, pen: 0, scr: 'R', manual: true }));
      localStorage.setItem('cfop-lab-solves', JSON.stringify(solves));
    });
    await p.goto(pageUrl); await ready(p);
    assert.deepEqual(await p.evaluate(() => [SOLVES.length, SOLVES[0].d, localStorage.getItem('cfop-lab-solves')]), [1101, 0, null]);
    await p.click('[data-page="1"]');
    assert.equal(await p.locator('.tm-list button').first().getAttribute('data-open'), '1000');
    await p.evaluate(async () => {
      for (let i = 1101; i <= 1103; i++) {
        const s = { t: 19900, d: i, scr: 'R', manual: true };
        SOLVES.push(s); saveSolves(s);
      }
      await historyStore.pending;
    });
    await p.reload(); await ready(p);
    assert.deepEqual(await p.evaluate(() => [SOLVES.length, SOLVES[0].d, SOLVES.at(-1).d]), [1104, 0, 1103]);

    // Abort one IndexedDB write, then retry the whole in-memory state.
    await p.evaluate(async () => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args) {
        if (this.name === 'solves') throw new DOMException('Full', 'QuotaExceededError');
        return put.apply(this, args);
      };
      SOLVES[0].pen = 2000;
      await saveSolves(SOLVES[0]);
      IDBObjectStore.prototype.put = put;
    });
    assert.match(await p.innerText('#storage-warning'), /unsaved/);
    assert.ok(await p.isVisible('[data-exp=rescue]'));
    await p.click('[data-retry-save]');
    await p.waitForSelector('#storage-warning', { state: 'hidden' });
    await p.reload(); await ready(p);
    assert.equal(await p.evaluate(() => SOLVES[0].pen), 2000);
    await p.evaluate(async () => { SOLVES.splice(1, 1); await saveSolves(); });
    await p.reload(); await ready(p);
    assert.deepEqual(await p.evaluate(() => [SOLVES.length, SOLVES[1].d]), [1103, 2]);

    // Failed migration must not remove the only usable copy of legacy data.
    const migration = await browser.newPage();
    await migration.addInitScript(() => {
      localStorage.setItem('cfop-lab-sessions', JSON.stringify({ cur: 'x', list: [{ id: 'x', name: 'Original', solves: [{ t: 500, d: 1 }] }] }));
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args) {
        if (this.name === 'solves') throw new DOMException('Full', 'QuotaExceededError');
        return put.apply(this, args);
      };
      window.releaseSpace = () => { IDBObjectStore.prototype.put = put; };
    });
    await migration.goto(pageUrl); await ready(migration);
    assert.ok(await migration.isVisible('#storage-warning'));
    assert.ok(await migration.evaluate(() => localStorage.getItem('cfop-lab-sessions')));
    await migration.evaluate(() => window.releaseSpace());
    await migration.click('[data-retry-save]');
    await migration.waitForSelector('#storage-warning', { state: 'hidden' });
    assert.equal(await migration.evaluate(() => localStorage.getItem('cfop-lab-sessions')), null);

    const other = await ctx.newPage();
    await other.goto(pageUrl); await ready(other);
    await p.evaluate(() => { SOLVES[0].pen = 'DNF'; return saveSolves(SOLVES[0]); });
    assert.equal(await other.evaluate(() => { SOLVES[0].pen = 0; return saveSolves(SOLVES[0]); }), false);
    assert.match(await other.innerText('#storage-warning'), /Another tab/);
    await other.reload(); await ready(other);
    assert.equal(await other.evaluate(() => SOLVES[0].pen), 'DNF');

    // A browser with no IndexedDB can keep using the legacy store.
    const fallback = await browser.newPage();
    await fallback.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }));
    await fallback.goto(pageUrl); await ready(fallback);
    assert.match(await fallback.innerText('#storage-warning'), /limited/);
    await fallback.evaluate(() => { SOLVES.push({ t: 8000, d: 1 }); return saveSolves(); });
    await fallback.reload(); await ready(fallback);
    assert.equal(await fallback.evaluate(() => SOLVES.length), 1);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
