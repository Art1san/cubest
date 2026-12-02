// Replays real recordings from a Tornado V4 and a WeiLong AI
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
const { chromium } = require('playwright'); const fs = require('fs');
async function run(kind) {
  const cap = JSON.parse(fs.readFileSync(require('path').join(__dirname, 'fixtures', kind === 'qiyi' ? 'qy.json' : 'my.json')));
  const name = kind === 'qiyi' ? 'XMD-TornadoV4-i-034C' : 'WCU_MY32_A388';
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 900, height: 1000 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(([name, kind]) => {
    if (kind === 'qiyi') try { localStorage.setItem('cfop-mac-' + name, 'CC:A6:00:00:03:4C'); } catch (e) {}
    let handler = null;
    window.__push = h => { const a = h.match(/../g).map(x => parseInt(x, 16)); handler({ target: { value: new DataView(new Uint8Array(a).buffer) } }); };
    const chr = { addEventListener: (_, f) => { handler = f; }, startNotifications: async () => {}, writeValue: async () => {} };
    const dev = { name, addEventListener() {}, gatt: { connected: true, disconnect() {}, connect: async () => ({ getPrimaryService: async () => ({ getCharacteristic: async () => chr }) }) } };
    Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => dev } });
  }, [name, kind]);
  await p.goto(PAGE + '#smart');
  await p.click('#cubepill'); await p.waitForTimeout(100);
  // feed packets until the sync dialog opens
  let i = 0;
  for (; i < cap.notifies.length; i++) { await p.evaluate(h => __push(h), cap.notifies[i]); if (await p.evaluate(() => !!SM.sync)) break; }
  // a few gyro packets so the dialog cube shows rotation
  for (let k = 0; k < 15 && i + 1 < cap.notifies.length; k++) await p.evaluate(h => __push(h), cap.notifies[++i]);
  await p.waitForTimeout(150);
  const dialogMode = await p.evaluate(() => SM.sync && SM.sync.mode);
  await p.screenshot({ path: `${OUT}sync-${kind}.png` });
  await p.click('.modal [data-sync=keep]');
  for (i++; i < cap.notifies.length; i++) { await p.evaluate(h => __push(h), cap.notifies[i]); }
  await p.waitForTimeout(200);
  const r = await p.evaluate(final => ({ synced: SM.synced, dialogClosed: !SM.sync, gyroLive: G.live, rotated: Math.abs(G.shown.w) < 0.999,
    stateMatchesCube: Detect.toFacelets(SM.st) === final, moves: SM.moves.length, resyncs: SM.resyncs, lost: SM.lostMsgs, C: !!SM.C }), cap.final);
  await p.screenshot({ path: `${OUT}live-${kind}.png` });
  check(r.stateMatchesCube, kind + ': tracked state matches the cube');
  console.log(kind, { dialogMode, ...r, errs });
  await b.close();
}
(async () => { await run('qiyi'); await run('moyu'); })();
