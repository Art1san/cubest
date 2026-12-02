// Guide: move names follow the gyro hold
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
    window.__turn = m => { ts += 50; hist.unshift([code(m), ts]);
      const c = Array(89).fill(0); c[0] = 0x03; be(ts).forEach((x, i) => c[1 + i] = x); c[32] = hist[0][0]; c[33] = 100;
      for (let k = 1; k < 10 && k < hist.length; k++) { const off = 91 - 5 * k - 2; be(hist[k][1]).forEach((x, i) => c[off + i] = x); c[off + 4] = hist[k][0]; }
      fire(c); };
    window.__gyro = q => { const T = SmartCube._test, c = Array(14).fill(0); c[0] = 0xCC; c[1] = 0x10; const i16 = v => { v = Math.round(v * 1000) & 0xffff; return [v >> 8, v & 255]; };
      [q.x, q.y, q.z, q.w].forEach((v, k) => { const b = i16(v); c[6 + 2 * k] = b[0]; c[7 + 2 * k] = b[1]; });
      const crc = T.crc16modbus(c); c.push(crc & 0xff, crc >> 8);
      const enc = [...new aesjs.ModeOfOperation.ecb(Uint8Array.from(T.QY.KEY)).encrypt(Uint8Array.from(c))];
      handler({ target: { value: new DataView(new Uint8Array(enc).buffer) } }); };
    const chr = { addEventListener: (_, f) => { handler = f; }, startNotifications: async () => {}, writeValue: async () => {} };
    const dev = { name: 'XMD-TornadoV4-i-1092', addEventListener() {}, gatt: { connected: true, disconnect() {}, connect: async () => ({ getPrimaryService: async () => ({ getCharacteristic: async () => chr }) }) } };
    Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => dev } });
  });

  const R = {};
  await p.goto(PAGE + '#timer'); await p.waitForTimeout(500);
  await p.click('#cubepill'); await p.waitForTimeout(150); await p.evaluate(() => __hello()); await p.waitForTimeout(80);
  await p.click('.modal [data-sync=keep]'); await p.waitForTimeout(150);
  await p.evaluate(() => { TM.inspection = true; }); await p.check('#tm-guide'); await p.waitForTimeout(100);
  const q = a => a.split(' ').filter(Boolean).flatMap(t => t.endsWith('2') ? [t[0], t[0]] : [t]);
  const T = async (ms, gap = 15) => { for (const m of ms) { await p.evaluate(m => __turn(m), m); await p.waitForTimeout(gap); } };
  const PH = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'F', B: 'B' }, toCube = t => PH[t[0]] + t.slice(1);
  const GY = h => p.evaluate(h => { const z2 = Q.axis([0, 0, 1], 180); __gyro(Q.mul(Q.axis([0, 1, 0], -90 * h), z2)); }, h);
  await p.evaluate(() => __gyro(Q.id())); await p.waitForTimeout(50);   // calibration: white top, green front
  const scr = await p.evaluate(() => TM.scramble); await T(q(scr)); await p.waitForTimeout(100);
  let hold = 0; await GY(0); await p.waitForTimeout(400);
  const panel = () => p.evaluate(() => ({ phase: TM.phase, stage: GD.plan && GD.plan.stage, busy: GD.busy, moves: GD.plan && GD.plan.moves && GD.plan.moves.join(' '), html: (document.querySelector('.guide') || {}).innerText }));
  R.start = await panel();
  await p.screenshot({ path: OUT + 'guide-insp.png' });
  const log = [];
  for (let step = 0; step < 14; step++) {
    await GY(hold); let pl = await panel(); for (let w = 0; pl.busy && w < 40; w++) { await p.waitForTimeout(50); pl = await panel(); }
    const ph = await p.evaluate(() => GD.plan && GD.plan.hold);
    if (pl.stage === 'f2l' && ph != null && ph !== hold) { log.push('  before rotating: ' + (pl.html || '').replace(/\n+/g, ' ').slice(0, 120)); hold = ph; await GY(hold); await p.waitForTimeout(350); pl = await panel(); log.push('  after rotating (gyro): ' + (pl.html || '').replace(/\n+/g, ' ').slice(0, 120)); }
    log.push(`${pl.stage}: ${pl.moves} | ${(pl.html || '').replace(/\n+/g, ' ')}`);
    if (!pl.moves || pl.stage === 'done' || ['inspect', 'ready', 'running'].indexOf(pl.phase) < 0) break;
    const mv = q(pl.moves.split(' ').map(toCube).join(' '));

    await T(mv); await p.waitForTimeout(200);
    if (step === 1) await p.screenshot({ path: OUT + 'guide-f2l.png' });
  }
  await p.waitForTimeout(400);
  R.log = log;
  R.end = await p.evaluate(() => ({ phase: TM.phase, solved: Detect.isSolved(SM.st), last: TM.last && { guided: TM.last.guided, t: TM.last.t }, sub: (document.querySelector('.tm-sub') || {}).textContent, tag: !!document.querySelector('.gtag') }));
  check(R.end.solved, 'guided solve with rotations ends solved');
  console.log(JSON.stringify(R, null, 1), errs); await b.close();
})();
