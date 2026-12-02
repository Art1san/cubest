// Top bar cube button and settings menu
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
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 700 } });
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
  R.before = (await p.textContent('#cubepill')).trim();
  await p.screenshot({ path: OUT + 'hd-off.png', clip: { x: 600, y: 0, width: 600, height: 60 } });
  await p.click('#cubepill'); await p.waitForTimeout(150);
  await p.evaluate(() => __hello()); await p.waitForTimeout(80);
  R.syncShown = await p.evaluate(() => !!SM.sync);
  await p.click('.modal [data-sync=keep]'); await p.waitForTimeout(80);
  await p.evaluate(() => __turn('R')); await p.waitForTimeout(100);
  R.after = { view: await p.evaluate(() => $('#main').dataset.v), pill: (await p.textContent('#cubepill')).trim() };
  await p.click('#cubepill'); await p.waitForTimeout(100);
  R.menu = await p.evaluate(() => ({ open: !document.getElementById('cubepop').hidden, buttons: [...document.querySelectorAll('#cubepop button')].map(b => b.textContent) }));
  await p.screenshot({ path: OUT + 'hd-menu.png', clip: { x: 700, y: 0, width: 500, height: 330 } });
  await p.click('#cubepop [data-sm=solved]'); await p.waitForTimeout(100);
  R.markSolved = await p.evaluate(() => ({ solved: Detect.isSolved(SM.st), menuClosed: document.getElementById('cubepop').hidden }));
  await p.click('#cubepill'); await p.click('#cubepop [data-anim=fast]'); R.anim = await p.evaluate(() => ANIM.mode);
  await p.click('main'); R.outsideCloses = await p.evaluate(() => document.getElementById('cubepop').hidden);
  await p.click('#setbtn'); await p.click('[data-theme-set=dark]'); R.theme = await p.evaluate(() => document.documentElement.getAttribute('data-theme'));
  await p.click('#cbtoggle'); R.cb = await p.evaluate(() => ({ on: CB, label: document.getElementById('cbtoggle').textContent }));
  await p.screenshot({ path: OUT + 'hd-set.png', clip: { x: 700, y: 0, width: 500, height: 260 } });
  await p.keyboard.press('Escape'); R.escCloses = await p.evaluate(() => document.getElementById('setpop').hidden);
  await p.click('#cubepill'); await p.click('#cubepop [data-sm=disconnect]'); await p.waitForTimeout(100);
  R.disconnected = (await p.textContent('#cubepill')).trim();
  await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(100);
  R.mobileOverflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  await p.screenshot({ path: OUT + 'hd-mobile.png', clip: { x: 0, y: 0, width: 390, height: 140 } });
  console.log(JSON.stringify(R, null, 1), errs); await b.close();
})();
