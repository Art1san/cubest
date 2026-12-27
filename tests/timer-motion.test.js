// Timing data must never wait for visual feedback. Exercise real keyboard events
// and the same simulated Bluetooth notifications as the cube integration tests.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = require('node:url').pathToFileURL(require('node:path').join(__dirname, '..', 'index.html')).href;

(async () => {
  const browser = await chromium.launch(), errors = [];
  async function timer() {
    const p = await browser.newPage({ viewport: { width: 1170, height: 840 }, reducedMotion:'no-preference' });
    p.setDefaultTimeout(7000);
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(require('./fixtures/smart-cube'));
    await p.addInitScript(() => {
      // Observe the real animation objects so a slow test runner can't miss a short effect.
      window.effects = [];
      const animate = Element.prototype.animate;
      Element.prototype.animate = function(...args) {
        const a = animate.apply(this, args);
        if (a.id.startsWith('tm-')) effects.push(a.id);
        return a;
      };
      document.addEventListener('animationstart', e => effects.push(e.animationName));
    });
    await p.goto(url + '#timer');
    await p.waitForFunction(() => historyStore.ready && TM.scramble);
    await p.evaluate(() => { effects.length = 0; });
    return p;
  }
  try {
    const p = await timer();
    await p.click('[data-tm=new]');
    assert.ok(await p.evaluate(() => effects.filter(id => id === 'tm-deal').length === TM.total && effects.includes('tm-net')));
    await p.click('[data-mark="2"]');
    assert.ok(await p.evaluate(() => effects.includes('tm-move') && TM.marker === 2));
    await p.keyboard.press('Space');
    await p.evaluate(() => { TM.inspectStart -= 1000; });
    await p.waitForFunction(() => TM.phase === 'inspect' && effects.includes('tm-second'));
    await p.evaluate(() => { window.held = document.querySelector('#tm-clock'); });
    await p.keyboard.down('Space');
    await p.waitForFunction(() => TM.hold === 2 && effects.includes('tm-armed'));
    assert.ok(await p.evaluate(() => effects.includes('tm-hold') && held.isConnected && held.classList.contains('armed')));
    await p.keyboard.up('Space');
    assert.ok(await p.evaluate(() => TM.phase === 'running' && effects.filter(id => id === 'tm-start').length === 2));
    await p.evaluate(() => { mStop(TM.t0 + 12780); });
    await p.waitForSelector('canvas.confetti');
    assert.deepEqual(await p.evaluate(() => [SOLVES[0].t, document.querySelector('#tm-clock').textContent,
      effects.includes('tm-history'), effects.includes('tm-finish'), effects.includes('tm-best')]),
      [12780,'12.78',true,true,false]);
    await p.evaluate(() => { effects.length = 0; });
    await p.click('[data-tm=p2]');
    await p.waitForSelector('canvas.confetti', {state:'detached'});
    assert.equal(await p.textContent('#tm-clock'), '14.78+');
    assert.deepEqual(await p.evaluate(() => effects), [], 'editing a time should not replay effects');

    // Late analysis must neither detach a held result nor erase the next solve.
    await p.evaluate(() => { TM.inspection = false; window.held = document.querySelector('#tm-clock'); held.focus(); });
    await p.keyboard.down('Space');
    await p.evaluate(() => { AIS.auto = true; AUTO.pending = TM.last; paintAutoAnalysis(TM.last); AIS.auto = false; AUTO.pending = null; });
    await p.waitForFunction(() => TM.hold === 2);
    assert.ok(await p.evaluate(() => held.isConnected && !!document.querySelector('.tm-coach .busy')));
    await p.keyboard.up('Space');
    await p.evaluate(() => { mStop(TM.t0 + 11010); });
    await p.waitForSelector('canvas.confetti');
    assert.ok(await p.evaluate(() => TM.last.t === 11010 && TM.celebrate.pb && effects.includes('tm-best')));

    await p.emulateMedia({ reducedMotion:'reduce' });
    await p.waitForSelector('canvas.confetti', {state:'detached'});
    await p.setViewportSize({width:360,height:740});
    await p.evaluate(() => { effects.length = 0; });
    await p.click('[data-tm=new]');
    await p.click('[data-mark="2"]');
    await p.keyboard.down('Space');
    await p.waitForFunction(() => TM.hold === 2);
    assert.ok(await p.evaluate(() => document.querySelector('.tm-status').textContent.includes('Let go to start')));
    await p.keyboard.up('Space');
    await p.keyboard.press('Space');
    await p.waitForSelector('.tm-result');
    await p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.deepEqual(await p.evaluate(() => [SOLVES.length, effects, !!document.querySelector('.confetti'),
      document.documentElement.scrollWidth <= innerWidth]), [3, [], false, true]);
    await p.close();

    const q = await timer();
    await q.click('#cubepill');
    await q.waitForFunction(() => SM.conn === 'connected');
    await q.evaluate(() => __hello());
    await q.click('.modal [data-sync=keep]');
    await q.evaluate(() => {
      TM.inspection = false; TM.scramble = 'R U2 F'; startScramble(false); timerUpdate();
      window.clock = document.querySelector('#tm-clock');
      window.cube = document.querySelector('[data-cv=tm]');
      window.tail = document.querySelector('.scr.live .mv:last-child');
      window.session = document.querySelector('#tm-sess');
      ANIM.log = []; effects.length = 0;
    });
    const turn = m => q.evaluate(m => __turn(m), m);
    await turn('R');
    await turn('U');
    assert.deepEqual(await q.evaluate(() => [clock.isConnected, cube.isConnected, tail.isConnected, session.isConnected,
      document.querySelector('.mv.cur').textContent, effects.includes('tm-done'), effects.includes('tm-move')]),
      [true,true,true,true,'U',true,true]);
    await turn('L');
    assert.equal(await q.textContent('.mv.fix'), "L'");
    assert.ok(await q.evaluate(() => effects.includes('tm-correct')));
    await turn("L'");
    assert.equal(await q.locator('.mv.fix').count(), 0);
    await turn('U');
    await turn('F');
    assert.equal(await q.evaluate(() => TM.phase), 'ready');
    await turn("F'");
    await q.evaluate(() => {
      window.clock = document.querySelector('#tm-clock');
      window.cube = document.querySelector('[data-cv=tm]');
    });
    await q.click('.tm-focus-msg');
    await q.waitForSelector('.tm-abortbtn');
    await turn("U'");
    await turn("U'");
    assert.ok(await q.evaluate(() => clock.isConnected && cube.isConnected && TM.phase === 'running'));
    await turn("R'");
    await q.waitForSelector('canvas.confetti');
    assert.equal(await q.evaluate(() => TM.abortShow), false);
    await q.waitForFunction(() => !animBusy());
    assert.deepEqual(await q.evaluate(() => [
      ANIM.log.filter(e => e.k === 'in').length, ANIM.log.filter(e => e.k === 'out').length,
      TM.last.mv, TM.last.t === Math.round(TM.times.at(-1) - TM.t0),
      effects.includes('tm-cube'), effects.includes('tm-split'),
      effects.filter(id => id === 'tm-finish').length
    ]), [10,10,"F' U' U' R'",true,true,true,1]);
    await q.evaluate(() => {
      effects.length = 0;
      const first = TM.pending[0];
      __turn(first.f + (first.a === 3 ? "'" : ''));
    });
    await q.waitForSelector('canvas.confetti', {state:'detached'});
    assert.ok(await q.evaluate(() => effects.includes('tm-move') && !TM.showResult));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
