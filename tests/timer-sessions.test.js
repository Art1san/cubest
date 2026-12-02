// Timer sessions, solve list, result screen, confetti, Clear session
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
    const chr = { addEventListener: (_, f) => { handler = f; }, startNotifications: async () => {}, writeValue: async () => {} };
    const dev = { name: 'XMD-TornadoV4-i-1092', addEventListener() {}, gatt: { connected: true, disconnect() {}, connect: async () => ({ getPrimaryService: async () => ({ getCharacteristic: async () => chr }) }) } };
    Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => dev } });
  });
  const R = {};
  
  await p.goto(PAGE + '#timer'); await p.waitForTimeout(500);
  R.migrated = await p.evaluate(() => ({ sessions: SESS.list.map(s => s.name + ':' + s.solves.length), listRows: document.querySelectorAll('.tl-row:not(.head)').length }));
  // sessions: new, rename, switch, delete
  await p.click('[data-sess=new]'); await p.fill('#sess-name', 'OH practice'); await p.click('[data-sessform] button[type=submit]'); await p.waitForTimeout(80);
  R.newSess = await p.evaluate(() => ({ cur: curSess().name, solves: SOLVES.length, options: [...document.querySelectorAll('#tm-sess option')].map(o => o.textContent) }));
  await p.click('[data-sess=rename]'); await p.fill('#sess-name', 'Warm-up'); await p.click('[data-sessform] button[type=submit]'); await p.waitForTimeout(80);
  R.renamed = await p.evaluate(() => curSess().name);
  await p.selectOption('#tm-sess', 's1'); await p.waitForTimeout(80);
  R.switched = await p.evaluate(() => ({ cur: curSess().name, solves: SOLVES.length }));
  // clear session: two taps
  await p.click('[data-tm=clear]'); await p.waitForTimeout(60); R.clearArmed = (await p.textContent('[data-tm=clear]')).trim();
  await p.click('[data-tm=clear]'); await p.waitForTimeout(80); R.cleared = await p.evaluate(() => SOLVES.length);
  // delete the other session
  await p.selectOption('#tm-sess', await p.evaluate(() => SESS.list[1].id)); await p.waitForTimeout(60);
  await p.click('[data-sess=rename]'); await p.waitForTimeout(60); await p.click('[data-sess=delete]'); await p.waitForTimeout(60); await p.click('[data-sess=delete]'); await p.waitForTimeout(80);
  R.afterDelete = await p.evaluate(() => SESS.list.map(s => s.name));
  // a solve
  await p.click('#cubepill'); await p.waitForTimeout(150); await p.evaluate(() => __hello()); await p.waitForTimeout(80);
  await p.click('.modal [data-sync=keep]'); await p.waitForTimeout(150);
  const q = a => a.split(' ').filter(Boolean).flatMap(t => t.endsWith('2') ? [t[0], t[0]] : [t]);
  const T = async (ms, gap) => { for (const m of ms) { await p.evaluate(m => __turn(m), m); await p.waitForTimeout(gap); } };
  const scr = await p.evaluate(() => TM.scramble); await T(q(scr), 25); await p.waitForTimeout(150);
  const undo = await p.evaluate(s => Cube.invert(s), scr); await T(q(undo), 70); await p.waitForTimeout(250);
  R.result = await p.evaluate(() => { const c = document.querySelector('canvas.confetti'), clk = document.getElementById('tm-clock').getBoundingClientRect();
    return { shown: !!document.querySelector('.tm-result'), greyCube: !!document.querySelector('.tm-result-bg canvas'), bar: document.querySelectorAll('.rb-g').length, analysisBtn: !!document.querySelector('.tm-result [data-open]'), label: document.querySelector('.tm-sh .eyebrow').textContent, confetti: !!c, clockInView: clk.top >= 0 && clk.bottom <= innerHeight, sideRows: document.querySelectorAll('.tl-row:not(.head)').length }; });
  await p.screenshot({ path: OUT + 'rs-result.png' });
  await T([q(await p.evaluate(() => TM.scramble))[0]], 50); await p.waitForTimeout(100);
  R.afterFirstScrambleMove = await p.evaluate(() => ({ result: !!document.querySelector('.tm-result'), label: document.querySelector('.tm-sh .eyebrow').textContent }));
  // trainer buttons still work
  await p.evaluate(() => { location.hash = '#train'; }); await p.waitForTimeout(200); await p.click('[data-trm=oll]'); R.trainer = await p.evaluate(() => tr.mode);
  // phone
  await p.evaluate(() => { location.hash = '#timer'; }); await p.setViewportSize({ width: 390, height: 840 }); await p.waitForTimeout(300);
  R.phone = await p.evaluate(() => ({ overflow: document.documentElement.scrollWidth > innerWidth, bodyHidden: getComputedStyle(document.querySelector('.tm-sidebody')).display === 'none' }));
  await p.click('[data-side=toggle]'); await p.waitForTimeout(80); R.phoneOpen = await p.evaluate(() => getComputedStyle(document.querySelector('.tm-sidebody')).display !== 'none');
  console.log(JSON.stringify(R, null, 1), errs); await b.close();
})();
