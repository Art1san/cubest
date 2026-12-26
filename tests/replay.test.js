// Playback and stage retries from a deterministic full CFOP solve.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const url = require('url').pathToFileURL(require('path').join(__dirname, '..', 'index.html')).href;
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport:{width:1280,height:860}, colorScheme:'dark' });
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(() => localStorage.setItem('cfop-lab-cb', '0'));
    await p.goto(url + '#insights');
    await p.click('[data-example]');
    assert.match(await p.innerText('.rp-stage'), /● green stickers/);
    assert.equal(await p.evaluate(() => CB),false);
    assert.equal(await p.locator('[data-rp-step]:enabled').count(),7);
    await p.click('[data-rp=next]');
    assert.equal(await p.inputValue('.rp input'),'1');
    await p.click('[data-rp=back]');
    await p.selectOption('.rp select','0.25');
    await p.click('[data-rp=play]');
    await p.waitForFunction(() => +$('.rp input').value >= 1);
    await p.click('[data-rp=play]');
    const at = await p.inputValue('.rp input');
    await p.waitForTimeout(100);
    assert.equal(await p.inputValue('.rp input'),at);
    await p.click('[data-rp=start]');
    const pixels = () => p.evaluate(() => $('.rp canvas').toDataURL());
    const original = await pixels();
    await p.focus('.rp canvas'); await p.keyboard.press('ArrowLeft');
    assert.ok(original !== await pixels());
    await p.click('[data-rp=reset]');
    assert.ok(original === await pixels());
    await p.click('[data-rp=events]');
    await p.click('[data-rp-mark="0"]');
    assert.ok(+await p.inputValue('.rp input') > 0);
    await p.click('[data-rp=retry]');
    await p.click('[data-rp=manual]');
    await p.click('[data-rp=manual]');
    assert.match(await p.innerText('.rp-extra [role=status]'), /Retry/);
    await p.keyboard.press('Escape');
    assert.deepEqual(await p.evaluate(() => [SOLVES.length, Replay.active(), Replay.practising()]),[0,false,false]);

    await p.click('.tabs [href="#timer"]');
    await p.waitForSelector('#tm-sess');
    await p.waitForFunction(() => !!TM.scramble);
    const reference = await p.evaluate(async () => {
      const alg = "F2 D L R' B2 R U R' L' U L R' U' R L U' L' R U R' U R U2 R' U " + PLL.find(c=>c.id==='T').alg;
      const moves = alg.split(' ').flatMap(m=>m.endsWith('2') ? [PHYS[m[0]],PHYS[m[0]]] : [PHYS[m[0]]+m.slice(1)]);
      TM.scramble = Cube.invert(moves.join(' '));
      SM.conn = 'connected'; SM.name = 'Simulated'; SM.st = Cube.apply(Cube.solved(), TM.scramble);
      TM.phase = 'ready';
      let t = 0;
      for (const [i, m] of moves.entries()) {
        _preHook(); Cube.apply(SM.st,m);
        timerOnMove(m,t += i === 10 ? 900 : i === 9 ? 0 : 100);
      }
      const s = SOLVES[0];
      s.rot = [{t:920,a:'y'},{t:1210,a:'y'}];
      await saveSolves(s);
      const r = reconstruct(s,true);
      const item = Trends.build(sessionGroups().solo,0).rows[0], fromCache = [], fromMoves = [];
      Trends.collect(item, fromCache);
      const legacy = {...item, s:{...s, a:{...s.a, pairCases:undefined}}};
      Trends.collect(legacy, fromMoves);
      if (!fromMoves.some(c=>c.kind==='F2L') || JSON.stringify(fromCache)!==JSON.stringify(fromMoves)) throw Error('legacy pair cases');
      if (item.exec + item.rec !== s.t || item.rec !== r.steps.reduce((a,st)=>a+st.recog,0)) throw Error('recognition');
      timerUpdate();
      return r.steps.map(st=>[st.from,st.to]);
    });
    assert.equal(reference.length,7);
    await p.click('.tm-actions [data-open]');
    await p.waitForSelector('.rp canvas');
    await p.click('[data-rp=events]');
    assert.match(await p.innerText('.rp-extra'), /Check regrip/);
    await p.click('[data-rp=dismiss]');
    for (let k = 0; k < reference.length; k++) {
      await p.click('[data-rp-step="'+k+'"]');
      assert.equal(+await p.inputValue('.rp input'),reference[k][0]);
      await p.click('[data-rp=compare]');
      await p.waitForSelector('.rp-extra [role=status] code');
      assert.match(await p.innerText('.rp-extra'),/Guide/);
      await p.click('[data-rp=retry]');
      const status = await p.evaluate(k => {
        const s = SOLVES[0], r = reconstruct(s,true), step = r.steps[k];
        const setup = $('.rp-setup').textContent;
        SM.st = Cube.apply(Cube.solved(),setup);
        if (Detect.toFacelets(SM.st)!==Detect.toFacelets(r.states[step.from])) throw Error('Setup mismatch');
        if (timerActive()) throw Error('Retry exposed the main timer');
        if (!$('.rp-extra [role=status]').textContent.startsWith('Ready')) Replay.turn(0);
        const ready = $('.rp-extra [role=status]').innerText;
        for (let j=step.from;j<step.to;j++) {
          Cube.apply(SM.st, r.moves[j]);
          Replay.turn(j*100+10);
        }
        return [ready,$('.rp-extra [role=status]').innerText, SOLVES.length];
      }, k);
      assert.match(status[0],/Ready/);
      assert.match(status[1],/Retry/);
      assert.equal(status[2],1);
      await p.click('[data-rp=dismiss]');
    }
    await p.click('[data-replay-step="3"]');
    assert.equal(+await p.inputValue('.rp input'),reference[3][0]);
    await p.selectOption('.rp select','2');
    await p.click('[data-rp-step="6"]'); await p.click('[data-rp=play]');
    await p.waitForFunction(() => $('.rp input').value === $('.rp input').max);
    assert.match(await p.getAttribute('.rp canvas','aria-label'),/^Solved/);
    await p.click('[data-rp=start]');
    await p.focus('.rp input'); await p.keyboard.press('ArrowRight');
    assert.equal(await p.inputValue('.rp input'),'1');
    for (const width of [320,375,641,721,850,1280]) {
      await p.setViewportSize({width,height:800});
      assert.ok(await p.evaluate(() => $('#sv-modal').scrollWidth <= innerWidth && $('.rp').scrollWidth <= $('.rp').clientWidth+1), 'width '+width);
    }
    await p.click('[data-rp=play]'); await p.keyboard.press('Escape');
    assert.deepEqual(await p.evaluate(() => [Replay.active(), SOLVES.length, GD.used, !!SOLVES[0].guided]),[false,1,false,false]);
    await p.reload(); await p.waitForSelector('#tm-sess');
    await p.click('.tl-row[data-open]');
    await p.waitForSelector('.rp canvas');
    await p.evaluate(() => { closeSolve(); SOLVES[0].mv = 'R'; openSolve(0); });
    assert.equal(await p.locator('.rp').count(),0);
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
})().catch(err=>{ console.error(err); process.exitCode=1; });
