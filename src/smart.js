// ---------- Smart cube tab ----------
const SM = {
  conn: 'idle', name: '', battery: null, err: '', needMac: false, macFor: '',
  st: Cube.solved(), last: null, moves: [],
  practice: false, set: 'pll', scope: 'all', hideName: true,
  target: null, setup: '', phase: 'idle', t0: 0, result: null, moveTimes: [],
  sync: null, synced: false, run: { m: '', n: 0, t0: 0 }, syncTimer: 0, moveCount: 0, runStart: 0,
};
const PHYS = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'F', B: 'B' }; // WCA white-top cube -> app colours (yellow-top)
let TIMES = {};
try { TIMES = JSON.parse(localStorage.getItem('cfop-lab-times') || '{}'); } catch (e) { TIMES = {}; }
const saveTimes = () => { historyStore.preference('cfop-lab-times', JSON.stringify(TIMES)); };
const fmtT = ms => (ms / 1000).toFixed(2) + 's';
const inFrame = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const SETUP = {};
[...OLL, ...PLL].forEach(c => {
  const opts = [c.alg, c.alt].filter(Boolean).map(a => Cube.invert(faceOnly(a)));
  SETUP[c.id] = opts.sort((a, b) => a.split(' ').length - b.split(' ').length)[0];
});

function relabel(st) { const c = Cube.clone(st); c.forEach(s => s.c = PHYS[s.c]); return c; }
function orientedFor(st) {
  for (const r of ['', 'x', 'x2', "x'", 'z', "z'"]) { const c = r ? Cube.apply(Cube.clone(st), r) : Cube.clone(st); if (Cube.f2lSolved(c)) return c; }
  return null;
}
function frontName(c) { const f = Cube.at(c, [0, 0, 1], [0, 0, 1]).c; return { U: 'yellow', D: 'white', F: 'green', B: 'blue', R: 'orange', L: 'red' }[PHYS[f]]; }

