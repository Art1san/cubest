// WeiLong: finds the right address variant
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
// Fake WeiLong whose real address is CF:30:16:02:38:38: it only answers requests encrypted with that address.
const { chromium } = require('playwright'); const fs = require('fs');
const cap = JSON.parse(fs.readFileSync(require('path').join(__dirname, 'fixtures', 'my.json')));
(async () => { const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(cap => {
    let handler = null, connected = true; const dl = [];
    window.__setup = () => {
      const T = SmartCube._test, real = T.myCodec('CF:30:16:02:38:38'), old = T.myCodec('CF:30:16:00:A3:88');
      // re-encrypt the captured notifications with the real address
      window.__pkts = cap.notifies.map(h => real.encode(old.decode(h.match(/../g).map(x => parseInt(x, 16)))));
      window.__real = real;
    };
    let fed = false;
    const chr = { properties: { write: true, writeWithoutResponse: true, notify: true },
      addEventListener: (_, f) => { handler = f; }, startNotifications: async () => {}, stopNotifications: async () => {},
      writeValueWithoutResponse: async data => { if (!window.__real) __setup(); const d = window.__real.decode(Array.from(data)); window.__writes = (window.__writes || 0) + 1;
        if (d[0] === 161 && !fed) { fed = true; setTimeout(() => { for (const pk of window.__pkts) handler({ target: { value: new DataView(new Uint8Array(pk).buffer) } }); }, 20); } },
    };
    const dev = { name: 'WCU_MY32_3838', addEventListener: (t, f) => { if (t === 'gattserverdisconnected') dl.push(f); }, gatt: { get connected() { return connected; }, disconnect() { connected = false; dl.forEach(f => f()); }, connect: async () => ({ getPrimaryService: async () => ({ getCharacteristic: async () => chr }) }) } };
    Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => dev } });
  }, cap);
  await p.goto(PAGE + '#smart'); await p.waitForTimeout(300);
  await p.click('#cubepill'); await p.waitForTimeout(3500);
  const r = await p.evaluate(() => ({ conn: SM.conn, mac: SM.mac, saved: localStorage.getItem('cfop-mac-WCU_MY32_3838'), sync: !!SM.sync, needMac: SM.needMac, log: SmartCube.getLog().filter(l => /address|answer/.test(l)) }));
  check((r.saved || '').toUpperCase() === 'CF:30:16:02:38:38', 'finds and saves the 02 address');
  console.log(JSON.stringify(r, null, 1), errs); await b.close(); })();
