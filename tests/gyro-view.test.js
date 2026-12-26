// 3D view: steady through turn jolts, follows real rotations, straightens slow drift when held still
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
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1000, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(require('./fixtures/smart-cube'));
  await p.addInitScript(() => {
    try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('cfop-lab-solves', JSON.stringify([{ t: 31000, pen: 0, d: Date.now(), scr: 'R U', a: null }, { t: 29000, pen: 0, d: Date.now(), scr: 'R U', a: null }])); sessionStorage.setItem('seeded', '1'); } } catch (e) {}
  });

  const R = {};
  await p.goto(PAGE + '#smart'); await p.waitForTimeout(500);
  await p.click('#cubepill'); await p.waitForTimeout(150); await p.evaluate(() => __hello()); await p.waitForTimeout(80);
  await p.click('.modal [data-sync=keep]'); await p.waitForTimeout(150);
  // stream gyro readings like the cube does (~10 a second); turns go out on their own clock
  const stream = async (qf, ms, turnEvery) => { const t0 = Date.now(); let n = 0, lastTurn = 0;
    while (Date.now() - t0 < ms) { const t = Date.now() - t0;
      await p.evaluate(([qf, t]) => __gyro(eval(qf)(t)), [qf, t]);
      if (turnEvery && t - lastTurn >= turnEvery) { lastTurn = t; await p.evaluate(m => __turn(m), ['R', "R'", 'U', "U'"][n++ % 4]); }
      await p.waitForTimeout(turnEvery ? 50 : 100); } };
  await p.evaluate(() => { window.__ang = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z))) * 180 / Math.PI; });
  const shownOff = expr => p.evaluate(e => __ang(G.shown, eval(e)), expr);
  await stream('() => Q.id()', 600);                                   // calibrate: G.q0 = identity
  // 1. turn jolts: 25 degree wobble while turning, back to rest after
  await stream('t => Q.axis([Math.SQRT1_2, 0, Math.SQRT1_2], t < 200 ? 0 : 25 * Math.sin(t / 60))', 1500, 120);
  R.joltOffAtEnd = await shownOff('Q.id()');
  await stream('() => Q.id()', 800); R.afterJolt = await shownOff('Q.id()');
  // 2. a real rotation (y, 90 degrees) while turning is followed
  await stream('t => Q.axis([0, 1, 0], Math.min(90, t / 4))', 1200, 150);
  await stream('() => Q.axis([0, 1, 0], 90)', 900); R.afterRotation = await shownOff('Q.axis([0, 1, 0], 90)');
  // 3. slow drift of 10 degrees while held still: straightened to square
  await stream('() => Q.axis([0, 1, 0], 100)', 2500); R.driftStraightened = await shownOff('Q.axis([0, 1, 0], 90)');
  // 3b. the same in the hand: a few degrees of wobble all the time, 10 degrees of drift the other way
  await stream('t => Q.mul(Q.axis([0, 1, 0], 80), Q.axis([Math.SQRT1_2, 0, Math.SQRT1_2], 3 * Math.sin(t / 90)))', 3000);
  R.handDriftLeft = await p.evaluate(() => __ang(Q.mul(Q.conj(G.q0), Q.axis([0, 1, 0], 80)), Q.axis([0, 1, 0], 90)));
  // a view reset writes what it corrected to the Bluetooth log
  await p.evaluate(() => resetView()); R.resetLog = await p.evaluate(() => SmartCube.getLog().filter(l => /view reset/.test(l)).pop() || '');
  R.versionLogged = await p.evaluate(() => SmartCube.getLog().some(l => /Version /.test(l)));
  // 4. with straightening off, a held tilt stays as it is
  await p.click('#setbtn'); await p.click('[data-straight]'); await p.click('#setbtn');
  await stream('() => Q.axis([0, 1, 0], 100)', 300); const q0 = await p.evaluate(() => G.q0);
  await stream('() => Q.mul(Q.axis([0, 1, 0], 100), Q.axis([1, 0, 0], 12))', 2000);
  R.tiltKeptWhenOff = await p.evaluate(q0 => __ang(G.q0, q0), q0);
  R.toggle = await p.evaluate(() => document.getElementById('straighttoggle').textContent);
  check(R.joltOffAtEnd < 6, 'view stays steady while turning (off by ' + R.joltOffAtEnd.toFixed(1) + ')');
  check(R.afterJolt < 2, 'view back to rest after the turns');
  check(R.afterRotation < 4, 'real rotation followed');
  check(R.driftStraightened < 2, 'drift straightened when held still');
  check(R.handDriftLeft < 2, 'drift straightened while held with a little hand wobble (left ' + R.handDriftLeft.toFixed(1) + ')');
  check(/view reset: was .* straightened/.test(R.resetLog), 'view reset is logged');
  check(R.versionLogged, 'app version is in the Bluetooth log');
  check(R.tiltKeptWhenOff < 2, 'straightening off leaves the view reference alone');
  console.log(JSON.stringify(R, null, 1), errs); await b.close();
})();
