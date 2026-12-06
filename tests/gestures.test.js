// U4 / D4 gestures while practising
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
  await p.goto(PAGE + '#smart'); await p.waitForTimeout(300);
  await p.click('[data-sm=connect]'); await p.waitForTimeout(150);
  await p.evaluate(() => __hello()); await p.waitForTimeout(80);
  await p.click('.modal [data-sync=keep]'); await p.waitForTimeout(80);
  const T = async ms => { for (const m of ms) await p.evaluate(m => __turn(m), m); await p.waitForTimeout(40); };
  const q = a => a.split(' ').filter(Boolean).flatMap(t => t.endsWith('2') ? [t[0], t[0]] : [t]);
  const toastTxt = () => p.evaluate(() => { const e = document.getElementById('sm-toast'); return e.hidden ? null : e.textContent; });
  const R = {};
  // A. smart tab: scramble a bit, D4 marks solved; U4 without gyro explains
  await T(['R', 'F']); await T(['D', 'D', 'D', 'D']);
  R.A_D4 = { solved: await p.evaluate(() => Detect.isSolved(SM.st)), toast: await toastTxt() };
  await p.waitForTimeout(2100); await T(['U', 'U', 'U', 'U']); R.A_U4_noGyro = await toastTxt();
  // B-E. timer
  await p.evaluate(() => { location.hash = '#timer'; }); await p.waitForTimeout(500);
  const scr = await p.evaluate(() => TM.scramble); const sm = q(scr);
  await T(sm.slice(0, 5)); await p.waitForTimeout(2100); await T(["D'", "D'", "D'", "D'"]);
  R.B_D4_midScramble = await p.evaluate(() => ({ solved: Detect.isSolved(SM.st), phase: TM.phase, restarted: TM.done === 0 && TM.pending.length === TM.total }));
  await p.waitForTimeout(2100); await T(sm);
  R.C_scrambled = await p.evaluate(() => TM.phase);
  await p.waitForTimeout(2100); await T(['U', 'U', 'U', 'U']);
  R.C_U4_inInspection = await p.evaluate(sc => ({ phase: TM.phase, solves: SOLVES.length, stillScrambled: Detect.toFacelets(SM.st) === Detect.toFacelets(Cube.apply(Cube.solved(), sc)) }), scr);
  await p.waitForTimeout(2100); await T(['D', 'D', 'D', 'D']);
  R.D_D4_atStart = await p.evaluate(() => ({ phase: TM.phase, solves: SOLVES.length, solved: Detect.isSolved(SM.st) }));
  // E. mid-solve D4 ignored
  const scr2 = await p.evaluate(() => TM.scramble); await p.waitForTimeout(2100); await T(q(scr2)); await p.waitForTimeout(2100);
  await T(['R', 'U', "R'", "U'", 'F', 'B']); await T(['D', 'D', 'D', 'D']);
  R.E_D4_midSolve_ignored = await p.evaluate(() => ({ phase: TM.phase, solved: Detect.isSolved(SM.st) }));
  // I. a scramble ending in D2, then a solve opening with D2, is not a D4 (it used to throw the timer back to the scramble)
  await p.evaluate(() => { markSolved(); TM.scramble = "R U F D2"; startScramble(false); timerUpdate(); }); await p.waitForTimeout(2100);
  await T(q("R U F D2")); await T(['D', 'D']);
  R.I_scrambleEndPlusSolveStart = await p.evaluate(() => ({ phase: TM.phase, scramble: TM.scramble, solved: Detect.isSolved(SM.st) }));
  check(R.I_scrambleEndPlusSolveStart.phase === 'running' && !R.I_scrambleEndPlusSolveStart.solved, 'D2 at the end of a scramble plus D2 at the start of the solve must not count as D4');
  // F-H. practice
  await p.evaluate(() => { location.hash = '#smart'; }); await p.waitForTimeout(300);
  await p.click('[data-sm=solved]'); await p.waitForTimeout(50);
  await p.click('[data-sm=practice]'); await p.waitForTimeout(50);
  const setup = await p.evaluate(() => SM.setup);
  await T(q(setup)); R.F_before = await p.evaluate(() => SM.phase);
  await p.waitForTimeout(2100); await T(['U', 'U', 'U', 'U']); R.G_U4_ready = await p.evaluate(() => SM.phase);
  await p.waitForTimeout(2100); await T(['D', 'D', 'D', 'D']);
  R.F_D4_ready = await p.evaluate(() => ({ phase: SM.phase, solved: Detect.isSolved(SM.st), times: Object.keys(TIMES).length }));
  await T(q(setup).slice(0, 3)); await p.waitForTimeout(2100); await T(['D', 'D', 'D', 'D']);
  R.H_D4_midSetup = await p.evaluate(() => ({ phase: SM.phase, solved: Detect.isSolved(SM.st) }));
  console.log(JSON.stringify(R, null, 1), errs); await b.close();
})();
