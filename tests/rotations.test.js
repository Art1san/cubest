// Counting cube rotations from the gyro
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
  const q = a => a.split(' ').filter(Boolean).flatMap(t => t.endsWith('2') ? [t[0], t[0]] : [t]);
  const T = async (ms, gap) => { for (const m of ms) { await p.evaluate(m => __turn(m), m); await p.waitForTimeout(gap); } };
  const G = async (yaw, pitch) => p.evaluate(([a, b]) => __gyro(Q.mul(Q.axis([0, 1, 0], a), Q.axis([1, 0, 0], b))), [yaw, pitch]);
  for (let i = 0; i < 5; i++) { await G(0, 0); await p.waitForTimeout(20); }
  R.gyroLive = await p.evaluate(() => G.live);
  const scr = await p.evaluate(() => TM.scramble); await T(q(scr), 25); await p.waitForTimeout(150);
  const undo = q(await p.evaluate(s => Cube.invert(s), scr));
  await T(undo.slice(0, 3), 60);
  // y rotation mid-solve, with wobble, then a 40° tilt (shouldn't count), then a y2
  for (let a = 0; a <= 90; a += 15) { await G(a, 5); await p.waitForTimeout(25); }
  for (let i = 0; i < 10; i++) { await G(90 + (i % 2 ? 8 : -8), 3); await p.waitForTimeout(30); }
  await T(undo.slice(3, 6), 60);
  for (let i = 0; i < 8; i++) { await G(90, 40); await p.waitForTimeout(30); }
  for (let i = 0; i < 4; i++) { await G(90, 0); await p.waitForTimeout(30); }
  for (let a = 90; a <= 270; a += 20) { await G(a, 0); await p.waitForTimeout(25); }
  for (let i = 0; i < 10; i++) { await G(270, 0); await p.waitForTimeout(30); }
  await T(undo.slice(6), 60); await p.waitForTimeout(300);
  R.solve = await p.evaluate(() => ({ rot: TM.last.rot, rs: TM.last.rs, sub: document.querySelector('.tm-sub').textContent, bar: [...document.querySelectorAll('.rb-n')].map(e => e.textContent), side: document.querySelector('.side-note').textContent }));
  await p.click('.tm-result [data-open]'); await p.waitForTimeout(300);
  R.sv = await p.evaluate(() => ({ stat: [...document.querySelectorAll('.sv-stats div')].map(d => d.innerText.replace('\n', ':')), tags: [...document.querySelectorAll('.tag.rot')].map(t => t.textContent), row: [...document.querySelectorAll('.sv-table tr')].map(r => r.innerText.replace(/\s+/g, ' ')).find(t => t.startsWith('Rotations')) }));
  await p.screenshot({ path: OUT + 'rot-sv.png' });
  console.log(JSON.stringify(R, null, 1), errs); await b.close();
})();
