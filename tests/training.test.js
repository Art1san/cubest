// Go through the same controls, Bluetooth notifications and setup sequences as a user.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = require('url').pathToFileURL(require('path').join(__dirname, '..', 'index.html')).href;

(async () => {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 636, height: 648 } });
    p.setDefaultTimeout(6500);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(require('./fixtures/smart-cube'));
    await p.route('https://fonts.**', r => r.abort());
    const click = name => p.click('[data-dr="' + name + '"]');
    const select = (key, value) => p.selectOption('[data-dr-select="' + key + '"]', value);
    const progress = () => p.evaluate(() => [Practice.progress(), SOLVES.length]);
    await p.goto(url + '#train/daily');
    await click('daily');
    for (let i = 0; i < 10; i++) {
      await p.waitForSelector('#dr-cube');
      if (await p.locator('[data-dr=reveal]').count()) await click('reveal');
      else {
        await click('start');
        await click('stop');
      }
      await click(i ? 'yes' : 'no');
      assert.deepEqual(await progress(), [i + 1, 0]);
      if (!i) {
        await p.reload();
        await p.waitForSelector('[data-dr=daily]');
        assert.deepEqual(await progress(), [1, 0]);
        assert.match(await p.innerText('.dr-today'), /Resume practice/);
        await click('daily');
      } else await click('next');
    }
    assert.match(await p.innerText('.dr-today'), /Daily practice complete[\s\S]+9 of 10 correct/);

    // Observe puzzle generation without reading or altering the trainer's private clock or phase.
    await p.evaluate(() => {
      const pair = PairDrill.create, cross = CrossDrill.create;
      PairDrill.create = (...args) => window.fixture = pair(...args);
      CrossDrill.create = async (...args) => window.fixture = await cross(...args);
      window.play = text => {
        const raw = Object.fromEntries(Object.entries(fixture.frame.map).map(([a,b]) => [b,a]));
        for (const t of text.split(/\s+/).filter(Boolean)) {
          const m = raw[t[0]] + t.slice(1);
          if (m.endsWith('2')) { __turn(m[0]); __turn(m[0]); }
          else __turn(m);
        }
      };
    });
    await p.click('[data-trm=cross]');
    await select('mode','plan');
    await select('bottom','L');
    await select('depth','6');
    await p.waitForSelector('#dr-input');
    assert.deepEqual(await p.evaluate(() => [fixture.bottom, fixture.depth]), ['L',6]);
    await click('inspect');
    await click('hide');
    assert.ok(await p.isHidden('#dr-cube'));
    await p.fill('#dr-input','R7');
    await p.press('#dr-input','Enter');
    assert.match(await p.innerText('#dr-error'), /separated by spaces/);
    await p.fill('#dr-input',await p.evaluate(() => "F F' " + fixture.solution));
    await p.press('#dr-input','Enter');
    assert.match(await p.innerText('.dr-verdict'), /Correct/);
    assert.match(await p.innerText('.dr-task'), /2 extra turns/);

    // A new canvas defaults to 300 × 150. At desktop size the width
    // already matches the drawing area, but the height still needs setting.
    await p.setViewportSize({ width: 965, height: 900 });
    await p.click('[data-trm=f2l]');
    await p.waitForSelector('[data-dr-select=slot]');
    const cubeSize = () => p.locator('#dr-cube').evaluate(c => [c.clientWidth, c.clientHeight, c.width, c.height]);
    assert.deepEqual(await cubeSize(), [300, 300, 300, 300]);
    await click('flip');
    await click('next');
    assert.deepEqual(await cubeSize(), [300, 300, 300, 300]);
    await p.setViewportSize({ width: 320, height: 700 });
    await select('mode','look');
    await select('slot','2');
    await select('pick','F2L 7');
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 320);
    await click('start');
    await click('split');
    await click('repeat');
    assert.equal(await p.evaluate(() => Practice.summary('F2L 7','look',2).n),0);
    await p.setViewportSize({ width: 1180, height: 850 });

    await p.click('#cubepill');
    await p.waitForFunction(() => SM.conn === 'connected');
    await p.evaluate(() => __hello());
    await p.click('[data-sync=keep]');
    async function setup() {
      await p.waitForSelector('#dr-setup .mv');
      const moves = await p.locator('#dr-setup .mv').allTextContents();
      await p.evaluate(text => play(text), moves.join(' '));
      assert.match(await p.innerText('.dr-instruction'), /Ready/);
    }
    await setup();
    await p.evaluate(() => play(fixture.solution));
    assert.match(await p.innerText('#dr-split'), /Pair 1/);
    await p.evaluate(() => play(fixture.follow));
    assert.match(await p.innerText('.dr-verdict'), /Correct/);
    assert.match(await p.innerText('.dr-task'), /Pair 2.*Transition/);
    assert.equal(await p.evaluate(() => Practice.summary('F2L 7','look',2).right),1);

    await select('mode','steady');
    await setup();
    await p.evaluate(() => { __gyro(Q.id()); play('U'); __gyro(Q.axis([0,1,0],90)); });
    await p.waitForTimeout(230);
    await p.evaluate(() => { __gyro(Q.axis([0,1,0],90)); play("U' " + fixture.solution); });
    assert.match(await p.innerText('.dr-task'), /Review again[\s\S]*1 rotation/);
    assert.ok(await p.evaluate(() => G.live));

    // Start a non-white cross from the previous drill's finish.
    await p.click('[data-trm=cross]');
    await p.waitForSelector('#dr-input');
    await select('mode','timed');
    await setup();
    await p.evaluate(() => play("U U' " + fixture.solution));
    assert.match(await p.innerText('.dr-task'), /8 turns · 6 optimal/);
    assert.match(await p.innerText('.dr-verdict'), /Correct/);
    assert.deepEqual(await progress(), [10, 0]);
    assert.deepEqual(errors, []);
    console.log('Daily resume, plan validation, smart setup, lookahead, gyro and cross timing passed.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
