const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const pageUrl = require('url').pathToFileURL(require('path').join(__dirname, '..', 'index.html')).href;
const out = require('path').join(__dirname, 'out');
require('fs').mkdirSync(out, { recursive: true });

(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1100, height: 810 } });
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.route('https://fonts.**', r => r.abort());
    await p.goto(pageUrl + '#timer'); await p.waitForSelector('#tm-sess');
    await p.evaluate(async () => {
      for (let i = 0; i < 12; i++) {
        SOLVES.push({ d: i * 2, t: 20000 + i * 1000, scr: 'R', manual: true, a: { cross: 3200 } });
        SOLVES.push({ d: i * 2 + 1, t: 5000, guided: true, scr: 'U', a: { cross: 500 } });
      }
      await saveSolves(); timerUpdate();
    });
    const stats = () => p.evaluate(() => {
      const d = sessionData();
      return [d.mode, d.solves, d.best_s, d.ao5_now_s, d.best_ao5_s, d.ao12_now_s, d.mean_s,
        document.querySelector('.side-stats b').textContent, ...[...document.querySelectorAll('.cb-link')].map(el => el.dataset.open)];
    });
    assert.deepEqual(await stats(), ['solo', 12, 20, 29, 22, 25.5, 25.5, '3.20', '22', '0']);
    await p.click('[data-stats=guided]');
    assert.deepEqual(await stats(), ['guided', 12, 5, 5, 5, 5, 5, '0.50', '23', '1']);
    assert.equal(await p.locator('.tl-row .gtag').count(), 12);
    await p.click('.tl-row[data-open="23"]');
    assert.equal(await p.evaluate(() => SV), 23);
    await p.click('[data-sv=prev]');
    assert.equal(await p.evaluate(() => SV), 21);
    await p.click('[data-sv=next]');
    await p.click('[data-sv=p2]'); await p.click('[data-sv=close]');
    assert.equal(await p.evaluate(() => SOLVES[23].pen), 2000);
    await p.click('[data-stats=solo]');
    assert.deepEqual(await stats(), ['solo', 12, 20, 29, 22, 25.5, 25.5, '3.20', '22', '0']);
    const results = await p.evaluate(async () => {
      saveNewSolve({ d: 25, t: 19000, manual: true, scr: 'R' });
      const first = TM.celebrate;
      saveNewSolve({ d: 26, t: 1000, guided: true, scr: 'R' });
      const second = TM.celebrate;
      await historyStore.pending;
      return [first.pb, first.prev, second.pb, second.avgs, sessionGroups().solo.best];
    });
    assert.deepEqual(results, [true, 20000, false, [], 19000]);
    await p.reload(); await p.waitForSelector('#tm-sess');
    const guideFlag = await p.evaluate(() => {
      const old = SM.conn; SM.conn = 'connected'; GD.on = true;
      guideStart(); GD.on = false; guideReset();
      const used = TM.usedGuide; SM.conn = old; startScramble(false);
      return [used, TM.usedGuide];
    });
    assert.deepEqual(guideFlag, [true, false]);
    assert.equal(await p.evaluate(() => SOLVES.length), 26);
    await p.screenshot({ path: out + '/solo-desktop.png' });
    await p.setViewportSize({ width: 375, height: 812 });
    await p.click('[data-side=toggle]'); await p.click('[data-stats=guided]');
    const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    assert.ok(await fits());
    await p.screenshot({ path: out + '/guided-phone.png' });
    await p.click('[href="#train"]');
    await p.waitForSelector('[data-ans]');
    const wrong = await p.evaluate(() => PLL.find(c => c !== tr.cur).id);
    await p.click('[data-ans="' + wrong + '"]');
    assert.equal(await p.innerText('.ans.ok .mark'), '✓');
    assert.equal(await p.innerText('.ans.bad .mark'), '×');
    assert.match(await p.getAttribute('.ans.bad', 'aria-label'), /incorrect/);
    assert.match(await p.innerText('.result b'), new RegExp('You chose ' + wrong));
    assert.ok(await fits());
    await p.screenshot({ path: out + '/trainer-feedback.png', fullPage: true });
    await p.click('[data-next]');
    await p.click('[data-ans="' + await p.evaluate(() => tr.cur.id) + '"]');
    assert.equal(await p.innerText('.result b'), '✓ Correct');
    assert.equal(await p.locator('.ans.bad').count(), 0);
    assert.deepEqual(errors, []);
  } finally { await b.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
