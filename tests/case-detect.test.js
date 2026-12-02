// Detecting which algorithm you used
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
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1000, height: 1600 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    try { localStorage.setItem('cfop-mac-XMD-TornadoV4-i-1092', 'CC:A3:00:00:10:92'); } catch (e) {}
    let handler = null, ts = 1000; const hist = [];
    const fb = f => { const nib = [...f].map(c => 'LRDUFB'.indexOf(c)), o = []; for (let i = 0; i < 27; i++) o.push(nib[2 * i] | (nib[2 * i + 1] << 4)); return o; };
    const be = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
    const code = m => { const ax = 'URFDLB'.indexOf(m[0]); const k = [4, 1, 3, 0, 2, 5].indexOf(ax); return k * 2 + 1 + (m.endsWith("'") ? 0 : 1); };
    const fire = c => { const enc = SmartCube._test.qyEncrypt(c); handler({ target: { value: new DataView(new Uint8Array(enc).buffer) } }); };
    window.__hello = () => fire([0x02, ...be(ts), ...fb('UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB'), 0, 100, ...Array(55).fill(0)]);
    window.__turn = m => { ts += 50; hist.unshift([code(m), ts]);
      const c = Array(89).fill(0); c[0] = 0x03; be(ts).forEach((x, i) => c[1 + i] = x); c[32] = hist[0][0]; c[33] = 100;
      for (let k = 1; k < 10 && k < hist.length; k++) { const off = 91 - 5 * k - 2; be(hist[k][1]).forEach((x, i) => c[off + i] = x); c[off + 4] = hist[k][0]; }
      fire(c); };
    const chr = { addEventListener: (_, f) => { handler = f; }, startNotifications: async () => {}, writeValue: async () => {} };
    const dev = { name: 'XMD-TornadoV4-i-1092', addEventListener() {}, gatt: { connected: true, disconnect() {}, connect: async () => ({ getPrimaryService: async () => ({ getCharacteristic: async () => chr }) }) } };
    Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => dev } });
  });
  const R = {};
  await p.goto(PAGE + '#pll'); await p.waitForTimeout(400);
  await p.click('#cubepill'); await p.waitForTimeout(150);
  await p.evaluate(() => __hello()); await p.waitForTimeout(80);
  await p.click('.modal [data-sync=keep]'); await p.waitForTimeout(80);
  await p.evaluate(() => { location.hash = '#pll'; }); await p.waitForTimeout(300);
  R.cardAlgsLink = await p.textContent('.card[data-case="T"] .alt');
  await p.click('.card[data-case="T"] .title-btn'); await p.waitForTimeout(150);
  R.options = await p.$$eval('.cm-alg code', els => els.map(e => e.textContent));
  const T = async ms => { for (const m of ms) await p.evaluate(m => __turn(m), m); await p.waitForTimeout(30); };
  const q = a => a.split(' ').filter(Boolean).flatMap(t => t.endsWith('2') ? [t[0], t[0]] : [t]);
  const setup = await p.evaluate(() => CM.setup);
  const yTop = ms => ms.map(m => ({ U: 'D', D: 'U', R: 'L', L: 'R', F: 'F', B: 'B' })[m[0]] + m.slice(1));
  for (const m of yTop(q(setup))) { await p.evaluate(m => __turn(m), m); }
  await p.waitForTimeout(50);
  R.setupTracking = await p.evaluate(() => ({ done: CM.tr.done, total: CM.tr.total, offTrack: CM.tr.pending.filter(g => g.fix).length }));
  R.afterSetup = await p.evaluate(() => CM.phase);
  // the case should sit on the yellow face: the cube's D
  R.caseOnFace = await p.evaluate(() => { const d = Detect.detect(SM.st); return { yellowFaceIsTop: d.topColour === 'D' }; });
  await p.screenshot({ path: OUT + 'cm-ready.png' });
  // execute option 2 holding the cube with a y2 + pre-AUF, as the cube would see it
  const opt2 = R.options[1];
  // hold the cube rotated y2, then find the top-layer adjustment that lines the case up for this alg
  const seen = await p.evaluate(a => { for (const u of ['', 'U', 'U2', "U'"]) { const f = faceOnly('z2 y2 ' + u + ' ' + a); const st = Cube.apply(Cube.clone(SM.st), f); const d = Detect.detect(st); if (d.stage === 'solved' || d.stage === 'auf') return f; } return null; }, opt2);
  await T(q(seen)); await p.waitForTimeout(100);
  console.log('dbg', R.afterSetup, setup, await p.evaluate(() => ({ phase: CM.phase, d: Detect.detect(SM.st).stage, res: CM.result, moves: CM.moves })));
  R.result = await p.evaluate(() => ({ phase: CM.phase, ok: CM.result && CM.result.ok, alg: CM.result && CM.result.det && CM.result.det.alg, exact: CM.result && CM.result.det && CM.result.det.exact, idx: CM.result && optionsFor(CM.c).indexOf(CM.result.det.alg) + 1, stats: algStats(CM.c, CM.result.det.alg) }));
  await p.screenshot({ path: OUT + 'cm-done.png' });
  // choose option 2 as mine
  await p.click('.cm-alg [data-cm="mine"][data-i="1"]'); await p.waitForTimeout(80);
  R.mine = await p.evaluate(() => myAlg(findCase('T')));
  // unlisted: option 1 with six sexy moves inserted after the first turn
  const setup2 = await p.evaluate(() => CM.setup); R.phase2 = await p.evaluate(() => CM.phase);
  for (const m of yTop(q(setup2))) await p.evaluate(m => __turn(m), m); await p.waitForTimeout(50);
  const own = await p.evaluate(a => { let s = null; for (const u of ['', 'U', 'U2', "U'"]) { const f = faceOnly('z2 ' + u + ' ' + a); const d = Detect.detect(Cube.apply(Cube.clone(SM.st), f)); if (d.stage === 'solved' || d.stage === 'auf') s = f.split(' '); }  const k = s.findIndex(t => t[0] !== 'U') + 2; return [...s.slice(0, k), ...Array(6).fill("R U R' U'").join(' ').split(' '), ...s.slice(k)].join(' '); }, R.options[0]);
  await T(q(own)); await p.waitForTimeout(100);
  R.own = await p.evaluate(() => ({ ok: CM.result.ok, listed: !!CM.result.det.alg, user: CM.result.det.user.split(' ').length }));
  await p.click('[data-cm="addalg"]'); await p.waitForTimeout(80);
  R.optionsAfterAdd = await p.$$eval('.cm-alg', e => e.length);
  await p.click('[data-cm="close"]'); await p.waitForTimeout(200);
  R.cardShowsMine = await p.evaluate(() => document.querySelector('.card[data-case="T"] .alg code').textContent);
  console.log(JSON.stringify(R, null, 1), errs); await b.close();
})();
