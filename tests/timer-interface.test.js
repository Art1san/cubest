const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const url = require('node:url').pathToFileURL(require('node:path').join(__dirname, '..', 'index.html')).href;

(async () => {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({viewport:{width:1100, height:820}, colorScheme:'dark'});
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
      value:{writeText:async s => { window.copied = s; }}
    }));
    await p.goto(url+'#timer');
    await p.waitForFunction(() => historyStore.ready && TM.scramble);
    await p.click('.tm-sh [data-copy]');
    assert.ok(await p.evaluate(() => copied === TM.scramble));
    await p.click('[data-sess=new]');
    await p.fill('#sess-name','Warm-up');
    await p.keyboard.press('Space');
    assert.equal(await p.evaluate(() => TM.phase),'idle');
    await p.click('#tm-insp');
    assert.equal(await p.inputValue('#sess-name'),'Warm-up ');
    assert.match(await p.innerText('.tm-status'),/Let go to start/);
    await p.click('[data-sess=cancel]');
    await p.click('#setbtn');
    await p.keyboard.press('Space');
    assert.equal(await p.evaluate(() => TM.phase), 'idle');
    await p.keyboard.press('Escape');
    await p.locator('#tm-clock').click();
    await p.keyboard.down('Space');
    await p.waitForFunction(() => TM.hold === 2);
    await p.evaluate(() => window.dispatchEvent(new Event('blur')));
    await p.keyboard.up('Space');
    assert.deepEqual(await p.evaluate(() => [TM.hold,TM.phase,SOLVES.length]),[0,'idle',0]);

    await p.evaluate(() => {
      for (let i=0;i<6;i++) SOLVES.push({manual:true,d:Date.now(),scr:'R U F',t:12000+i*1000,pen:0});
      TM.last=SOLVES.at(-1); TM.showResult=true; timerUpdate();
    });
    await p.click('[data-sa=open]');
    const title = await p.innerText('#sa-modal .sv-head .muted');
    assert.match(title,/Solo · 6 solves$/);
    await p.keyboard.press('Escape');
    assert.ok(await p.evaluate(() => document.activeElement.matches('[data-sa=open]')));
    await p.setViewportSize({width:360,height:760});
    assert.match(await p.innerText('.session-glance'),/ao5/);
    await p.click('.tm-actions [data-open]');
    assert.match(await p.innerText('.manual-summary'), /1.00s slower/);
    assert.match(await p.innerText('.manual-summary'), /15.00/);
    await p.click('[data-sv=p2]');
    assert.equal(await p.getAttribute('[data-sv=p2]','aria-pressed'),'true');
    assert.equal(await p.innerText('.manual-summary strong'),'19.00+');
    await p.click('[data-sv=use]');
    assert.equal(await p.evaluate(() => TM.scramble),'R U F');
    assert.equal(await p.locator('.tm-result').count(),0);
    await p.evaluate(() => { TM.showResult=true; timerUpdate(); });
    await p.click('[data-tm=del]');
    assert.equal(await p.evaluate(() => SOLVES.length),6);
    await p.click('[data-tm=del]');
    assert.equal(await p.evaluate(() => SOLVES.length),5);
    await p.click('.tabs [data-v=insights]');
    await p.waitForSelector('#in-cursor');
    await p.click('[data-shift="-1"]');
    assert.equal(await p.inputValue('#in-cursor'),'3');
    await p.click('[data-shift="1"]');
    await p.click('#in-detail [data-open]');
    await p.click('[data-sv=dnf]');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.in-miss').count(),1);
    assert.match(await p.innerText('#in-detail'),/DNF/);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
