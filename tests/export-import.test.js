// Session CSV export, backup and import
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
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const solves = [{ t: 21570, pen: 0, d: 1000, scr: "R U2, F", a: { cross: 3000, f2l: 9000, oll: 3000, pll: 4000, ollCase: 'OLL 27', pllCase: 'T' }, mv: 'R U R', cube: 'GANi4_57A0' }, { t: 20390, pen: 2000, d: 2000, scr: 'L', manual: true }, { t: 30000, pen: 'DNF', d: 3000, scr: 'B' }];
  await p.addInitScript(s => { if (!sessionStorage.getItem('x')) { localStorage.setItem('cfop-lab-sessions', JSON.stringify({ cur: 's1', list: [{ id: 's1', name: 'Main', solves: s }, { id: 's2', name: 'OH', solves: [] }] })); sessionStorage.setItem('x', 1); } }, solves);
  await p.goto(PAGE + '#timer'); await p.waitForTimeout(400);
  const R = {};
  await p.click('#setbtn'); let [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-exp=csv]')]);
  R.csvName = dl.suggestedFilename(); R.csv = fs.readFileSync(await dl.path(), 'utf8').split('\r\n');
  await p.click('#setbtn'); [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-exp=all]')]);
  R.jsonName = dl.suggestedFilename(); const backup = await dl.path();
  // wipe, then import the backup twice
  await p.evaluate(() => { localStorage.setItem('cfop-lab-sessions', JSON.stringify({ cur: 's9', list: [{ id: 's9', name: 'Other', solves: [] }] })); }); await p.reload(); await p.waitForTimeout(400);
  await p.click('#setbtn'); await p.setInputFiles('#imp-file', backup); await p.waitForTimeout(300);
  R.after1 = await p.evaluate(() => ({ list: SESS.list.map(s => s.name + ':' + s.solves.length), toast: (document.querySelector('.toast') || {}).textContent }));
  await p.click('#setbtn'); await p.setInputFiles('#imp-file', backup); await p.waitForTimeout(300);
  R.after2 = await p.evaluate(() => ({ list: SESS.list.map(s => s.name + ':' + s.solves.length), toast: (document.querySelector('.toast') || {}).textContent }));
  check(R.after1.list.join() === R.after2.list.join(), 'importing twice adds nothing'); check(R.csv.length === 4, 'CSV has a header and 3 solves');
  console.log(JSON.stringify(R, null, 1), errs); await b.close(); })();
