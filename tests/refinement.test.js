// Regression checks for the common navigation, library, keyboard and practice flows.
// These use a fresh browser context, never the user's local history or hardware.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const url = require('node:url').pathToFileURL(require('node:path').join(__dirname, '..', 'index.html')).href;
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({viewport: {width: 1000, height: 830}, reducedMotion: 'reduce'});
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.setDefaultTimeout(6500);
    const press = key => p.keyboard.press(key);
    const go = async name => {
      await p.goto(url + '#' + name);
      await p.waitForFunction(v => historyStore.ready && document.querySelector('main').dataset.v === v, name.split('/')[0]);
      if (name.startsWith('train/')) await p.waitForSelector('[data-trm="' + name.split('/')[1] + '"].on');
    };
    const focused = selector => p.evaluate(selector => document.activeElement.matches(selector), selector);
    await go('pll');
    assert.equal(await p.locator('.tabs a').count(), 5);
    await press('/');
    assert.ok(await focused('#case-search'));
    await p.keyboard.type('T perm');
    assert.equal(await p.locator('#case-results .card').count(), 1);
    await press('Enter');
    await p.waitForSelector('#cm-h');
    assert.equal(await p.innerText('#cm-h'), 'T perm');
    assert.ok(await p.evaluate(() => document.querySelector('main').inert));
    await p.click('[data-cm=compare]');
    assert.ok(await p.locator('.cm-metrics tbody tr').count() > 1);
    await p.click('[data-cm=watch][data-i="0"]');
    assert.ok(await focused('[data-w=play]'));
    await p.click('[data-w=next]');
    assert.match(await p.innerText('.walk-step'), /Move 2 /);
    await p.click('[data-w=back]');
    await p.click('[data-w=play]');
    await p.waitForFunction(() => document.querySelector('.walk-step').textContent.startsWith('Move 2 '));
    await p.click('[data-w=play]');
    await p.click('.walk-line button:last-child');
    await p.click('[data-w=next]');
    assert.equal(await p.innerText('.walk-step'), 'Complete');
    assert.equal(await p.evaluate(() => SOLVES.length), 0);
    await p.evaluate(() => openSync('reported'));
    await press('Escape');
    assert.equal(await p.isVisible('#cm-demo'), true);
    await press('Escape');
    assert.ok(await focused('.cm-metrics [data-cm=watch]'));
    await press('Escape');
    assert.ok(await focused('#case-search'));
    assert.equal(await p.evaluate(() => document.querySelector('main').inert), false);
    await press('Escape');
    assert.equal(await p.inputValue('#case-search'), '');
    await p.fill('#case-search', "R U R’ U’");
    assert.ok(await p.locator('[data-case="T"]').count());
    assert.ok(await p.evaluate(() => {
      const c = {id:'Test', alg:"r U2 R' F", group:'Example'};
      return matchesQuery(c, {q:"(Rw U2) R’"}) && !matchesQuery(c, {q:'R U2'}) && !matchesQuery(c, {q:'r U'});
    }));
    await p.fill('#case-search', 'missing <case>');
    assert.equal(await p.locator('#case-results .card').count(), 0);
    await p.click('[data-showall]');
    await p.click('.library-switch [href="#oll"]');
    await p.waitForSelector('[data-case="OLL 27"]');
    await p.fill('#case-search', 'OLL #27');
    assert.deepEqual(await p.locator('#case-results .card').evaluateAll(a => a.map(c => c.dataset.case)), ['OLL 27']);
    await p.click('.library-switch [href="#f2l"]');
    await p.waitForSelector('[data-case="F2L 7"]');
    await p.fill('#case-search', '7');
    assert.equal(await p.locator('.card').getAttribute('data-case'), 'F2L 7');
    await p.click('#setbtn');
    await p.click('#cbtoggle');
    await press('Escape');
    assert.equal(await p.evaluate(() => CB), false);
    assert.ok(await p.locator('.diagram circle').count() > 0);
    assert.equal(await p.evaluate(() => netSVG(Cube.solved()).split('<circle').length - 1), 9);
    assert.ok(await p.evaluate(() => chip('F').includes('<i>') && !chip('R').includes('<i>')));

    // Check every starting case in the hardware frame and each finished cube,
    // including slices, double turns, wide turns and whole-cube rotations.
    const checked = await p.evaluate(() => {
      let n = 0;
      for (const c of [...PLL, ...OLL, ...F2LC, ...EOC]) {
        for (const a of optionsFor(c)) {
          const {states, tokens, turns} = Walkthrough.frames(a);
          if (!caseHere(c, Cube.normalize(states[0]))) throw Error('Wrong start for ' + c.id + ' ' + a);
          if (!Detect.isSolved(states.at(-1))) throw Error('Wrong end for ' + c.id + ' ' + a);
          if (turns.length !== tokens.length || states.length !== tokens.length + 1) throw Error('Missing frame ' + a);
          if (!matchesQuery(c, {q:a})) throw Error('Search missed ' + a);
          n++;
        }
      }
      return n;
    });
    assert.ok(checked >= 376);

    await go('train/cross');
    await p.selectOption('[data-dr-select="mode"]', 'plan');
    await p.fill('#dr-input', "R U2 F'");
    await p.click('[data-dr=inspect]');
    await p.click('[data-dr=hide]');
    assert.equal(await p.inputValue('#dr-input'), "R U2 F'");
    await p.click('[data-dr=show]');
    assert.equal(await p.inputValue('#dr-input'), "R U2 F'");
    await p.click('.topic-help summary');
    await p.click('[data-faq=crossdrill]');
    await p.waitForSelector('#faq-crossdrill[open]');
    await p.fill('#faq-q', 'sticker letters');
    assert.ok(await p.isVisible('#faq-diagrams[open]'));
    await p.click('[data-help-clear]');
    assert.equal(await p.inputValue('#faq-q'), '');
    await p.click('.tabs [data-v=library]');
    await p.waitForSelector('.library-switch [href="#f2l"][aria-current]');
    assert.equal(await p.inputValue('#case-search'), '7');
    await go('smart');
    assert.equal(await p.locator('#sm-live, [data-sm=practice]').count(), 0);
    assert.match(await p.innerText('.pair-device'), /Not connected/);
    await p.evaluate(() => { SM.needMac = true; rerenderSmart(); });
    await p.fill('#sm-mac','AB:CD');
    await press('Enter');
    assert.equal(await p.inputValue('#sm-mac'),'AB:CD');
    assert.match(await p.innerText('#mac-hint'), /AA:BB/);
    await p.click('[data-sm=cancel-mac]');

    for (const width of [320, 375, 641, 846, 961, 1120, 1280]) {
      await p.setViewportSize({width, height: 760});
      await go('insights');
      await p.click('.topic-help summary');
      assert.ok(await p.locator('.topic-help div').evaluate(el => {
        const r = el.getBoundingClientRect();
        return r.x >= 0 && r.right <= innerWidth;
      }), 'Help placement ' + width);
      await press('Escape');
      await go('pll');
      assert.ok(await p.evaluate(() => {
        SM.name = 'XMD-TornadoV4-i-1092'; SM.conn = 'connected'; SM.battery = 100;
        updatePill();
        const fits = document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector('#setbtn').getBoundingClientRect().right <= innerWidth;
        SM.conn = 'idle'; updatePill();
        return fits;
      }), 'Connected layout ' + width);
    }
    // Exercise wider system fonts even on platforms where the default font is narrow.
    await p.addStyleTag({content: `
      :root { --f-body: Verdana, "DejaVu Sans", sans-serif !important; --f-display: var(--f-body) !important }
      .bar a, .bar button, .case-tools button { letter-spacing: .035em; font-weight: 700 }
    `});
    for (const width of [641, 701, 721, 801, 846, 899, 900, 961, 981, 1000, 1141, 1201, 1280]) {
      await p.setViewportSize({width, height:760});
      const problems = await p.evaluate(() => {
        const rect = sel => document.querySelector(sel).getBoundingClientRect();
        const issues = [];
        for (const state of ['connected', 'idle']) {
          SM.conn = state; updatePill();
          if (rect('.brand').right > rect('.tabs a:first-child').left ||
              rect('.tabs a:last-child').right > rect('#cubepill').left ||
              rect('#setbtn').right > innerWidth || document.documentElement.scrollWidth > innerWidth)
            issues.push('Header or page overflow while ' + state);
        }
        if (rect('.library-head .topic-help').right > rect('.library-switch').left)
          issues.push('Help overlaps algorithm set');
        const groupEnd = Math.max(rect('.case-groups .chip:last-child').right, rect('.group-select').right);
        if (!groupEnd || groupEnd > rect('.case-options .case-select').left)
          issues.push('Missing or obscured case filters');
        return issues;
      });
      assert.deepEqual(problems, [], 'Wide text at ' + width + ' ' + problems.join(', '));
    }
    assert.deepEqual(errors, []);
    console.log('Checked navigation, ' + checked + ' algorithm options, colour markers, keyboard and drill state.');
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
