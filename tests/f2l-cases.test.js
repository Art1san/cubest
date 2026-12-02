// F2L case pages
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
  await p.goto(PAGE + '#f2l'); await p.waitForTimeout(400);
  R.cards = await p.$$eval('#main .card[data-case^="F2L"]', e => e.length);
  R.groups = await p.$$eval('#main h2.gh', e => e.map(x => x.textContent.trim()).slice(0, 8));
  await p.screenshot({ path: OUT + 'f2l-tab.png' });
  await p.evaluate(() => { location.hash = '#smart'; }); await p.waitForTimeout(200);
  await p.click('[data-sm=connect]'); await p.waitForTimeout(150);
  await p.evaluate(() => __hello()); await p.waitForTimeout(80);
  await p.click('.modal [data-sync=keep]'); await p.waitForTimeout(80);
  await p.evaluate(() => { location.hash = '#f2l'; }); await p.waitForTimeout(300);
  const q = a => a.split(' ').filter(Boolean).flatMap(t => t.endsWith('2') ? [t[0], t[0]] : [t]);
  const yTop = ms => ms.map(m => ({ U: 'D', D: 'U', R: 'L', L: 'R', F: 'F', B: 'B' })[m[0]] + m.slice(1));
  const T = async ms => { for (const m of ms) await p.evaluate(m => __turn(m), m); await p.waitForTimeout(40); };
  // open a Connected Pairs case
  await p.click('.card[data-case="F2L 1"] .title-btn'); await p.waitForTimeout(200);
  R.options = await p.$$eval('.cm-alg code', e => e.map(x => x.textContent));
  const setup = await p.evaluate(() => CM.setup);
  await T(yTop(q(setup)));
  R.setup = await p.evaluate(() => ({ phase: CM.phase, done: CM.tr.done, total: CM.tr.total, off: CM.tr.pending.filter(g => g.fix).length }));
  await p.screenshot({ path: OUT + 'f2l-case.png' });
  // solve with option 2 holding yellow on top; find the U adjustment that lines it up
  const run = async idx => {
    const seen = await p.evaluate(([a]) => { for (const u of ['', 'U', 'U2', "U'"]) { const f = faceOnly('z2 ' + u + ' ' + a); if (F2L.done(Cube.apply(Cube.clone(SM.st), f))) return f; } return null; }, [R.options[idx]]);
    await T(q(seen)); await p.waitForTimeout(400);
    return p.evaluate(() => ({ phase: CM.phase, used: CM.result && CM.result.det && (optionsFor(CM.c).indexOf(CM.result.det.alg) + 1), exact: CM.result && CM.result.det && CM.result.det.exact, msg: document.querySelector('#cm-prac .step') && document.querySelector('#cm-prac .step').textContent }));
  };
  // slow, one turn at a time, option 1 (the setup's own algorithm)
  const slow = await p.evaluate(([a]) => { for (const u of ['', 'U', 'U2', "U'"]) { const f = faceOnly('z2 ' + u + ' ' + a); if (F2L.done(Cube.apply(Cube.clone(SM.st), f), 'U')) return f; } return null; }, [R.options[0]]);
  const phases = [];
  for (const m of q(slow)) { await p.evaluate(m => __turn(m), m); await p.waitForTimeout(250); phases.push(await p.evaluate(() => CM.phase)); }
  R.slowRun = { turns: q(slow).join(' '), phases: phases.join(' > '), used: await p.evaluate(() => CM.result && CM.result.det && (optionsFor(CM.c).indexOf(CM.result.det.alg) + 1)), saw: await p.evaluate(() => CM.result && CM.result.det && CM.result.det.user) };
  const setupAgain = await p.evaluate(() => CM.setup); await T(yTop(q(setupAgain)));
  R.solve1 = await run(1);
  // second attempt: set up again, then solve with option 3 (different from the setup's algorithm)
  const setup2 = await p.evaluate(() => CM.setup); await T(yTop(q(setup2)));
  R.solve2 = await run(2);
  R.dbg = await p.evaluate(() => ({ top: CM.top, result: CM.result && { ok: CM.result.ok, det: CM.result.det && { idx: CM.result.det.index, dist: CM.result.det.dist, user: CM.result.det.user } } }));
  await p.click('[data-cm=close]'); await p.waitForTimeout(100);
  // live panel: put an F2L case on the cube (cross + 3 pairs solved)
  await p.evaluate(() => { SM.st = Cube.caseOf(F2LC.find(c => c.n === 22).alg); SM.st = Cube.apply(SM.st, 'x2'); onState(); }); await p.waitForTimeout(700);
  R.live = await p.evaluate(() => ({ panel: document.querySelector('.al-big').textContent, hit: [...document.querySelectorAll('.card.hit')].map(c => c.dataset.case) }));
  console.log(JSON.stringify(R, null, 1), errs); await b.close();
})();