function liveHTML() {
  if (!SM.synced) return '<p class="note" role="status">Checking the cube position…</p>';
  const d = SM.last || Detect.detect(SM.st);
  let label = '', sub = '', dia = '';
  if (d.stage === 'solved') { label = 'Solved'; sub = 'Scramble to start, or use practice mode.'; }
  else if (d.stage === 'auf') {
    const fix = ['U', "U'", 'U2', 'D', "D'", 'D2', 'R', "R'", 'R2', 'L', "L'", 'L2', 'F', "F'", 'F2', 'B', "B'", 'B2'].find(m => Detect.isSolved(Cube.apply(Cube.clone(SM.st), m)));
    label = 'One turn away'; sub = fix ? `Turn <code>${moveText(fix, frameColours())}</code> to solve it.` : 'One turn from solved.';
  }
  else if (d.stage === 'f2l') { label = 'F2L'; sub = 'The case appears here as soon as your first two layers are done.'; }
  else if (SM.practice && SM.hideName && ['setup', 'ready', 'running'].includes(SM.phase)) { label = 'Hidden'; sub = 'The case name is hidden while you practise. It shows when you finish.'; }
  else {
    const c = d.case, o = orientedFor(SM.st);
    label = c ? (d.stage === 'pll' ? c.id + ' perm' : 'OLL ' + c.n + (c.nick ? ' · ' + c.nick : '')) : 'Unknown case';
    sub = c ? `<code>${fmtAlg(myAlg(c))}</code><button class="in-link" data-case-open="${esc(c.id)}">Case details ${uiIcon('next')}</button>` : '';
    if (o) {
      if (d.stage === 'oll') { const top = Cube.at(o, [0, 1, 0], [0, 1, 0]).c, m = Cube.clone(o); m.forEach(s => s.c = s.c === top ? 'U' : 'D'); dia = topSVG(Cube.topLayer(m), 'oll'); }
      else dia = topSVG(Cube.topLayer(relabel(o)), 'pll-live');
      dia += `<p class="cap">${frontName(o)[0].toUpperCase() + frontName(o).slice(1)} centre at the bottom</p>`;
    }
  }
  return `<div class="live">
    <div class="livecube">${cubeSlot('sm')}<p class="cap">Last moves: <code>${moveText(SM.moves.slice(-12).join(' ') || '—', frameColours())}</code></p>${SM.resyncs ? `<p class="cap hint">Auto-corrected ${SM.resyncs} time${SM.resyncs === 1 ? '' : 's'} from the cube's own state (lost Bluetooth messages)</p>` : ''}
      <div class="row cubectl">${G.live ? `<button class="ghost small" data-sm="view">Reset view</button>` : ''}${animControl()}</div></div>
    <div class="livecase"><span class="eyebrow">Detected</span><b class="big">${esc(label)}</b><div class="sub">${sub}</div><div class="livedia">${dia}</div></div>
  </div>`;
}

function stats(id) {
  const a = TIMES[id] || []; if (!a.length) return null;
  const last5 = a.slice(-5);
  return { n: a.length, best: Math.min(...a), avg: last5.reduce((x, y) => x + y, 0) / last5.length };
}
function slowest() {
  return [...OLL, ...PLL].map(c => ({ c, s: stats(c.id) })).filter(x => x.s && x.s.n >= 2).sort((a, b) => b.s.avg - a.s.avg).slice(0, 6);
}
function pickTarget() {
  let pool = SM.set === 'pll' ? PLL : SM.set === 'oll' ? OLL : [...OLL, ...PLL];
  if (SM.scope === 'todo') { const p = pool.filter(c => getS(c.id) !== 2); if (p.length) pool = p; }
  let c; do { c = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && c === SM.target);
  const auf = ['', 'U', 'U2', "U'"][Math.floor(Math.random() * 4)];
  SM.target = c; SM.setup = (SETUP[c.id] + (auf ? ' ' + auf : '')).trim(); SM.phase = Detect.isSolved(SM.st) ? 'setup' : 'needSolved'; SM.result = null;
}
function practiceHTML() {
  if (!SM.synced) return '';
  if (!SM.practice) return `<div class="pr-off">
    <div><h2>Last-layer practice</h2><p>Drill PLL and OLL with automatic timing.</p></div>
    <div class="row"><button class="primary" data-sm="practice">Start practice</button>${helpLink('practice')}</div>
  </div>`;
  const c = SM.target, kind = c && (c.id.startsWith('OLL') ? 'OLL' : 'PLL');
  const name = c ? (kind === 'PLL' ? c.id + ' perm' : 'OLL ' + c.n) : '';
  const s = c && stats(c.id);
  let body = '';
  if (SM.phase === 'needSolved') body = `<p class="step">Solve the cube first, then the setup will appear.</p><p class="hint">Or do D4 if it's already solved.</p>`;
  else if (SM.phase === 'setup') body = `<p class="step">Apply this setup from solved</p><div class="setup"><code>${moveText(SM.setup)}</code></div>`;
  else if (SM.phase === 'ready') body = `<p class="step go">Case ready. Go!</p>${SM.hideName ? '' : `<p class="hint">${esc(name)}</p>`}`;
  else if (SM.phase === 'running') body = `<p class="step go">Timing…</p>`;
  else if (SM.phase === 'done') body = `<div class="result ok"><b>${esc(name)}</b><span class="time">${fmtT(SM.result)}</span><code>${fmtAlg(myAlg(c))}</code>
      ${s ? `<p>Best ${fmtT(s.best)} · last ${Math.min(5, s.n)} avg ${fmtT(s.avg)} · ${s.n} attempts</p>` : ''}<button class="primary" data-sm="next">Next case</button></div>`;
  else if (SM.phase === 'lost') body = `<div class="result bad"><b>That wasn't ${SM.hideName ? 'it' : esc(name)}</b><p>The cube left the case without solving it. It was <b>${esc(name)}</b>: <code>${fmtAlg(myAlg(c))}</code></p><button class="primary" data-sm="retry">Solve and retry</button> <button class="ghost" data-sm="next">Skip</button></div>`;
  const slow = slowest();
  return `<div class="pr-on">
    <div class="filters"><div class="segs" role="group" aria-label="Case set">
      ${[['pll', 'PLL'], ['oll', 'OLL'], ['both', 'Both']].map(([v, l]) => `<button class="seg ${SM.set === v ? 'on' : ''}" aria-pressed="${SM.set === v}" data-smset="${v}">${l}</button>`).join('')}</div>
      <div class="segs" role="group" aria-label="Scope">${[['all', 'All cases'], ['todo', 'Not learned yet']].map(([v, l]) => `<button class="seg ${SM.scope === v ? 'on' : ''}" aria-pressed="${SM.scope === v}" data-smscope="${v}">${l}</button>`).join('')}</div>
      <label class="tog"><input type="checkbox" id="sm-hide" ${SM.hideName ? 'checked' : ''}> Hide case name until done</label></div>
    ${body}
    ${slow.length ? `<h3 class="slowh">Your slowest cases</h3><div class="slow">${slow.map(({ c, s }) => `<div><b>${c.id.startsWith('OLL') ? 'OLL ' + c.n : c.id}</b><span>${fmtT(s.avg)}</span></div>`).join('')}</div>` : ''}
    <button class="ghost small" data-sm="stop">Stop practice</button></div>`;
}
function pairingHTML() {
  const available = SmartCube.supported(), busy = SM.conn === 'connecting';
  const note = !available ? 'This browser does not provide Web Bluetooth. Open Cubest in a compatible browser or keep practising with the manual timer.' :
    inFrame ? 'If the device picker is blocked here, open Cubest in its own browser tab.' : '';
  return `<section class="pair-device">
    <div class="pair-art" aria-hidden="true"><div>${cube3D(Cube.solved(), HOME)}<i>${uiIcon('bluetooth')}</i></div></div>
    <div class="pair-content">
      <span class="pair-label">${busy ? 'Connecting…' : 'Not connected'}</span>
      <h2>${available ? 'Pair your cube' : 'Bluetooth unavailable'}</h2>
      ${available ? `<ol class="pair-steps">
        <li>Turn a face to wake your cube.</li>
        <li>Choose <b>Connect cube</b> and select your device.</li>
        <li>Check the on-screen position before you start.</li>
      </ol>` : ''}
      ${note ? `<p>${note}</p>` : ''}
      ${SM.err && available ? `<p role="alert">${esc(SM.err)}</p>` : ''}
      <div class="pair-links">
        ${available ? `<button class="primary" data-sm="connect" ${busy ? 'disabled' : ''}>${uiIcon('bluetooth')}${busy ? 'Connecting…' : 'Connect cube'}</button>` :
          '<a class="primary" href="#timer">Open timer</a>'}
        ${helpLink('connect', 'Connection help')}
      </div>
    </div>
  </section>
  <div class="pair-shortcuts">
    <a href="#train/daily">${uiIcon('train')}<span><b>Daily practice</b>Train without a smart cube</span>${uiIcon('next')}</a>
    <a href="${available ? '#timer' : '#pll'}">${uiIcon(available ? 'timer' : 'library')}<span>${available ? '<b>Manual timer</b>Start with a tap or Space' : '<b>Library</b>Explore algorithms move by move'}</span>${uiIcon('next')}</a>
  </div>`;
}
function addressHTML() {
  return `<section class="macbox"><h2>Connect ${esc(SM.macFor || 'your cube')}</h2>
    <p>Enter the Bluetooth address for this device. Cubest saves it in this browser.</p>
    <form id="sm-address"><label for="sm-mac">Bluetooth address</label>
      <div class="row"><input id="sm-mac" placeholder="AA:BB:CC:DD:EE:FF" autocomplete="off" autocapitalize="characters" spellcheck="false"
        aria-describedby="mac-hint" value="${esc(SM.macDraft ?? SM.triedMac ?? '')}">
        <button type="submit" class="primary" ${SM.conn === 'connecting' ? 'disabled' : ''}>Connect</button>
        <button type="button" class="ghost" data-sm="cancel-mac">Cancel</button></div>
      <p class="macerr" id="mac-hint" role="alert">${esc(SM.err || '')}</p>
    </form>
    <details><summary>Where can I find the address?</summary>
      <ul class="machow"><li>On a computer already paired with the cube, open the connected cube menu in Cubest and look for <b>Address</b>.</li>
      <li>On Android, wake the cube and look for ${esc(SM.macFor || 'its name')} in a Bluetooth scanner.</li>
      <li>Check the cube manufacturer’s app or your Bluetooth log. If your phone hides device addresses, try a paired computer.</li></ul>
    </details></section>`;
}
function renderSmart() {
  const conn = SM.conn === 'connected';
  return `<section class="intro"><div class="page-name"><h1>Smart cube</h1>
    ${helpMenu([['connect', 'Connecting'], ['sync', 'Syncing'], ['gestures', 'U4 and D4']])}</div></section>
    ${!conn ? (SM.needMac ? addressHTML() : pairingHTML()) : `<div class="connbar">
      <span class="dot connected"></span>
      <div class="conninfo"><b>${esc(SM.name)}</b>
        <span>Connected${SM.battery != null ? ' · ' + SM.battery + '% battery' : ''}</span></div>
      <div class="row"><button class="ghost" data-sm="solved">Mark as solved</button><button class="ghost" data-sm="disconnect">Disconnect</button></div>
    </div>
    <div class="sm-workspace"><div id="sm-live">${liveHTML()}</div>
    <div id="sm-practice">${practiceHTML()}</div></div>`}
    <details class="btlog"><summary>Bluetooth log</summary>
      <p class="hint">Use this log to troubleshoot a connection. It may include device names and addresses.</p>
      <div class="row"><button class="ghost small" data-sm="copylog">Copy log</button><button class="ghost small" data-sm="showlog">Refresh</button></div>
      <pre id="btlog-pre">${esc(SmartCube.getLog().join('\n') || 'Nothing yet. Connect a cube first.')}</pre></details>`;
}
views.smart = renderSmart;
const smUpdate = () => { if ($('#main').dataset.v !== 'smart') return; const l = $('#sm-live'), p = $('#sm-practice'); if (l) l.innerHTML = liveHTML(); if (p) p.innerHTML = practiceHTML(); };

