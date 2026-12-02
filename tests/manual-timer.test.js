// Manual timer with keyboard and touch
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
(async () => { const b = await chromium.launch(); const R = {};
 const p = await b.newPage({ viewport: { width: 1100, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
 await p.addInitScript(() => { if (!sessionStorage.getItem('x')) { localStorage.clear(); sessionStorage.setItem('x', '1'); } });
 await p.goto(PAGE + '#timer'); await p.waitForTimeout(400);
 R.idleText = (await p.textContent('.tm-status')).slice(0, 60);
 // with inspection: tap space -> inspection, hold -> blue, release -> running, space -> stop
 await p.keyboard.press('Space'); await p.waitForTimeout(150); R.p1 = await p.evaluate(() => TM.phase + '/' + TM.manual);
 await p.keyboard.down('Space'); await p.waitForTimeout(100); R.hold1 = await p.evaluate(() => document.getElementById('tm-clock').className);
 await p.waitForTimeout(300); R.hold2 = await p.evaluate(() => [document.getElementById('tm-clock').className, document.querySelector('.tm-status').textContent]);
 await p.screenshot({ path: OUT + 'man-armed.png' });
 await p.keyboard.up('Space'); await p.waitForTimeout(1200); R.running = await p.evaluate(() => [TM.phase, document.getElementById('tm-clock').textContent]);
 await p.keyboard.press('Space'); await p.waitForTimeout(200);
 R.after = await p.evaluate(() => ({ phase: TM.phase, solves: SOLVES.length, last: SOLVES.at(-1), result: !!document.querySelector('.tm-result'), sub: document.querySelector('.tm-sub').textContent }));
 await p.screenshot({ path: OUT + 'man-result.png' });
 // short hold (released before blue) does not start
 await p.click('#tm-insp'); await p.waitForTimeout(50);
 await p.keyboard.down('Space'); await p.waitForTimeout(100); await p.keyboard.up('Space'); await p.waitForTimeout(100); R.shortHold = await p.evaluate(() => TM.phase);
 // Esc aborts a manual solve
 await p.keyboard.down('Space'); await p.waitForTimeout(400); await p.keyboard.up('Space'); await p.waitForTimeout(300); R.run2 = await p.evaluate(() => TM.phase);
 await p.keyboard.press('Escape'); await p.waitForTimeout(100); R.esc = await p.evaluate(() => ({ phase: TM.phase, solves: SOLVES.length }));
 await p.close();
 // phone: touch and hold the time
 const ctx = await b.newContext({ ...devices['Pixel 7'] }); const q = await ctx.newPage(); q.on('pageerror', e => errs.push(e.message));
 await q.goto(PAGE + '#timer'); await q.waitForTimeout(400);
 await q.evaluate(() => { TM.inspection = false; timerUpdate(); });
 const box = await (await q.$('.tm-clock.mzone')).boundingBox(); const x = box.x + box.width / 2, y = box.y + 30;
 const cdp = await ctx.newCDPSession(q);
 const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
 await touch('touchStart', [{ x, y }]); await q.waitForTimeout(450); R.phArmed = await q.evaluate(() => TM.hold);
 await touch('touchEnd', []); await q.waitForTimeout(800); R.phRun = await q.evaluate(() => TM.phase);
 await q.screenshot({ path: OUT + 'man-phone-run.png' });
 await touch('touchStart', [{ x: 200, y: 400 }]); await q.waitForTimeout(50); await touch('touchEnd', []); await q.waitForTimeout(300);
 R.phDone = await q.evaluate(() => ({ phase: TM.phase, solves: SOLVES.length, t: SOLVES.at(-1) && SOLVES.at(-1).t }));
 await q.screenshot({ path: OUT + 'man-phone-done.png' });
 console.log(JSON.stringify(R, null, 1), errs); await b.close(); })();
