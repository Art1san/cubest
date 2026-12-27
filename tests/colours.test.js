// Run against the built PWA with an isolated history and no Bluetooth device.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = require('node:url').pathToFileURL(require('node:path').join(__dirname, '..', 'index.html')).href;

(async () => {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport:{width:1280, height:850}, colorScheme:'dark' });
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on('pageerror', err => errors.push(err.message));
    await p.goto(url + '#timer');
    await p.waitForFunction(() => historyStore.ready && TM.scramble);
    const sequence = "R' D' L2 U' B2 U L2 U' L2 U' B2 U F U2 L R' U2 B' L' D' F";
    await p.evaluate(alg => { TM.scramble = alg; startScramble(false); timerUpdate(); }, sequence);
    const markers = p.locator('.scr-tiles button');
    assert.equal(await p.textContent('.scr-tiles'), sequence);
    assert.equal(await p.getAttribute('.tm-sh [data-copy]','data-copy'), sequence);
    assert.deepEqual(await markers.evaluateAll(nodes => nodes.slice(0,6).map(el => el.dataset.sticker)), ['R','Y','O','W','B','W']);
    assert.equal(await p.locator('.scr-tiles [tabindex="0"]').count(), 1);
    await markers.first().focus();
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('Enter');
    assert.equal(await markers.nth(1).getAttribute('aria-pressed'),'true');
    await p.keyboard.press('End');
    await p.keyboard.press('Space');
    assert.equal(await markers.last().getAttribute('aria-pressed'),'true');
    assert.equal(await p.locator('.scr-tiles [aria-pressed=true]').count(),1);
    assert.equal(await p.evaluate(() => TM.phase),'idle');
    await markers.last().click();
    assert.equal(await p.locator('.scr-tiles [aria-pressed=true]').count(),0);

    // Selected and unselected tiles must be readable on their own tint.
    for (const scheme of ['light','dark']) {
      await p.emulateMedia({colorScheme:scheme});
      await markers.nth(4).click();
      const check = await markers.evaluateAll(nodes => {
        const ctx = document.createElement('canvas').getContext('2d',{willReadFrequently:true});
        const luma = colour => {
          ctx.fillStyle = colour; ctx.fillRect(0,0,1,1);
          const rgb = Array.from(ctx.getImageData(0,0,1,1).data.slice(0,3), c => c / 255)
            .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
          return .2126*rgb[0] + .7152*rgb[1] + .0722*rgb[2] + .05;
        };
        const styles = nodes.map(n => getComputedStyle(n));
        const ratios = styles.map(s => {
          const fg = luma(s.color), bg = luma(s.backgroundColor);
          return Math.max(fg,bg)/Math.min(fg,bg);
        });
        return { colours:new Set(styles.map(s=>s.color)).size, min:Math.min(...ratios),
          marked:styles[4].textDecorationLine, clock:document.querySelector('#tm-clock').textContent };
      });
      assert.equal(check.colours,6);
      assert.ok(check.min >= 4.5, scheme+' contrast '+check.min);
      assert.equal(check.marked,'underline');
      assert.equal(check.clock,'0.00');
      await markers.nth(4).click();
    }
    for (const width of [320,390,641,900,961,1280]) {
      await p.setViewportSize({width,height:830});
      const fits = await markers.evaluateAll(nodes => nodes.every(n =>
        n.clientWidth >= n.scrollWidth - 1 && n.getBoundingClientRect().right <= innerWidth));
      assert.ok(fits, 'Clipped move at '+width);
    }
    await markers.nth(3).click();
    await p.keyboard.press('Space');
    await p.waitForFunction(() => TM.phase === 'inspect');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.scr-tiles button');
    assert.equal(await p.locator('.scr-tiles [aria-pressed=true]').count(),0);

    // Automatic tracking keeps its own state and non-colour correction cues.
    const tracking = await p.evaluate(() => {
      SM.conn = 'connected'; SM.st = Cube.solved();
      TM.scramble = "R U2 F'"; startScramble(false); trackScramble('R'); trackScramble('L'); timerUpdate();
      const fix = document.querySelector('.scr .fix');
      const result = [document.querySelector('.scr .done').textContent, fix.textContent,
        fix.dataset.sticker, getComputedStyle(fix).outlineStyle, document.querySelectorAll('[data-mark]').length];
      trackScramble("L'"); timerUpdate();
      const cur = document.querySelector('.scr .cur');
      SM.conn = 'disconnected';
      return [...result,cur.textContent,cur.dataset.sticker,getComputedStyle(cur).textDecorationLine];
    });
    assert.deepEqual(tracking,['R',"L'",'O','dashed',0,'U2','W','underline']);
    const commuting = await p.evaluate(() => {
      const tr = makeTracker('U D F'), el = document.createElement('div');
      trackSeq(tr,'D');
      el.innerHTML = trackerHTML(tr,frameColours());
      return [...el.querySelectorAll('.mv')].map(n => [n.textContent,n.dataset.sticker,n.ariaCurrent]);
    });
    assert.deepEqual(commuting,[['D','Y',null],['U','W','step'],['F','G',null]]);

    // Compare the displayed colours with actual centres BEFORE each turn.
    // Includes wide turns, slices, regrips and every choice of cross colour.
    const mismatches = await p.evaluate(() => {
      const errors = [];
      const check = (alg, letters, state, initial) => {
        const el = document.createElement('code');
        el.innerHTML = letters === LET ? fmtAlg(alg) : moveText(alg, letters);
        if (el.textContent !== alg) errors.push('Changed text '+alg);
        const marks = el.querySelectorAll('[data-sticker]');
        let j = 0;
        for (const token of alg.replace(/[()[\]]/g,' ').trim().split(/\s+/)) {
          const n = FACE_N[token[0].toUpperCase()];
          if (n) {
            const sticker = initial[Cube.at(state,n,n).c], mark = marks[j++];
            if (mark?.dataset.sticker !== sticker || mark.textContent !== token) errors.push(alg+' at '+token);
          }
          Cube.apply(state,token);
        }
        if (marks.length !== j) errors.push('Extra marks '+alg);
      };
      for (const c of [...PLL,...OLL,...EOC,...F2LC]) {
        for (const a of optionsFor(c)) check(a,LET,Cube.solved(),LET);
      }
      for (const bottom of Object.keys(FACE_N)) {
        const frame = solverFrame(bottom);
        check("U D L R F B Rw' F r U l M' D E2 B S F x y2 z' R L",frameColours(frame.map),frame.st,frameColours());
      }
      const custom = document.createElement('code');
      custom.innerHTML = moveText('R <test> U & F');
      if (custom.querySelector('test') || custom.textContent !== 'R <test> U & F') errors.push('Unescaped annotation');
      return errors;
    });
    assert.deepEqual(mismatches,[]);

    // A regrip partway through a fixed last-layer algorithm must not
    // repaint the original sequence for the new hold.
    const grips = await p.evaluate(() => {
      const setup = Cube.invert(faceOnly(PLL.find(c => c.id === 'T').alg));
      SM.st = Cube.apply(Cube.solved(),setup.split(' ').map(m => PHYS[m[0]] + m.slice(1)).join(' '));
      SM.conn = 'connected'; TM.phase = 'ready'; GD.on = GD.used = true;
      const el = document.createElement('div');
      const paint = () => {
        el.innerHTML = guidePanelHTML();
        return [...el.querySelectorAll('.mv')].map(n => n.dataset.sticker).join('');
      };
      const results = [0,1,2,3].map(hold => {
        GD.hold = hold; GD.plan = guideLL(SM.st); GD.tr = makeTracker(GD.plan.moves.join(' '));
        const before = paint(), right = el.querySelector('.mv[data-sticker]:not([data-sticker="Y"])').dataset.sticker;
        GD.tr.done = 1; GD.hold = (hold+1)%4;
        return [right, before === paint(), el.querySelectorAll('[aria-current="step"]').length];
      });
      guideReset(); GD.on = false; SM.conn = 'disconnected'; TM.phase = 'idle';
      return results;
    });
    assert.deepEqual(grips,['O','B','R','G'].map(face => [face,true,1]));

    // Without turn data, the result still names and colours the stages it has.
    // A missing OLL must not move PLL into OLL's place in the palette.
    await p.setViewportSize({width:320,height:760});
    const result = await p.evaluate(() => {
      const s = {d:1,t:67340,pen:2000,scr:'F2',a:{cross:13400,f2l:42700,pll:11240}};
      SOLVES.push(s); TM.last = s; TM.showResult = true; timerUpdate();
      const groups = [...document.querySelectorAll('.splitbar [data-cfop]')];
      const clock = document.querySelector('#tm-clock').getBoundingClientRect();
      const cube = document.querySelector('.tm-result-time .cv').getBoundingClientRect();
      return [groups.map(e => e.dataset.cfop),new Set(groups.map(e => getComputedStyle(e).backgroundColor)).size,
        clock.right < cube.left && cube.right <= innerWidth && cube.width > 0];
    });
    assert.deepEqual(result,[['cross','f2l','pll'],3,true]);

    await p.goto(url + '#train/pll');
    await p.waitForSelector('.classic .answers .ans');
    for (const width of [390,600,640,641,800,801]) {
      await p.setViewportSize({width,height:800});
      const fits = await p.locator('.classic .answers .ans').evaluateAll(nodes =>
        nodes.length === 21 && nodes.every(n => n.clientWidth >= Math.max(n.scrollWidth,24)));
      assert.ok(fits, 'Clipped PLL answers at '+width);
    }
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