function syncHTML() {
  const rep = SM.sync.mode === 'reported';
  return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="sync-h">
    <button class="modalx" data-sync="keep" aria-label="Close">×</button>
    <div class="synccubes"><figure>${cubeSlot('sf', 'Cube front')}<figcaption>Front</figcaption></figure>
      <figure>${cubeSlot('sb', 'Cube back')}<figcaption>Back</figcaption></figure></div>
    <h2 id="sync-h">Sync your cube</h2>
    ${rep ? `<p>This is the state your cube reports. Hold your cube with white on top and green facing you, and check that it matches.</p>
      <button class="primary wide" data-sync="keep">That's correct</button><p class="gest">or turn the <b>white</b> (top) face 4 times: U4</p>
      <hr><p><b>Doesn't match?</b> Solve your cube, then mark it as solved.</p>`
    : `<p>Your cube didn't report its state. Make sure it's fully solved, then confirm.</p>`}
    <button class="${rep ? 'ghost' : 'primary'} wide" data-sync="solved">Mark as solved</button><p class="gest">or turn the <b>yellow</b> (bottom) face 4 times: D4</p>
  </div>`;
}
function openSync(mode) {
  clearTimeout(SM.syncTimer);
  SM.sync = { mode }; SM.run = { m: '', n: 0, t0: 0 };
  const el = $('#sm-modal');
  el.innerHTML = syncHTML();
  Dialogs.show(el, () => closeSync(SM.sync?.mode === 'reported' ? 'keep' : null));
  const b = el.querySelector('.primary'); if (b) b.focus();
}
function closeSync(action) {
  if (!SM.sync) return;
  if (action === 'solved') { animReset(); SM.st = Cube.solved(); SM.moves = []; }
  SM.sync = null; SM.synced = true; relearnSync();
  if (G.q) G.q0 = G.q; G.shown = Q.id();
  Dialogs.hide($('#sm-modal'));
  onState();
}
function onState() {
  const d = Detect.detect(SM.st); SM.last = d;
  if (SM.sync) { drawCubes(); smUpdate(); return; }
  timerOnState(); timerUpdate(); algUpdate(); cmUpdate();
  Drills.sync();
  if (!Drills.owns() && !Replay.practising() && SM.practice && SM.target) {
    const kind = SM.target.id.startsWith('OLL') ? 'oll' : 'pll';
    const atCase = d.stage === kind && d.case === SM.target;
    if (atCase) SM.top = d.topColour;
    const finished = finishedFor(kind, SM.st, SM.top || d.topColour);
    if (SM.phase === 'needSolved' && d.stage === 'solved') SM.phase = 'setup';
    else if (SM.phase === 'setup' && atCase) SM.phase = 'ready';
    else if (SM.phase === 'ready' && !atCase) { SM.phase = 'running'; SM.t0 = SM.moveTimes[SM.moveTimes.length - 1] || performance.now(); SM.runStart = SM.moveCount - 1; }
    if (SM.phase === 'running') {
      if (finished) {
        SM.result = performance.now() - SM.t0; SM.phase = 'done';
        (TIMES[SM.target.id] ??= []).push(Math.round(SM.result)); TIMES[SM.target.id] = TIMES[SM.target.id].slice(-50); saveTimes();
        if (getS(SM.target.id) === 0) setS(SM.target.id, 1);
      } else {
        clearTimeout(SM.idle);
        SM.idle = setTimeout(() => { if (SM.phase === 'running') { SM.phase = 'lost'; smUpdate(); } }, 3000);
      }
    }
  }
  smUpdate();
}
SmartCube.on('status', s => {
  SM.conn = s.state; SM.name = s.name || SM.name;
  if (s.state === 'disconnected') {
    SM.battery = null; SM.practice = false; SM.target = null; SM.synced = false;
    if (!SM.needMac) SM.err = 'Cube disconnected. Connect again to continue.';
    clearTimeout(SM.syncTimer);
    if (SM.sync) { SM.sync = null; Dialogs.hide($('#sm-modal')); }
  }
  if (s.state === 'connected') {
    SM.macDraft = null; SM.triedMac = ''; SM.resyncs = 0;
    SM.mac = s.mac || ''; SM.needMac = false; SM.err = ''; SM.synced = false; G.q = null; G.q0 = null; G.live = false; G.shown = Q.id(); G.buf = []; G.hold = null; G.stillQ = null; G.straightened = 0;
    clearTimeout(SM.syncTimer); SM.syncTimer = setTimeout(() => { if (!SM.sync && !SM.synced && SM.conn === 'connected') openSync('unreported'); }, 3500);
  }
  if (CM) { cmSetup(); cmRender(); }
  Drills.sync();
  rerenderSmart();
});
SmartCube.on('battery', b => { if (b === SM.battery) return; SM.battery = b; try { updatePill(); } catch (e) {} if (SM.conn === 'connected' && $('#main').dataset.v === 'smart') rerender(); });
SmartCube.on('facelets', f => {
  SM.rawSt = Detect.fromFacelets(f);
  if (SM.synced) return; // after syncing, the app tracks turns itself
  animReset(); SM.st = Detect.fromFacelets(f); SM.moves = [];
  if (!SM.sync) openSync('reported'); else if (SM.sync.mode === 'unreported') openSync('reported');
  onState();
});
// Cube gestures (cube frame: U = white face, D = yellow face), four same-direction turns within 2 s:
// U4 = "that's correct" in the sync window, otherwise reset the 3D view; D4 = mark as solved.
function gestureFrom(m) {
  const now = performance.now();
  SM.run = SM.run.m === m && now - SM.run.t0 < 2000 ? { m, n: SM.run.n + 1, t0: SM.run.t0 } : { m, n: 1, t0: now };
  if (SM.run.n < 4 || (m[0] !== 'U' && m[0] !== 'D')) return null;
  SM.run = { m: '', n: 0, t0: 0 };
  return m[0] === 'U' ? 'U4' : 'D4';
}
let toastT = 0;
function toast(msg) {
  const el = document.getElementById('sm-toast'); el.textContent = msg; el.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 1800);
}
SmartCube.on('moves', ms => {
  let gesture = null;
  const now = performance.now();
  for (const m of ms) {
    _preHook();
    Cube.apply(SM.st, m); if (SM.rawSt) Cube.apply(SM.rawSt, m); SM.moves.push(m); SM.moveTimes.push(now); SM.moveCount++; animPush(m, now); gyroOnTurn(now);
    const tph0 = TM.phase;
    if (!SM.sync) {
      if (Replay.practising()) Replay.turn(now);
      else if (Drills.owns()) Drills.turn(m, now);
      else { timerOnMove(m, now); cmOnMove(m, now); }
    }
    gesture = gestureFrom(m) || gesture;
    // A gesture never spans the end of a scramble or the end of a solve. Without this, the last turns of a
    // scramble (e.g. D2) plus the first turns of the solve (D2) counted as D4, which "marked the cube
    // solved" and threw the timer back to the scramble screen. (Inspection → running is not a boundary:
    // four D turns at the very start of an attempt still cancel it on purpose.)
    if (TM.phase !== tph0 && (tph0 === 'scrambling' || ['scrambling', 'done'].includes(TM.phase))) SM.run = { m: '', n: 0, t0: 0 };
  }
  SM.moves = SM.moves.slice(-40); SM.moveTimes = SM.moveTimes.slice(-40);
  if (gesture && SM.sync) {
    if (gesture === 'D4') return closeSync('solved');
    if (SM.sync.mode === 'reported') return closeSync('keep');
  } else if (gesture) handleGesture(gesture);
  onState();
});
// One place for "the cube is solved now": used by D4 and the Mark as solved button.
function markSolved() {
  animReset(); SM.st = Cube.solved(); SM.moves = []; relearnSync();
  if (SM.practice && SM.target && ['setup', 'ready', 'lost', 'needSolved', 'running'].includes(SM.phase)) { clearTimeout(SM.idle); SM.phase = 'setup'; }
  if (['scrambling', 'inspect', 'ready', 'running', 'needSolved', 'mismatch', 'idle'].includes(TM.phase) && TM.scramble) { cancelAnim(); startScramble(false); }
  cmAfterSolvedMark();
  Drills.resync();
}
function handleGesture(g) {
  // D4 marks the cube solved. During a practice setup or attempt, four yellow-face turns can happen by accident
  // (a setup ending in U2, then a U2 adjustment), so it's ignored there; the Mark as solved button still works.
  const practising = (typeof CM !== 'undefined' && CM && ['setup', 'ready', 'running'].includes(CM.phase)) || (SM.practice && ['setup', 'ready', 'running'].includes(SM.phase));
  if (g === 'D4' && (practising || Drills.owns())) return;
  const onTimer = $('#main').dataset.v === 'timer';
  // A gesture right at the start of a timed attempt cancels the attempt (no solve opens with four turns of one face).
  const timerRun = onTimer && TM.phase === 'running', pracRun = SM.practice && SM.phase === 'running';
  if (timerRun && TM.moves.length > 4) return; // mid-solve: ignore
  if (pracRun && SM.moveCount - SM.runStart > 4) return;
  if (timerRun) { TM.phase = TM.inspection ? 'inspect' : 'ready'; TM.states = []; TM.times = []; TM.moves = []; if (TM.inspection) startTick(); }
  if (pracRun) { clearTimeout(SM.idle); SM.phase = 'ready'; }
  if (g === 'D4') { markSolved(); toast('Marked as solved'); }
  else if (G.q) { resetView(); toast('View reset'); }
  else toast('No gyro data from the cube yet, so there is no view to reset');
}
// ---- self-healing: compare our tracking with the cube's own reports (see cubesync.js)
function relearnSync() { SM.C = SM.rawSt ? CubeSync.correction(Detect.toFacelets(SM.rawSt), Detect.toFacelets(SM.st)) : null; }
SM.resyncs = 0; SM.lostMsgs = 0;
SmartCube.on('report', f => {
  SM.rawSt = Detect.fromFacelets(f);
  if (!SM.synced || SM.sync || !SM.C) return;
  const want = CubeSync.apply(SM.C, f); if (!want) return;
  if (want === Detect.toFacelets(SM.st)) return;
  SmartCube.log(`auto-corrected from the cube's own state (timer ${typeof TM !== 'undefined' ? TM.phase : '?'})`);
  SM.st = Detect.fromFacelets(want); SM.resyncs++; animReset();
  Drills.resync();
  onState();
});
SmartCube.on('lost', () => { SM.lostMsgs++; });
SmartCube.on('stalled', () => toast("Your cube stopped sending turns. Turn it off and on, then connect again"));
SmartCube.on('mac', m => { SM.mac = m; try { updatePill(); } catch (e) {} });
SmartCube.on('needMac', ({ name }) => { SM.needMac = true; SM.macFor = name; SM.conn = 'idle'; SM.err = ''; if ($('#main').dataset.v !== 'smart') { location.hash = '#smart'; toast("Enter your cube's address to connect"); } rerenderSmart(); });
SmartCube.on('badMac', ({ name, mac, silent }) => {
  SmartCube.forgetMac(name); SmartCube.disconnect(); SM.needMac = true; SM.macFor = name; SM.triedMac = mac || ''; SM.conn = 'idle';
  SM.err = silent ? "The cube connected but isn't answering. Usually that means the address is wrong." : "The saved address didn't work for this cube.";
  if ($('#main').dataset.v !== 'smart') { location.hash = '#smart'; toast("Your cube needs its address. See the Smart cube tab"); }
  rerenderSmart();
});
function rerenderSmart() { try { updatePill(); } catch (e) {} const v = $('#main').dataset.v; if (v === 'timer') timerOnState(); if (v === 'smart' || v === 'timer') rerender(); if (v === 'pll' || v === 'oll' || v === 'f2l') algUpdate(); }

