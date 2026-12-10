// Self-correcting from the cube's own state reports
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
  await p.addInitScript(() => {
    try { localStorage.setItem('cfop-mac-XMD-TornadoV4-i-1092', 'CC:A3:00:00:10:92'); if (!sessionStorage.getItem('seeded')) { localStorage.setItem('cfop-lab-solves', JSON.stringify([{ t: 31000, pen: 0, d: Date.now(), scr: 'R U', a: null }, { t: 29000, pen: 0, d: Date.now(), scr: 'R U', a: null }])); sessionStorage.setItem('seeded', '1'); } } catch (e) {}
    let handler = null, ts = 1000; const hist = [];
    const fb = f => { const nib = [...f].map(c => 'LRDUFB'.indexOf(c)), o = []; for (let i = 0; i < 27; i++) o.push(nib[2 * i] | (nib[2 * i + 1] << 4)); return o; };
    const be = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
    const code = m => { const ax = 'URFDLB'.indexOf(m[0]); const k = [4, 1, 3, 0, 2, 5].indexOf(ax); return k * 2 + 1 + (m.endsWith("'") ? 0 : 1); };
    const fire = c => { const enc = SmartCube._test.qyEncrypt(c); handler({ target: { value: new DataView(new Uint8Array(enc).buffer) } }); };
    window.__hello = () => fire([0x02, ...be(ts), ...fb('UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB'), 0, 100, ...Array(55).fill(0)]);
    window.__cube = null;
    window.__turn = (m, opt = {}) => { ts += 50; if (!window.__cube) window.__cube = Cube.solved(); Cube.apply(window.__cube, m); const shown = opt.as || m; hist.unshift([code(shown), ts]);
      const c = Array(89).fill(0); c[0] = 0x03; be(ts).forEach((x, i) => c[1 + i] = x); c[32] = hist[0][0]; c[33] = 100;
      fb(Detect.toFacelets(window.__cube)).forEach((x, i) => c[5 + i] = x);
      for (let k = 1; k < 10 && k < hist.length; k++) { const off = 91 - 5 * k - 2; be(hist[k][1]).forEach((x, i) => c[off + i] = x); c[off + 4] = hist[k][0]; }
      fire(c); };
    const chr = { addEventListener: (_, f) => { handler = f; }, startNotifications: async () => {}, writeValue: async () => {} };
    const dev = { name: 'XMD-TornadoV4-i-1092', addEventListener() {}, gatt: { connected: true, disconnect() {}, connect: async () => ({ getPrimaryService: async () => ({ getCharacteristic: async () => chr }) }) } };
    Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => dev } });
  });

  const R = {};
  await p.goto(PAGE + '#smart'); await p.waitForTimeout(400);
  // unit: correction math on random states
  R.unit = await p.evaluate(() => {
    const rnd = n => Array.from({ length: n }, () => 'URFDLB'[Math.random() * 6 | 0] + ['', "'", '2'][Math.random() * 3 | 0]).join(' ');
    let ok = 0, bad = 0;
    for (let t = 0; t < 200; t++) {
      const A = rnd(20), M = rnd(15);
      const raw0 = Cube.apply(Cube.solved(), A), app0 = Cube.solved();   // cube thinks scrambled, user marked solved
      const C = CubeSync.correction(Detect.toFacelets(raw0), Detect.toFacelets(app0));
      const raw1 = Cube.apply(Cube.clone(raw0), M), app1 = Cube.apply(Cube.clone(app0), M);
      CubeSync.apply(C, Detect.toFacelets(raw1)) === Detect.toFacelets(app1) ? ok++ : bad++;
    }
    return { ok, bad, solvedString: Detect.toFacelets(Cube.solved()).slice(0, 12) };
  });
  // e2e: connect (cube reports solved), sync, then a garbled move packet
  await p.click('#cubepill'); await p.waitForTimeout(150); await p.evaluate(() => __hello()); await p.waitForTimeout(80);
  await p.click('.modal [data-sync=keep]'); await p.waitForTimeout(100);
  const T = async (ms, o) => { for (const m of ms) { await p.evaluate(([m, o]) => __turn(m, o), [m, o || {}]); await p.waitForTimeout(20); } };
  await T(['R', 'U', "R'"]);
  await T(['F'], { as: 'B' });     // the cube turned F but the packet says B
  await T(["U'"]);
  R.garbled = await p.evaluate(() => ({ match: Detect.toFacelets(SM.st) === Detect.toFacelets(__cube), resyncs: SM.resyncs }));
  // mark as solved while the cube still believes it's scrambled, then keep turning, then another garbled packet
  await p.evaluate(() => markSolved()); await p.waitForTimeout(50);
  await T(['R', 'U']); R.afterMark = await p.evaluate(() => ({ appSolvedPlusRU: Detect.toFacelets(SM.st) === Detect.toFacelets(Cube.apply(Cube.solved(), 'R U')), resyncs: SM.resyncs }));
  await T(['L'], { as: 'D' }); await T(['B']);
  R.afterMarkGarbled = await p.evaluate(() => ({ ok: Detect.toFacelets(SM.st) === Detect.toFacelets(Cube.apply(Cube.solved(), 'R U L B')), resyncs: SM.resyncs }));
  // timer: a misreported turn in the middle of a scramble must not end in "doesn't match the scramble"
  await p.evaluate(() => { location.hash = '#timer'; }); await p.waitForTimeout(400);
  await p.evaluate(() => { markSolved(); TM.scramble = "R U2 F' D L2 B"; startScramble(false); timerUpdate(); }); await p.waitForTimeout(80);
  await T(['R', 'U', 'U']); await T(["F'"], { as: "B'" }); await T(['D', 'L', 'L', 'B']);
  R.timerGarbled = await p.evaluate(() => ({ phase: TM.phase, match: Detect.toFacelets(SM.st) === Detect.toFacelets(__cube) }));
  check(['ready', 'inspect'].includes(R.timerGarbled.phase), 'scramble with a misreported turn still reaches the timer');
  // a misreported turn halfway through a double move (one turn of L2 reported as D)
  await p.evaluate(() => { markSolved(); TM.scramble = "R U2 F' D L2 B"; startScramble(false); timerUpdate(); }); await p.waitForTimeout(80);
  await T(['R', 'U', 'U', "F'", 'D', 'L']); await T(['L'], { as: 'D' }); await T(['B']);
  R.timerGarbledHalf = await p.evaluate(() => TM.phase);
  check(['ready', 'inspect'].includes(R.timerGarbledHalf), 'misread turn halfway through a double move still reaches the timer');
  // and a stray wrong turn the cube misreports: the fix shown is the real one
  await p.evaluate(() => { markSolved(); TM.scramble = 'R U F'; startScramble(false); timerUpdate(); }); await p.waitForTimeout(80);
  await T(['R']); await T(['L'], { as: 'B' });
  R.strayFix = await p.evaluate(() => TM.pending.map(x => (x.fix ? '!' : '') + gName(x)).join(' '));
  await T(["L'", 'U', 'F']); R.afterStray = await p.evaluate(() => TM.phase);
  check(R.strayFix === "!L' U F", 'shows the real fix after a misreported stray turn');
  check(['ready', 'inspect'].includes(R.afterStray), 'fixing a misreported stray turn finishes the scramble');
  // and from "doesn't match": undoing back onto the scramble resumes it
  await p.evaluate(() => { markSolved(); TM.scramble = 'R U'; startScramble(false); timerUpdate(); }); await p.waitForTimeout(80);
  await T(['R', 'F']); R.wrongLast = await p.evaluate(() => TM.phase);
  await T(["F'", 'U']); R.afterUndo = await p.evaluate(() => TM.phase);
  check(['ready', 'inspect'].includes(R.afterUndo), 'undoing a wrong turn finishes the scramble');
  check(R.unit.bad === 0, 'correction maths'); check(R.garbled.match, 'heals a garbled move'); check(R.afterMarkGarbled.ok, 'heals after Mark as solved');
  console.log(JSON.stringify(R, null, 1), errs); await b.close();
})();
