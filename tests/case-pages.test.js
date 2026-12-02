// OLL/PLL case pages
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
    window.__hello = f => fire([0x02, ...be(ts), ...fb(f || 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB'), 0, 100, ...Array(55).fill(0)]);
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
  R.notConnected = (await p.textContent('#alg-live')).trim().slice(0, 40);
  await p.click('#alg-live a'); await p.waitForTimeout(200);
  await p.click('[data-sm=connect]'); await p.waitForTimeout(150);
  // cube reports a Gb-perm state with white on top (cube frame), held any way
  const f = await p.evaluate(() => Detect.toFacelets(Cube.apply(Cube.apply(Cube.solved(), Cube.invert(PLL.find(c => c.id === "Gb").alg)), "U x2")));
  await p.evaluate(f => __hello(f), f); await p.waitForTimeout(80);
  await p.click('.modal [data-sync=keep]'); await p.waitForTimeout(80);
  await p.evaluate(() => { location.hash = '#pll'; }); await p.waitForTimeout(900);
  console.log('dbg', await p.evaluate(() => ({ v: $('#main').dataset.v, conn: SM.conn, last: SM.last && [SM.last.stage, SM.last.case && SM.last.case.id], panel: document.getElementById('alg-live') && document.getElementById('alg-live').textContent.trim().slice(0,80), sync: !!SM.sync })));
  R.pll = await p.evaluate(() => ({ panel: document.querySelector('.al-big').textContent, hit: [...document.querySelectorAll('.card.hit')].map(c => c.dataset.case), inView: (() => { const r = document.querySelector('.card.hit').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })(), canvas: !!document.querySelector('#alg-live canvas') }));
  await p.screenshot({ path: OUT + 'al-pll.png' });
  // filter hides the card
  await p.click('[data-g="G perm"]'); await p.waitForTimeout(100);
  await p.click('[data-g="Edges only"]'); await p.waitForTimeout(100);
  R.filtered = (await p.textContent('#alg-live .sub')).includes('hidden by your filters');
  await p.click('[data-showall]'); await p.waitForTimeout(150);
  R.afterShowAll = await p.evaluate(() => [...document.querySelectorAll('.card.hit')].map(c => c.dataset.case));
  // on the OLL tab with a PLL case
  await p.evaluate(() => { location.hash = '#oll'; }); await p.waitForTimeout(300);
  R.ollTabWithPll = (await p.textContent('#alg-live .sub')).trim();
  // turn the cube so it becomes an OLL case: do a Sune inverse via moves (yellow on top in cube frame is D)
  await p.evaluate(() => { SM.st = Cube.apply(Cube.solved(), Cube.invert(OLL.find(c => c.n === 45).alg)); onState(); }); await p.waitForTimeout(700);
  R.oll = await p.evaluate(() => ({ panel: document.querySelector('.al-big').textContent, hit: [...document.querySelectorAll('.card.hit')].map(c => c.dataset.case) }));
  await p.setViewportSize({ width: 400, height: 860 }); await p.evaluate(() => { location.hash = '#pll'; }); await p.waitForTimeout(300);
  R.mobileOverflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  await p.screenshot({ path: OUT + 'al-mobile.png' });
  console.log(JSON.stringify(R, null, 1), errs); await b.close();
})();
