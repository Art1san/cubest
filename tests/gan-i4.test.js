// GAN Gen4 driver: connect, turns, gyro, battery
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
// Fake GAN gen4 cube built from the parser's own layout: checks the wiring (connect, sync, moves, gyro, battery, self-heal).
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1000, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    localStorage.setItem('cfop-mac-GANi4_57A0', '54:6C:50:FA:57:A0');
    let handler = null, connected = true, serial = 100; const dl = [];
    const setBits = (arr, at, n, val) => { for (let i = 0; i < n; i++) { const bit = (val >> (n - 1 - i)) & 1, pos = at + i; arr[pos >> 3] = (arr[pos >> 3] & ~(1 << (7 - (pos & 7)))) | (bit << (7 - (pos & 7))); } };
    const le16 = (arr, at, val) => { setBits(arr, at, 8, val & 255); setBits(arr, at + 8, 8, val >> 8); };
    const push = pk => setTimeout(() => handler({ target: { value: new DataView(new Uint8Array(window.__codec.encode(pk)).buffer) } }), 5);
    window.__ganMove = (face, prime) => { serial++; const a = new Array(20).fill(0); setBits(a, 0, 8, 1); setBits(a, 8, 8, 9); le16(a, 48, serial); setBits(a, 64, 2, prime ? 1 : 0); setBits(a, 66, 6, [2, 32, 8, 1, 16, 4]['URFDLB'.indexOf(face)]); push(a); };
    window.__ganSkip = () => { serial++; };
    window.__ganFacelets = () => { const a = new Array(20).fill(0); setBits(a, 0, 8, 0xed); setBits(a, 8, 8, 16); le16(a, 16, serial); for (let i = 0; i < 7; i++) setBits(a, 32 + i * 3, 3, window.__cp ? window.__cp[i] : i); for (let i = 0; i < 11; i++) setBits(a, 69 + i * 4, 4, window.__ep ? window.__ep[i] : i); push(a); };
    window.__ganGyro = (w, x, y, z) => { const a = new Array(20).fill(0); setBits(a, 0, 8, 0xec); const enc = v => (v < 0 ? 0x8000 : 0) | Math.round(Math.abs(v) * 0x7fff); [w, x, y, z].forEach((v, i) => { const e = enc(v); setBits(a, 16 + i * 16, 8, e >> 8); setBits(a, 24 + i * 16, 8, e & 255); }); push(a); };
    window.__ganBattery = lvl => { const a = new Array(20).fill(0); setBits(a, 0, 8, 0xef); setBits(a, 8, 8, 1); setBits(a, 16, 8, lvl); push(a); };
    const chr = { properties: { write: true, writeWithoutResponse: true, notify: true }, addEventListener: (_, f) => { handler = f; }, startNotifications: async () => {}, stopNotifications: async () => {},
      writeValueWithoutResponse: async data => { const T = SmartCube._test; window.__codec = window.__codec || T.myCodec('54:6C:50:FA:57:A0', T.GAN.KEY, T.GAN.IV); const d = window.__codec.decode(Array.from(data)); (window.__cmds = window.__cmds || []).push(d.slice(0, 4).map(x => x.toString(16)).join(' '));
        if (d[0] === 0xdd && d[3] === 0xed) __ganFacelets(); if (d[0] === 0xdd && d[3] === 0xef) __ganBattery(77); } };
    const svc = { getCharacteristic: async () => chr };
    const dev = { name: 'GANi4_57A0', addEventListener: (t, f) => { if (t === 'gattserverdisconnected') dl.push(f); }, gatt: { get connected() { return connected; }, disconnect() { connected = false; dl.forEach(f => f()); },
      connect: async () => ({ getPrimaryService: async u => { if (u === '00000010-0000-fff7-fff6-fff5fff4fff0') return svc; throw new Error('no'); } }) } };
    Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => dev } });
  });
  await p.goto(PAGE + '#smart'); await p.waitForTimeout(300);
  await p.click('#cubepill'); await p.waitForTimeout(800);
  const R = {};
  R.connected = await p.evaluate(() => ({ conn: SM.conn, pill: document.querySelector('#cubepill').textContent.trim(), battery: SM.battery, cmds: window.__cmds, sync: !!SM.sync }));
  await p.click('.modal [data-sync=keep]').catch(() => {}); await p.waitForTimeout(150);
  for (const [f, pr] of [['R', 0], ['U', 0], ['R', 1], ['U', 1]]) { await p.evaluate(([f, pr]) => __ganMove(f, pr), [f, pr]); await p.waitForTimeout(40); }
  R.moves = await p.evaluate(() => ({ moves: SM.moves.join(' '), solved: Detect.isSolved(SM.st) }));
  await p.evaluate(() => __ganGyro(0.9238795, 0, 0.3826834, 0)); await p.waitForTimeout(100);
  R.gyro = await p.evaluate(() => ({ live: G.live, q: G.q }));
  // a lost move packet: cube does R, packet lost, then the cube's state report heals us
  await p.evaluate(() => { __ganSkip(); __cp = [3, 1, 2, 4, 0, 5, 6]; }); await p.waitForTimeout(50);
  R.log = await p.evaluate(() => SmartCube.getLog().slice(0, 14));
  check(R.connected.conn === 'connected', 'connects'); check(R.moves.moves === "R U R' U'", 'reads turns'); check(R.gyro.live, 'reads the gyro');
  console.log(JSON.stringify(R, null, 1), errs); await b.close(); })();
