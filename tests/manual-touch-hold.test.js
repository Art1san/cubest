// Manual timer: touch and hold on a phone
const PAGE = require('url').pathToFileURL(require('path').join(__dirname, '..', 'index.html')).href;
const OUT = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(OUT, { recursive: true });
const check = (ok, what) => { if (!ok) { console.error('FAILED: ' + what); process.exitCode = 1; } };
// any error thrown inside the page fails the test
{ const pw = require('playwright'), launch = pw.chromium.launch.bind(pw.chromium);
  pw.chromium.launch = async (...a) => { const b = await launch(...a), watch = p => p.on('pageerror', e => check(false, 'page error: ' + e.message));
    const np = b.newPage.bind(b), nc = b.newContext.bind(b);
    b.newPage = async (...x) => { const p = await np(...x); watch(p); return p; };
    b.newContext = async (...x) => { const c = await nc(...x); c.on('page', watch); return c; };
    return b; }; }
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); const R = {}; const errs = [];
 const ctx = await b.newContext({ ...devices['Pixel 7'] }); const q = await ctx.newPage(); q.on('pageerror', e => errs.push(e.message));
 await q.addInitScript(() => { if (!sessionStorage.getItem('x')) { localStorage.clear(); sessionStorage.setItem('x', '1'); } });
 await q.goto(PAGE + '#timer'); await q.waitForTimeout(400);
 const cdp = await ctx.newCDPSession(q); const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
 const center = async sel => { const bx = await (await q.$(sel)).boundingBox(); return { x: bx.x + bx.width / 2, y: bx.y + bx.height / 2 }; };
 // count DOM rebuilds of the clock while a finger is down
 await q.evaluate(() => { window.__clk = document.getElementById('tm-clock'); });
 // inspection on: tap the time -> inspection
 let c = await center('#tm-clock'); await touch('touchStart', [c]); await q.waitForTimeout(80); await touch('touchEnd', []); await q.waitForTimeout(200);
 R.afterTap = await q.evaluate(() => TM.phase);
 // long hold anywhere (700 ms) -> armed, same element, then release -> running
 await touch('touchStart', [{ x: 200, y: 500 }]); await q.evaluate(() => { window.__clk = document.getElementById('tm-clock'); });
 await q.waitForTimeout(700); R.held = await q.evaluate(() => ({ hold: TM.hold, sameNode: window.__clk === document.getElementById('tm-clock'), cls: document.getElementById('tm-clock').className, status: document.querySelector('.tm-status').textContent }));
 await touch('touchEnd', []); await q.waitForTimeout(600); R.run = await q.evaluate(() => [TM.phase, document.getElementById('tm-clock').textContent]);
 await touch('touchStart', [{ x: 200, y: 300 }]); await touch('touchEnd', []); await q.waitForTimeout(300);
 R.done = await q.evaluate(() => ({ phase: TM.phase, solves: SOLVES.length }));
 // inspection off: hold the result time, too-short hold then a proper one
 await q.evaluate(() => { TM.inspection = false; });
 c = await center('#tm-clock'); await touch('touchStart', [c]); await q.waitForTimeout(120); await touch('touchEnd', []); await q.waitForTimeout(150);
 R.short = await q.evaluate(() => ({ phase: TM.phase, hold: TM.hold, txt: document.getElementById('tm-clock').textContent }));
 c = await center('#tm-clock'); await touch('touchStart', [c]); await q.evaluate(() => { window.__clk = document.getElementById('tm-clock'); }); await q.waitForTimeout(500);
 R.held2 = await q.evaluate(() => ({ hold: TM.hold, sameNode: window.__clk === document.getElementById('tm-clock'), txt: window.__clk.textContent }));
 await touch('touchEnd', []); await q.waitForTimeout(400); R.run2 = await q.evaluate(() => TM.phase);
 await touch('touchStart', [{ x: 100, y: 300 }]); await touch('touchEnd', []); await q.waitForTimeout(200);
 R.done2 = await q.evaluate(() => SOLVES.length);
 // the stage-bar / buttons don't start the timer
 check(R.done.solves === 1 && R.done2 === 2, 'touch-and-hold starts and stops the timer'); check(R.short.phase !== 'running', 'a short hold does not start');
 console.log(JSON.stringify(R, null, 1), errs); await b.close(); })();
