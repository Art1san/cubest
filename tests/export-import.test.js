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
  await p.evaluate(async () => {
    localStorage.setItem('cfop-lab-ai', JSON.stringify({ keys: { claude: 'SECRET_KEY' } }));
    localStorage.setItem('cfop-mac-test', 'PRIVATE_ADDRESS');
    setS('T', 2); MYALG.T = 'U R'; CUSTOM.T = ['U R'];
    TIMES.T = [1000, 1000, 1234]; recordAlgTime(findCase('T'), 'U R', 1042);
    THEME = 'dark'; TM.inspection = false;
    curSess().ai = { raw: 'Saved analysis' };
    await saveSolves(null);
  });
  await p.click('#setbtn'); let [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-exp=csv]')]);
  R.csvName = dl.suggestedFilename(); R.csv = fs.readFileSync(await dl.path(), 'utf8').split('\r\n');
  await p.click('#setbtn'); [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-exp=all]')]);
  R.jsonName = dl.suggestedFilename(); const backup = await dl.path();
  const json = fs.readFileSync(backup, 'utf8');
  check(!json.includes('SECRET_KEY') && !json.includes('PRIVATE_ADDRESS'), 'device secrets excluded');
  check(JSON.parse(json).version === 2, 'versioned full backup');
  // Use a fresh origin store. Overwriting localStorage no longer clears IndexedDB.
  const dest = await b.newPage();
  dest.on('pageerror', e => errs.push(e.message));
  await dest.addInitScript(() => localStorage.setItem('cfop-lab-cb', '0'));
  await dest.goto(PAGE + '#timer'); await dest.waitForSelector('#tm-sess');
  for (let i = 1; i <= 2; i++) {
    await dest.click('#setbtn'); await dest.setInputFiles('#imp-file', backup);
    await dest.waitForFunction(() => SOLVES.length === 3 && document.getElementById('setpop').hidden);
    await dest.evaluate(() => historyStore.pending);
    R['after' + i] = await dest.evaluate(() => SESS.list.map(s => s.name + ':' + s.solves.length));
    await dest.reload(); await dest.waitForSelector('#tm-sess');
  }
  check(R.after1.join() === 'Main:3,OH:0', 'restored sessions, names and counts');
  const profile = await dest.evaluate(() => [getS('T'), myAlg(findCase('T')), CUSTOM.T.length, TIMES.T.join(), algStats(findCase('T'), 'U R').n,
    THEME, TM.inspection, CB, curSess().ai.raw, localStorage.getItem('cfop-lab-ai')]);
  check(JSON.stringify(profile) === JSON.stringify([2, 'U R', 1, '1000,1000,1234', 1, 'dark', false, false, 'Saved analysis', null]), 'training, settings, duplicate times and local choices survive reload');
  await dest.evaluate(() => importSessions(JSON.stringify({ app: 'Cubest', version: 1, sessions: [{ id: 'extra', name: 'Old', solves: [{ t: 99, d: 1 }, { t: 99, d: 1 }] }] })));
  check(await dest.evaluate(() => SESS.list.at(-1).solves.length === 1 && SESS.list.length === 3), 'legacy backup merges once');
  await dest.evaluate(() => importSessions(JSON.stringify({ app: 'Cubest', version: 2, sessions: [{ id: 'bad', name: 'Invalid', solves: [] }] })));
  check(await dest.evaluate(() => SESS.list.length === 3 && SOLVES.length === 3), 'invalid backup changes nothing');
  check(errs.length === 0, 'no browser errors');
  check(R.after1.join() === R.after2.join(), 'importing twice adds nothing'); check(R.csv.length === 4, 'CSV has a header and 3 solves');
  console.log(JSON.stringify(R, null, 1), errs); await b.close(); })();
