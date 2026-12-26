const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = require('url').pathToFileURL(require('path').join(__dirname, '..', 'index.html')).href;

(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: {width: 1280, height: 840} });
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(url + '#insights');
    await p.waitForSelector('.in-empty');
    const summary = await p.evaluate(async () => {
      const solves = Array.from({length: 501}, (_, i) => ({
        d: i + 1, t: 22900 - i*19 + i%3*43, manual:true,
        pen: i%31 === 0 || (i < 200 && i%17 === 0) ? 'DNF' : i%5 === 0 ? 2000 : 0
      }));
      for (const n of Trends.windows) {
        const got = Trends.rolling(solves.map(solveTime), n);
        if (!got.every((t, i) => t === avgOf(solves.slice(0, i+1), n))) throw Error('ao' + n);
      }
      const all = Array.from({length: 12}, (_, i) => ({
        t: 18000 + i*120, d: i + 1, scr: 'R',
        a: { cross: 2500, f2l: 9900, oll: 3400, pll: i < 6 ? 4600 - i*120 : 2100,
          pllCase: i < 6 ? 'T' : 'Ab', htm: 62, pairCases: ['F2L 2'], pairTimes:[2050] },
        rs:{total:i%4}
      }));
      all[0].pen = 2000;
      SOLVES.push(...all.slice(0,6), { t: 100, d: 7, guided:true }, ...all.slice(6),
        { t: 9000, pen: 'DNF', d: 15, a: { cross: 50 } });
      SESS.list.push({ id:'s2', name:'Other', solves });
      await saveSolves();
      rerender();
      const d = Trends.build(sessionGroups().solo, 0);
      return [d.count, d.rows[6].idx, d.rows[0].time, d.best.time.idx, d.rows[2].rotations,
        d.stageStats[0].n, d.stageStats[0].gap, d.rows[0].rec, d.rows[0].moves];
    });
    assert.deepEqual(summary, [12,7,20000,1,2,12,0,undefined,62]);
    await p.waitForSelector('[data-review]');
    assert.match(await p.innerText('#in-cases'), /Most improved/);
    assert.match(await p.innerText('#in-cases'), /T perm/);
    await p.click('#in-cases [data-case-open="T"]');
    assert.match(await p.innerText('#cm-h'), /T perm/);
    await p.keyboard.press('Escape');
    await p.click('[data-review]');
    assert.ok((await p.evaluate(() => SV)) < 6);
    await p.click('[data-sv=close]');
    await p.click('[data-in-stage=f2l]');
    assert.equal(await p.inputValue('#in-metric'), 'f2l');
    await p.selectOption('#in-metric','time');
    await p.focus('#in-cursor');
    await p.keyboard.press('Home');
    await p.keyboard.press('ArrowRight');
    await p.click('#in-detail button');
    assert.equal(await p.evaluate(() => SV),1);
    await p.click('[data-sv=p2]');
    await p.keyboard.press('Escape');
    assert.equal(await p.getAttribute('.in-avg button','data-open'), '2');
    await p.click('[data-in-mode=true]');
    assert.equal(await p.locator('#in-records').count(), 0);
    assert.equal(await p.getAttribute('.in-avg button','data-open'), '6');
    await p.click('[data-in-mode=false]');
    await p.selectOption('#in-session','s2');
    await p.selectOption('#in-period','25');
    assert.equal(await p.getAttribute('#in-cursor','max'), '24');
    await p.selectOption('#in-metric','ao100');
    assert.ok(await p.isVisible('#in-cursor'));
    await p.selectOption('#in-record-metric','ao5');
    assert.ok(await p.isVisible('.in-record'));
    await p.selectOption('#in-metric','rec');
    assert.ok(await p.isVisible('.in-nodata'));
    await p.selectOption('#in-period','0');
    await p.selectOption('#in-metric','time');
    assert.equal(await p.getAttribute('#in-cursor','max'), '500');
    await p.reload();
    await p.waitForSelector('#in-session');
    assert.equal(await p.inputValue('#in-session'), 's2');
    await p.selectOption('#in-session','s1');
    for (const width of [320,375,640,846,961,1071,1280]) {
      await p.setViewportSize({ width, height: 812 });
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'width ' + width);
    }
    assert.deepEqual(await p.evaluate(() => {
      const make = (id, rec) => ({ kind: 'PLL', id, t: 1100 + rec, rec, exec: 1100 });
      const cases = [make('T',1000),make('T',900),make('H',200),make('H',100),make('H',200)];
      const before = Trends.rank(cases).weak.length;
      cases.push(make('T', 950));
      const { weak } = Trends.rank(cases);
      cases.push(make('H', 88000));
      return [before, weak.length, weak[0].reason, weak[0].gap, Trends.rank(cases).weak[0].gap];
    }),[0,1,'Recognition',750,750]);
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
