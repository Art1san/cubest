// Connecting a cube from the top bar and syncing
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
  await p.goto(PAGE + '#timer');
  await p.waitForTimeout(400);
  const scr0 = await p.evaluate(() => TM.scramble);
  await p.click('#cubepill'); await p.waitForTimeout(150);
  await p.evaluate(() => __hello()); await p.waitForTimeout(80);
  await p.click('.modal [data-sync=keep]'); await p.waitForTimeout(80);
  const phase1 = await p.evaluate(() => TM.phase);
  // use a CFOP-shaped scramble so the splits are meaningful
  const sol = await p.evaluate(() => {
    const parts = ["F2 B2", "U R U' R'", "y U R U' R' y'", "y2 U R U' R' y2", "y' U R U' R' y", "F R U R' U' F'", "R U R' U R U2 R'", "R U R' U' R' F R2 U' R' U' R U R' F'"];
    const sol = parts.map(x => faceOnly(x)).join(' ');
    TM.scramble = Cube.invert(sol); startScramble(false); timerUpdate(); return sol;
  });
  const scr = await p.evaluate(() => TM.scramble);
  const q = a => a.split(' ').filter(Boolean).flatMap(t => t.endsWith('2') ? [t[0], t[0]] : [t]);
  const moves = q(scr);
  // do the first 3 moves, then a wrong turn
  for (const m of moves.slice(0, 3)) await p.evaluate(m => __turn(m), m);
  const wrong = moves[3][0] === 'D' ? 'U' : 'D';
  await p.evaluate(m => __turn(m), wrong); await p.waitForTimeout(50);
  const fixShown = await p.evaluate(() => TM.pending.filter(g => g.fix).map(gName).join(' '));
  await p.screenshot({ path: OUT + 'tm-fix.png', clip: { x: 0, y: 0, width: 1000, height: 560 } });
  await p.evaluate(m => __turn(m), wrong + "'");
  for (const m of moves.slice(3)) await p.evaluate(m => __turn(m), m);
  await p.waitForTimeout(60);
  const phase2 = await p.evaluate(() => TM.phase);
  await p.waitForTimeout(1200);
  // solve with ~120ms per move, one 1.5s pause in F2L
  const sm = q(sol); let i = 0;
  for (const m of sm) { await p.evaluate(m => __turn(m), m); await p.waitForTimeout(i === 12 ? 1500 : 120); i++; }
  await p.waitForTimeout(150);
  const res = await p.evaluate(() => ({ phase: TM.phase, solves: SOLVES.length, last: TM.last && { t: TM.last.t, pen: TM.last.pen, ...TM.last.a } }));
  await p.screenshot({ path: OUT + 'tm-done.png', fullPage: true });
  console.log({ scr0Len: scr0.split(' ').length, phase1, fixShown, wrong, phase2, res: { ...res, last: res.last && { t: res.last.t, cross: res.last.cross, f2l: res.last.f2l, oll: res.last.oll, pll: res.last.pll, ollCase: res.last.ollCase, pllCase: res.last.pllCase, twoLookOLL: res.last.twoLookOLL, pause: res.last.pause, pairs: res.last.pairTimes } }, errs });
  await b.close();
})();
