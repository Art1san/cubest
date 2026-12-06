// The result view keeps full width when a solve can't be rebuilt turn by turn (stage-split fallback)
const PAGE = require('url').pathToFileURL(require('path').join(__dirname, '..', 'index.html')).href;
const OUT = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(OUT, { recursive: true });
const check = (ok, what) => { if (!ok) { console.error('FAILED: ' + what); process.exitCode = 1; } };
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 400, height: 900 }, deviceScaleFactor: 2 });
  p.on('pageerror', e => check(false, 'page error: ' + e.message));
  await p.goto(PAGE + '#timer'); await p.waitForTimeout(400);
  await p.evaluate(() => {
    const a = { cross: 1560, f2l: 14850, oll: 3690, pll: 4980, stageMoves: { cross: 5, f2l: 36, oll: 19, pll: 16 }, pairTimes: [2940, 6030, 3240, 2640], pause: { longest: 3990, count: 5, sum: 8980 }, ollCase: 'OLL 27', pllCase: 'Ua', htm: 76 };
    const s = { t: 25080, pen: 0, d: Date.now(), scr: 'R U', a };   // no turns recorded, so it can't be rebuilt
    SOLVES.push(s); TM.last = s; TM.showResult = true; timerUpdate();
  });
  await p.waitForTimeout(200);
  const R = await p.evaluate(() => {
    const w = sel => { const e = document.querySelector(sel); return e ? Math.round(e.getBoundingClientRect().width) : 0; };
    return { fg: w('.tm-result-fg'), fallback: w('.tm-splitsfb'), bar: w('.splitbar'), splits: w('.splits') };
  });
  await p.screenshot({ path: OUT + 'result-layout.png', fullPage: true });
  check(R.fallback > 0, 'fallback splits shown');
  check(R.fallback >= R.fg - 1, 'fallback splits fill the result width');
  check(R.bar > R.fg * 0.8, 'stage bar is not squished');
  console.log(JSON.stringify(R)); await b.close();
})();