async function doConnect(mac) {
  if (SM.conn === 'connecting') return;
  SM.err = ''; SM.conn = 'connecting'; rerenderSmart();
  try { await SmartCube.connect(mac); }
  catch (e) {
    const msg = String(e && (e.message || e)); SmartCube.log('connect error: ' + msg);
    if (msg === 'need-mac') return;
    SM.conn = 'idle';
    SM.err = /NotFoundError|cancel/i.test(msg) ? 'No cube picked. Turn a face to wake it and try again.'
      : /SecurityError|permission|policy|not allowed/i.test(msg) ? 'Bluetooth is blocked here. Open the hosted copy of the app in Chrome, Edge or Bluefy.'
      : msg === 'no-bluetooth' ? "This browser can't use Bluetooth." : 'Connection failed: ' + msg;
    rerenderSmart(); toast(SM.err);
  }
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const a = t.dataset.sm;
  if (a === 'connect') doConnect();
  else if (a === 'copylog' || a === 'showlog') {
    const txt = SmartCube.getLog().join('\n') || 'empty'; const pre = document.getElementById('btlog-pre'); if (pre) pre.textContent = txt;
    if (a === 'copylog') {
      const d = $('.btlog'); if (d) d.open = true;
      const failed = () => toast('Copy failed. Select the text in the log instead.');
      try { navigator.clipboard.writeText(txt).then(() => toast('Bluetooth log copied'), failed); } catch { failed(); }
    }
  }
  else if (a === 'cancel-mac') { SM.needMac = false; SM.macDraft = null; SM.triedMac = ''; SM.err = ''; rerenderSmart(); }
  else if (a === 'forgetmac') { const n = SM.name; SmartCube.forgetMac(n); SmartCube.disconnect(); SM.conn = 'idle'; SM.mac = ''; SM.err = ''; try { closePops(); } catch (e) {} rerenderSmart(); toast('Address cleared. Connect again to enter a new one'); }
  else if (a === 'disconnect') { SmartCube.disconnect(); SM.conn = 'idle'; SM.err = ''; rerenderSmart(); }
  else if (a === 'solved') { markSolved(); onState(); }
  else if (a === 'view') resetView();
  else if (t.dataset.sync) closeSync(t.dataset.sync);
  else if (a === 'practice') {
    SM.practice = true; pickTarget(); smUpdate();
    if (innerWidth <= 720) $('#sm-practice')?.scrollIntoView({block:'start'});
  }
  else if (a === 'stop') { SM.practice = false; SM.target = null; smUpdate(); }
  else if (a === 'next') { pickTarget(); smUpdate(); }
  else if (a === 'retry') { SM.phase = Detect.isSolved(SM.st) ? 'setup' : 'needSolved'; smUpdate(); }
  else if (t.dataset.smset) { SM.set = t.dataset.smset; pickTarget(); smUpdate(); }
  else if (t.dataset.smscope) { SM.scope = t.dataset.smscope; pickTarget(); smUpdate(); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'sm-mac') SM.macDraft = e.target.value;
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'sm-address') return;
  e.preventDefault();
  const field = $('#sm-mac'), value = field.value.trim().toUpperCase();
  if (!SmartCube.MAC_RE.test(value)) {
    $('#mac-hint').textContent = 'Use the format AA:BB:CC:DD:EE:FF.';
    field.focus();
    return;
  }
  doConnect(value);
});
document.addEventListener('change', e => { if (e.target.id === 'sm-hide') { SM.hideName = e.target.checked; smUpdate(); } });
(() => { const m = document.createElement('div'); m.id = 'sm-modal'; m.className = 'backdrop'; m.hidden = true; document.body.appendChild(m);
  const t = document.createElement('div'); t.id = 'sm-toast'; t.className = 'toast'; t.setAttribute('role', 'status'); t.hidden = true; document.body.appendChild(t); })();

function animControl() {
  return `<div class="segs small" role="group" aria-label="Turn animation">${[['smooth', 'Smooth'], ['fast', 'Fast'], ['off', 'Off']].map(([v, l]) => `<button class="seg ${ANIM.mode === v ? 'on' : ''}" aria-pressed="${ANIM.mode === v}" data-anim="${v}">${l}</button>`).join('')}</div>`;
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-anim]'); if (!t) return;
  ANIM.mode = t.dataset.anim; historyStore.preference('cfop-lab-anim', ANIM.mode);
  animReset(); smUpdate(); drawCubes();
});
