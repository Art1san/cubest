// Trainer tab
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
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1100, height: 1000 } });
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
  await p.goto(PAGE + '#pll'); await p.waitForTimeout(300);
  await p.click('.chip[data-g="2-look"]'); await p.waitForTimeout(100);
  R.pll = await p.$$eval('#main .card[data-case]', e => e.map(x => x.dataset.case));
  await p.evaluate(() => { location.hash = '#oll'; }); await p.waitForTimeout(300);
  await p.click('.chip[data-g="2-look"]'); await p.waitForTimeout(150);
  R.oll = await p.$$eval('#main .card[data-case]', e => e.map(x => x.dataset.case));
  await p.screenshot({ path: OUT + 'tl-oll.png' });
  // practise the L shape on the smart cube
  await p.click('#cubepill'); await p.waitForTimeout(150); await p.evaluate(() => __hello()); await p.waitForTimeout(80);
  await p.click('.modal [data-sync=keep]'); await p.waitForTimeout(80);
  await p.click('.card[data-case="EO L"] .title-btn'); await p.waitForTimeout(200);
  const q = a => a.split(' ').filter(Boolean).flatMap(t => t.endsWith('2') ? [t[0], t[0]] : [t]);
  const yTop = ms => ms.map(m => ({ U: 'D', D: 'U', R: 'L', L: 'R', F: 'F', B: 'B' })[m[0]] + m.slice(1));
  const T = async ms => { for (const m of ms) { await p.evaluate(m => __turn(m), m); await p.waitForTimeout(60); } };
  for (let round = 1; round <= 2; round++) {
    const setup = await p.evaluate(() => CM.setup); await T(yTop(q(setup)));
    const phase = await p.evaluate(() => CM.phase);
    const opt = round - 1; // round 1: option 1, round 2: option 2
    const seen = await p.evaluate(([i]) => { const a = optionsFor(CM.c)[i]; for (const u of ['', 'U', 'U2', "U'"]) { const f = faceOnly('z2 ' + u + ' ' + a); const e = EO.read(Cube.apply(Cube.clone(SM.st), f)); if (e && e.pattern === 'cross') return f; } return null; }, [opt]);
    await T(q(seen)); await p.waitForTimeout(150);
    R['dbg' + round] = await p.evaluate(() => ({ user: CM.result && CM.result.det && CM.result.det.user, key: AlgMatch.optionKey(optionsFor(CM.c)[0]), moves: CM.moves.join(' '), pre: (CM.preAuf || []).join(' ') }));
    R['round' + round] = await p.evaluate(([ph]) => ({ readyAfterSetup: ph, used: CM.result && CM.result.det && (optionsFor(CM.c).indexOf(CM.result.det.alg) + 1), exact: CM.result && CM.result.det && CM.result.det.exact, next: CM.phase }), [phase]);
  }
  await p.screenshot({ path: OUT + 'tl-case.png' });
  console.log(JSON.stringify(R, null, 1), errs); await b.close();
})();
