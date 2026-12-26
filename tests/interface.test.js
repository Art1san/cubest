const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = require('url').pathToFileURL(require('path').join(__dirname, '..', 'index.html')).href;

(async () => {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: {width: 1280, height: 820} });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {value: {writeText: async text => { window.lastCopy = text; }}});
    });
    await p.goto(url + '#pll');
    await p.waitForFunction(() => historyStore.ready);
    const first = p.locator('.card').first();
    assert.equal(await p.locator('.case-grid .card').count(), 21);
    const center = await first.locator('.diagram svg').boundingBox();
    await p.mouse.click(center.x + center.width / 2, center.y + center.height / 2);
    assert.equal(await p.innerText('#cm-h'), 'Aa perm');
    assert.equal(await p.locator('#cm-modal .sides dt').count(), 4);
    await p.keyboard.press('Escape');
    await first.locator('.copy').click();
    assert.equal(await p.evaluate(() => window.lastCopy), await first.locator('code').textContent());
    await first.locator('.status').click();
    assert.equal(await first.locator('.status').innerText(), 'Learning');
    await first.locator('.status').click();
    assert.equal(await p.locator('.learn-progress progress').getAttribute('value'), '1');
    await p.selectOption('[data-filter=s]', '2');
    assert.equal(await p.locator('.card').count(), 1);
    await p.click('[data-g="Edges only"]');
    await p.click('[data-showall]');
    assert.equal(await p.locator('.card').count(), 21);
    await first.locator('.title-btn').click();
    const chosen = await p.locator('.cm-alg code').nth(1).textContent();
    await p.click('.cm-alg [data-cm=mine][data-i="1"]');
    await p.keyboard.press('Escape');
    await p.click('[data-layout=list]');
    await p.reload();
    assert.equal(await p.locator('.case-list .card').count(), 21);
    assert.equal(await first.locator('code').textContent(), chosen);
    await p.setViewportSize({width: 375, height: 812});
    await p.click('[href="#oll"]');
    await p.waitForSelector('main[data-v="oll"]');
    await p.selectOption('[data-filter=g]', '2-look');
    assert.equal(await p.locator('.card').count(), 10);
    await p.click('[data-layout=grid]');
    await p.click('.topic-help summary');
    assert.ok(await p.isVisible('.topic-help [data-faq=diagrams]'));
    await p.keyboard.press('Escape');
    assert.ok(!await p.isVisible('.topic-help [data-faq=diagrams]'));
    for (const view of ['pll', 'oll', 'f2l', 'train', 'smart', 'timer', 'insights', 'help']) {
      await p.evaluate(view => { location.hash = view; }, view);
      await p.waitForSelector('main[data-v="' + view + '"]');
      if (view === 'timer') await p.waitForSelector('#tm-clock');
      for (const width of [320, 375, 640, 641, 850, 980, 1080, 1440]) {
        await p.setViewportSize({width, height: 812});
        const layout = await p.evaluate(() => ({
          overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
          clippedNav: [...document.querySelectorAll('.tabs a')].some(a => a.getBoundingClientRect().right > innerWidth + 1),
          clippedMoves: [...document.querySelectorAll('.card code')].some(c => c.scrollWidth > c.clientWidth + 1)
        }));
        assert.deepEqual(layout, { overflow: 0, clippedNav: false, clippedMoves: false }, view + ' at ' + width + ': ' + JSON.stringify(layout));
      }
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
