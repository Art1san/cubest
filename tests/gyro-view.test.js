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
