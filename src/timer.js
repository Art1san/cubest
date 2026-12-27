// ---------- Timer tab (smart cube, scramble guidance, splits) ----------
const TM = {
  phase: 'idle', // idle | needSolved | scrambling | inspect | ready | running | done | mismatch
  scramble: '', marker: -1, pending: [], startState: null, t0: 0, inspectStart: 0, penaltyInspect: 0,
  states: [], times: [], moves: [], last: null, next: null, raf: 0, inspection: true, lastCall: 0,
};
try { TM.inspection = localStorage.getItem('cfop-lab-insp') !== '0'; } catch (e) {}
function switchSession(id, removed = false) {
  SESS.cur = id; SOLVES = curSess().solves; TM.last = SOLVES.at(-1) || null;
  TM.sessEdit = null; TM.sessDraft = null; TM.sessDel = false;
  TM.celebrate = null; TM.showResult = false; TM.statsGuided = false; TM.page = 0; TM.clearArm = false;
  saveSolves(removed ? undefined : null);
}

// ---- scrambles
const OPP = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
function newScramble() {
  const f = min2phase.randomCube();
  return Cube.invert(min2phase.solve(f).trim()).replace(/\s+/g, ' ');
}
const toGroups = alg => alg.split(' ').filter(Boolean).map(t => ({ f: t[0], a: t.endsWith('2') ? 2 : t.endsWith("'") ? 3 : 1 }));
const gName = g => g.f + (g.a === 2 ? '2' : g.a === 3 ? "'" : '');
function startScramble(fresh) {
  clearTimeout(TM.abortT); TM.abortShow = false;
  TM.marker = -1;
  TM.usedGuide = false;
  if (fresh || !TM.scramble) { TM.scramble = TM.next || newScramble(); TM.next = null; }
  TM.pending = toGroups(TM.scramble); TM.done = 0; TM.total = TM.pending.length;
  TM.phase = SM.conn === 'connected' ? (Detect.isSolved(SM.st) ? 'scrambling' : 'needSolved') : 'idle';
  TM.startState = null;
  setTimeout(() => { if (!TM.next) TM.next = newScramble(); }, 50);
}
// apply one quarter turn to the scramble tracker
function trackScramble(m) {
  const f = m[0], a = m.endsWith("'") ? 3 : 1, p = TM.pending;
  // the next group, or the one after it when they are opposite faces (they commute)
  let k = -1;
  if (p[0] && p[0].f === f) k = 0;
  else if (p[0] && p[1] && p[1].f === f && OPP[p[0].f] === f && !p[0].fix) k = 1;
  if (k >= 0) {
    p[k].a = (p[k].a - a + 4) % 4;
    if (!p[k].a) { const wasFix = p[k].fix; p.splice(k, 1); if (!wasFix) TM.done++; }
  } else p.unshift({ f, a: (4 - a) % 4, fix: true });
}

let _tgt = { s: null, st: null };
function scrambleTarget() { if (_tgt.s !== TM.scramble) _tgt = { s: TM.scramble, st: Cube.apply(Cube.solved(), TM.scramble) }; return _tgt.st; }
const reducedTimerMotion = matchMedia('(prefers-reduced-motion: reduce)');
function stopTimerEffects(root) {
  for (const a of root?.getAnimations?.() || []) if (a.id.startsWith('tm-')) a.cancel();
}
reducedTimerMotion.addEventListener('change', () => {
  if (reducedTimerMotion.matches) stopTimerEffects(document);
});

// Only animate visual feedback. The real move, timer and saved time are
// always up to date, even when the browser never paints an intermediate frame.
function timerEffect(el, id, frames, duration, delay = 0) {
  if (!el?.animate || reducedTimerMotion.matches) return;
  el.animate(frames, { id: 'tm-' + id, duration, delay, fill: 'backwards', easing: 'cubic-bezier(.2,.72,.25,1)' });
}
function dealScramble(main) {
  if (reducedTimerMotion.matches) return;
  const tiles = main.querySelectorAll('.tm-scramble .scr-tiles > *, .tm-scramble .mv');
  const stagger = Math.min(10, 190 / Math.max(1, tiles.length - 1));
  tiles.forEach((tile, i) => timerEffect(tile, 'deal', [
    { transform: 'perspective(160px) translateY(6px) rotateX(-38deg) scale(.94)' },
    { transform: 'perspective(160px) translateY(-1px) rotateX(5deg)', offset: .67 },
    { transform: 'none' },
  ], 235, i * stagger));
  timerEffect($('#tm-net', main), 'net', [{ transform: 'scale(.91)' }, { transform: 'none' }], 310);
}
function markMove(tile) {
  stopTimerEffects(tile);
  timerEffect(tile, 'move', [{ transform: 'scale(.91)' }, { transform: 'scale(1.055)', offset: .5 }, { transform: 'none' }], 210);
}
// ---- stats
const solveTime = s => s.pen === 'DNF' ? Infinity : s.t + (s.pen || 0);
const fmtS = ms => ms === Infinity ? 'DNF' : ms == null ? '–' : (ms >= 60000 ? Math.floor(ms / 60000) + ':' + ((ms % 60000) / 1000).toFixed(2).padStart(5, '0') : (ms / 1000).toFixed(2));
function avgOf(list, n) {
  if (list.length < n) return null;
  const ts = list.slice(-n).map(solveTime).sort((a, b) => a - b);
  const cut = Math.max(1, Math.ceil(n * 0.05));
  const mid = ts.slice(cut, n - cut);
  return mid.includes(Infinity) ? Infinity : mid.reduce((x, y) => x + y, 0) / mid.length;
}
function stageAvg(list, key, n = 12) {
  const v = list.slice(-n).map(s => s.a && s.a[key]).filter(x => typeof x === 'number');
  return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null;
}

// ---- rendering
function caseLabel(id) { if (!id) return '–'; if (id === 'skip') return 'Skip'; return String(id).startsWith('OLL') ? String(id) : id + ' perm'; }
function splitsHTML(s) {
  const a = s.a; if (!a || a.cross == null) return `<p class="hint">Couldn't split this solve into stages.</p>`;
  const parts = [['Cross', a.cross], ['F2L', a.f2l], ['OLL', a.oll], ['PLL', a.pll]].filter(x => x[1] != null);
  const sum = parts.reduce((x, p) => x + p[1], 0) || 1;
  const tps = (k, t) => a.stageMoves?.[k] != null && t ? (a.stageMoves?.[k] / (t / 1000)).toFixed(1) : '–';
  return `<div class="splitbar" role="img" aria-label="Stage times">${parts.map(([n, t]) => `<div data-cfop="${stageKey(n)}" style="flex:${Math.max(t, 1)}"><span>${n}</span></div>`).join('')}</div>
    <div class="splits">${parts.map(([n, t]) => { const k = n.toLowerCase(); return `<div data-cfop="${k}"><span>${n}</span><b>${fmtS(t)}</b><em>${esc(a.stageMoves?.[k] ?? '–')} moves · ${tps(k, t)} tps</em></div>`; }).join('')}</div>
    <dl class="facts">
      <div><dt>F2L pairs</dt><dd>${(a.pairTimes || []).map(fmtS).join(' · ') || '–'}</dd></div>
      <div><dt>Longest F2L pause</dt><dd>${a.pause ? fmtS(a.pause.longest) : '–'}${a.pause && a.pause.count ? ` <span class="muted">(${esc(a.pause.count)} over 0.6s, ${fmtS(a.pause.sum)} total)</span>` : ''}</dd></div>
      <div><dt>OLL</dt><dd>${esc(caseLabel(a.ollCase))}${a.twoLookOLL ? ' <span class="tag">2-look</span>' : ''}</dd></div>
      <div><dt>PLL</dt><dd>${esc(caseLabel(a.pllCase))}${a.twoLookPLL ? ' <span class="tag">2-look</span>' : ''}</dd></div>
    </dl>`;
}
function scrambleHTML() {
  if (!TM.scramble) return `<p class="hint">Generating scramble…</p>`;
  const letters = frameColours();
  if (TM.phase === 'scrambling') return trackerHTML({ all:TM.scramble, pending:TM.pending, done:TM.done }, letters);
  const colour = moveColours(letters), manual = SM.conn !== 'connected';
  const moves = TM.scramble.trim().split(/\s+/).map((token, i) => {
    const attr = colour(token), text = esc(token);
    if (!manual) return `<span${attr}>${text}</span>`;
    return `<button type="button" data-mark="${i}"${attr} aria-label="Move ${i+1}, ${text}" aria-pressed="${TM.marker === i}" tabindex="${i === Math.max(TM.marker,0) ? 0 : -1}">${text}</button>`;
  });
  return `<div class="scr"${manual ? ' role="group" aria-label="Scramble. Select a move to mark your place."' : ''}><code class="scr-tiles">${moves.join(' ')}</code></div>`;
}
// A manual marker is visual only. One tab stop keeps the clock easy to reach.
document.addEventListener('click', e => {
  const move = e.target.closest('.scr-tiles [data-mark]');
  if (!move) return;
  const index = Number(move.dataset.mark);
  TM.marker = TM.marker === index ? -1 : index;
  for (const item of move.parentElement.children) {
    item.tabIndex = item === move ? 0 : -1;
    item.setAttribute('aria-pressed', Number(item.dataset.mark) === TM.marker);
  }
  if (TM.marker !== -1) markMove(move);
  if (e.detail) move.blur(); // Space starts the timer after a pointer selection.
});
document.addEventListener('keydown', e => {
  const move = e.target.closest('.scr-tiles [data-mark]');
  if (!move || e.ctrlKey || e.altKey || e.metaKey) return;
  const row = move.parentElement;
  const next = { ArrowLeft:move.previousElementSibling, ArrowRight:move.nextElementSibling,
    Home:row.firstElementChild, End:row.lastElementChild }[e.key];
  if (!next) return;
  e.preventDefault();
  move.tabIndex = -1;
  next.tabIndex = 0;
  next.focus();
});
function statusText() {
  switch (TM.phase) {
    case 'idle': return SM.conn === 'connected' ? 'Press New scramble to start.' : TM.inspection
      ? 'Tap the time or press <kbd>Space</kbd> to start inspection.'
      : 'Hold the time or <kbd>Space</kbd> until you see <b>Let go to start</b>.';
    case 'needSolved': return 'Solve the cube first (or do D4 if it already is). The scramble starts from solved.';
    case 'scrambling': return 'Do the scramble. Each move lights up as you do it.';
    case 'mismatch': return "The cube doesn't match the scramble. Undo your last turns, or solve it to start this scramble again.";
    case 'inspect': return 'Inspection. The timer starts on your first turn.';
    case 'ready': return 'Ready. The timer starts on your first turn.';
    case 'running': return 'Solving…';
    case 'done': return 'Solved. Do the next scramble when you\'re ready.';
  }
  return '';
}
function clockAccess() {
  return SM.conn === 'connected' ? 'role="timer"' : 'role="timer" tabindex="0" aria-keyshortcuts="Space"';
}
function clockText() {
  if (TM.phase === 'running') return fmtS(performance.now() - TM.t0);
  if (TM.phase === 'inspect') { const left = 15 - Math.floor((performance.now() - TM.inspectStart) / 1000); return left > 0 ? String(left) : left > -2 ? '+2' : 'DNF'; }
  if (TM.last && ['done', 'scrambling', 'needSolved', 'idle', 'mismatch'].includes(TM.phase)) return TM.last.pen === 'DNF' ? 'DNF' : fmtS(solveTime(TM.last)) + (TM.last.pen ? '+' : '');
  return '0.00';
}
// ---- stage bar tooltips (hover, keyboard focus, or tap on a phone)
let RB = null;
function rbTipHTML(gi, si) {
  const [name, steps] = RB.G[gi], x = steps[si], T = RB.total || 1, pct = t => (t / T * 100).toFixed(1) + '%';
  const tps = (n, t) => t ? (n / (t / 1000)).toFixed(2) : '–';
  const row = (k, v, dot) => `<div class="rt-row"><span>${dot ? `<i class="rt-dot ${dot}"></i>` : ''}${k}</span><b>${v}</b></div>`;
  const title = name === 'F2L' ? `F2L (${x.name})` : x.name === 'Last layer' ? 'Last layer' : name;
  let h = `<p class="rt-h">${esc(title)}</p>` + row('Total time', fmtT(x.time)) + (x.recog != null ? row('Recognition', fmtT(x.recog), 'rb-r') : '') + row('Execution', fmtT(x.exec), 'rb-e')
    + row('TPS', tps(x.turns, x.time)) + row('Turns', x.turns) + (x.rots ? row('Rotations', x.rots.length + (x.rots.length ? ` <small>(${x.rots.map(r => r.a).join(', ')})</small>` : '')) : '') + row('Of the solve', pct(x.time));
  if (steps.length > 1) {
    const sum = k => steps.reduce((a, y) => a + (y[k] || 0), 0), t = sum('time'), n = sum('turns');
    h += `<p class="rt-sub">${esc(name)} totals</p>` + row('Total time', fmtT(t)) + row('Recognition', fmtT(sum('recog'))) + row('TPS', tps(n, t)) + row('Turns', n)
      + (steps[0].rots ? row('Rotations', steps.reduce((a, y) => a + (y.rots ? y.rots.length : 0), 0)) : '') + row('Of the solve', pct(t));
  }
  return h;
}
function rbShow(seg) {
  if (!RB || !seg) return;
  const [gi, si] = seg.dataset.rb.split(',').map(Number); if (!RB.G[gi] || !RB.G[gi][1][si]) return;
  let tip = document.getElementById('rb-tip'); if (!tip) { tip = document.createElement('div'); tip.id = 'rb-tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
  tip.className = 'rb-tip';
  tip.dataset.cfop = stageKey(RB.G[gi][0]); tip.innerHTML = rbTipHTML(gi, si); tip.hidden = false;
  document.querySelectorAll('.rb-s.on').forEach(e => e.classList.remove('on')); seg.classList.add('on');
  const r = seg.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  const left = Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2)), top = r.top - h - 10 >= 8 ? r.top - h - 10 : r.bottom + 10;
  tip.style.left = left + 'px'; tip.style.top = top + 'px';
}
function rbHide() { const tip = document.getElementById('rb-tip'); if (tip) tip.hidden = true; document.querySelectorAll('.rb-s.on').forEach(e => e.classList.remove('on')); }
document.addEventListener('mouseover', e => { const seg = e.target.closest && e.target.closest('.rb-s[data-rb]'); if (seg) rbShow(seg); else if (!e.target.closest || !e.target.closest('#rb-tip')) rbHide(); });
document.addEventListener('focusin', e => { const seg = e.target.closest && e.target.closest('.rb-s[data-rb]'); if (seg) rbShow(seg); });
document.addEventListener('focusout', e => { if (e.target.closest && e.target.closest('.rb-s[data-rb]')) rbHide(); });
document.addEventListener('click', e => { const seg = e.target.closest('.rb-s[data-rb]'); if (seg) { if (seg.classList.contains('on') && e.pointerType !== 'mouse') rbHide(); else rbShow(seg); } else if (!e.target.closest('#rb-tip')) rbHide(); });
addEventListener('scroll', rbHide, { passive: true });
function resultBarHTML(s) {
  let R = null; try { R = reconstruct(s); } catch (e) {}
  if (R && R.ok) {
    const G = [['Cross', R.steps.filter(x => x.name === 'Cross')], ['F2L', R.steps.filter(x => x.name.startsWith('Slot'))], ['OLL', R.steps.filter(x => x.name === 'OLL')], ['PLL', R.steps.filter(x => x.name === 'PLL' || x.name === 'Last layer')]].filter(g => g[1].length);
    RB = { G, total: s.t };
    return `<div class="rbar" aria-label="Stage times, recognition and execution. Hover or tap a segment for details.">${G.map(([name, steps], gi) => { const gt = steps.reduce((a, x) => a + x.time, 0);
      return `<div class="rb-g" data-cfop="${stageKey(name)}" style="flex:${Math.max(gt, 1)}"><span class="rb-t">${fmtS(gt)}</span><div class="rb-bar">${steps.map((x, si) => `<div class="rb-s" tabindex="0" role="img" aria-label="${x.name}, ${fmtS(x.time)} seconds${x.recog != null ? `, ${fmtS(x.recog)} recognition` : ''}" data-rb="${gi},${si}" style="flex:${Math.max(x.time, 1)}">${x.recog ? `<i class="rb-r" style="flex:${x.recog}"></i>` : ''}<i class="rb-e" style="flex:${Math.max(x.exec, 1)}"></i></div>`).join('')}</div><span class="rb-n">${name}${s.rs && s.rs[name.toLowerCase()] ? ` · ${s.rs[name.toLowerCase()]} rot` : ''}</span></div>`; }).join('')}</div>
      <p class="hint rb-key"><i class="rb-kr"></i>recognition <i class="rb-ke"></i>execution</p>`;
  }
  return s.a ? `<div class="tm-splitsfb">${splitsHTML(s)}</div>` : '';   // full width: .tm-result-fg centres (and so shrinks) its children
}
function resultHTML() {
  const L = TM.last, C = TM.celebrate, i = SOLVES.indexOf(L);
  let R = null; try { R = reconstruct(L); } catch (e) {}
  const turns = R && R.ok ? R.steps.reduce((a, x) => a + x.turns, 0) : L.a && L.a.htm;
  const rec = R && R.ok ? R.steps.slice(1).reduce((a, x) => a + (x.recog || 0), 0) / L.t : null;
  const time = L.pen === 'DNF' ? 'DNF' : fmtS(solveTime(L)) + (L.pen ? '+' : '');
  return `<div class="tm-result">
    <div class="tm-result-fg">
      <div class="tm-result-time">
        <div id="tm-clock" ${clockAccess()} class="clock ${time.length > 6 ? 'long' : ''} ${SM.conn === 'connected' ? '' : 'mzone'}">${time}</div>
        ${L.manual ? '' : cubeSlot('tm')}
      </div>
      ${C && C.solve === L && (C.pb || C.avgs.length) ? `<div class="pbrow">${C.pb ? `<span class="pb">New PB!</span>${C.prev != null ? `<span class="pbprev">previous best ${fmtS(C.prev)}</span>` : ''}` : ''}${C.avgs.map(a => `<span class="pb small">New ${a} PB</span>`).join('')}</div>` : ''}
      <p class="tm-sub">${L.guided ? 'Guided solve · ' : ''}${L.manual ? 'Timed manually' : ''}${turns ? `${(turns / (L.t / 1000)).toFixed(2)} TPS · ${turns} turns` : ''}${L.rot ? ` · ${L.rot.length} rotation${L.rot.length === 1 ? '' : 's'}` : ''}${rec != null ? ` · ${Math.round(rec * 100)}% recognition` : ''}</p>
      ${resultBarHTML(L)}
      <div class="tm-coach">${aiAutoOn() || L.ai ? aiMiniHTML(L) : ''}</div>
      <div class="row tm-actions">
        <button class="primary" data-open="${i}">${L.manual ? 'Solve details' : 'Analysis'}</button>
        <button class="ghost small" aria-pressed="${L.pen === 2000}" data-tm="p2">+2</button>
        <button class="ghost small" aria-pressed="${L.pen === 'DNF'}" data-tm="dnf">DNF</button>
        <button class="ghost small" data-tm="del">Delete</button>
      </div>
    </div>
  </div>`;
}
function timerMainHTML() {
  if (['inspect', 'ready', 'running'].includes(TM.phase)) return `<div class="tm-focus">
      <p class="tm-focus-msg">${TM.phase === 'inspect' ? 'Inspection' : TM.phase === 'ready' ? 'Ready' : 'Solving'}</p>
      ${TM.manual ? '' : cubeSlot('tm')}
      <div class="tm-clock ${TM.phase} ${TM.manual ? 'mzone' : ''}"><div id="tm-clock" ${clockAccess()} class="clock ${TM.hold === 1 ? 'holding' : TM.hold === 2 ? 'armed' : ''}">${clockText()}</div><p role="status" class="tm-status">${focusStatus()}</p></div>
      ${TM.phase === 'inspect' ? '<div class="inspection-track" aria-hidden="true"><span></span></div>' : ''}
      ${typeof guidePanelHTML === 'function' ? guidePanelHTML() : ''}
      <div class="tm-abort">${abortControl()}</div>
    </div>`;
  const showResult = TM.showResult && TM.last && SOLVES.includes(TM.last);
  // Balance arbitrary scramble lengths without shifting the grid on every turn.
  const count = TM.scramble ? TM.scramble.trim().split(/\s+/).length : 0;
  const cols = max => count <= max ? max : Math.ceil(count / Math.ceil(count / max));
  return `
    <div class="tm-scramble" style="--columns:${cols(12)};--compact:${cols(8)};--small:${cols(6)}"><div class="tm-sh">
      <span class="eyebrow">${showResult ? 'Next scramble' : 'Scramble'}</span>
      <div class="scr-actions">${TM.scramble ? copyBtn(TM.scramble, 'Copy scramble') : ''}
        <button class="ghost small" data-tm="new">${uiIcon('shuffle')} New scramble</button></div>
    </div>${scrambleHTML()}</div>
    ${showResult ? resultHTML() + `<p class="tm-status center">${SM.conn === 'connected' ? 'Your result stays here until you start the next scramble.' : statusText()}</p>` : `
    <div class="tm-visual">
      ${SM.conn === 'connected' ? `<figure class="tm-fig">${cubeSlot('tm')}<figcaption>Your cube</figcaption></figure>` : ''}
      <figure class="tm-fig"><div id="tm-net">${TM.scramble ? netSVG(scrambleTarget()) : ''}</div><figcaption>White up · green front${CB ? '' : ' · ● green stickers'}</figcaption></figure>
    </div>
    <div class="tm-clock ${TM.phase} ${SM.conn === 'connected' ? '' : 'mzone'}"><div id="tm-clock" ${clockAccess()} class="clock${clockText().length > 6 ? ' long' : ''}">${clockText()}</div><p role="status" class="tm-status">${statusText()}</p></div>`}`;
}
// average rotations over the last 12 solves that have gyro data
function rotAvg(S) {
  const v = S.slice(-12).filter(s => s.rs && s.rs.f2l != null); if (!v.length) return null;
  return { f2l: v.reduce((a, s) => a + s.rs.f2l, 0) / v.length, total: v.reduce((a, s) => a + s.rs.total, 0) / v.length };
}
// best rolling average of n over the whole session (null if fewer than n solves)
function bestAvg(S, n) {
  if (S.length < n) return null; let b = Infinity;
  for (let i = n; i <= S.length; i++) { const v = avgOf(S.slice(i - n, i), n); if (v != null && v < b) b = v; }
  return b;
}
// Keep the original indices for analysis and edits. A guided solve neither enters
// a solo average nor breaks its window. Cache the rolling bests between turns.
let statsCache;
function sessionGroups() {
  if (statsCache && statsCache.list === SOLVES && statsCache.size === SOLVES.length) return statsCache;
  const group = guided => ({ guided, solves: [], indices: [], best: null, bestIndex: -1 });
  const solo = group(false), guided = group(true);
  SOLVES.forEach((s, i) => {
    const g = s.guided ? guided : solo, t = solveTime(s);
    g.solves.push(s); g.indices.push(i);
    if (g.best == null || t < g.best) { g.best = t; g.bestIndex = i; }
  });
  for (const g of [solo, guided]) {
    g.ao5 = bestAvg(g.solves, 5); g.ao12 = bestAvg(g.solves, 12);
    const times = g.solves.map(solveTime).filter(Number.isFinite);
    g.mean = times.length ? times.reduce((a, b) => a + b, 0) / times.length : g.solves.length ? Infinity : null;
  }
  return statsCache = { list: SOLVES, size: SOLVES.length, solo, guided };
}
function selectedGroup() {
  const { solo, guided } = sessionGroups();
  return guided.solves.length && (TM.statsGuided || !solo.solves.length) ? guided : solo;
}
const historyPageSize = 100;
// ---- sidebar: session, stats and every solve
function sideHTML() {
  const { solo, guided } = sessionGroups(), group = selectedGroup();
  const { solves: S, indices, best, bestIndex, mean } = group;
  const pageCount = Math.ceil(S.length / historyPageSize);
  const page = Math.max(0, Math.min(TM.page || 0, pageCount - 1));
  const end = S.length - page * historyPageSize, rows = [];
  for (let i = end - 1; i >= Math.max(0, end - historyPageSize); i--) {
    rows.push({ s: S[i], i: indices[i], ao5: i < 4 ? null : avgOf(S.slice(i - 4, i + 1), 5) });
  }
  const stat = (k, v) => `<div data-cfop="${stageKey(k)}"><span>${k}</span><b>${v == null ? '–' : fmtS(v)}</b></div>`;
  const E = TM.sessEdit, cur = curSess();
  const sessRow = E ? `<form class="sess-form" data-sessform="${E}"><input id="sess-name" aria-label="Session name" maxlength="40" value="${esc(TM.sessDraft ?? (E === 'rename' ? cur.name : ''))}" placeholder="Session name" autocomplete="off"><button class="primary small" type="submit">${E === 'new' ? 'Create' : 'Save'}</button><button class="ghost small" type="button" data-sess="cancel">Cancel</button>${E === 'rename' && SESS.list.length > 1 ? `<button class="ghost small danger" type="button" data-sess="delete">${TM.sessDel ? 'Tap again to delete' : 'Delete session'}</button>` : ''}</form>`
    : `<div class="sess-row"><label for="tm-sess" class="sr">Session</label><select id="tm-sess">${SESS.list.map(s => `<option value="${esc(s.id)}" ${s.id === SESS.cur ? 'selected' : ''}>${esc(s.name)} (${s.solves.length})</option>`).join('')}</select></div>
      <div class="sess-btns"><button class="ghost small" data-sess="new">New</button><button class="ghost small" data-sess="rename">Rename</button>
        ${S.length ? `<button class="ai-btn small" data-sa="open" title="Session analysis and AI coach">${uiIcon('insights')} Analyse</button>` : ''}</div>`;
  const mode = (g, label) => `<button class="seg ${g === group ? 'on' : ''}" data-stats="${g.guided ? 'guided' : 'solo'}" aria-pressed="${g === group}" ${g.solves.length ? '' : 'disabled'}>${label} (${g.solves.length})</button>`;
  return `<div class="tm-sidehead"><span class="eyebrow">Session</span>
      <span class="tm-session-name">${esc(cur.name)}</span>
      <button class="ghost small tm-sidetoggle" data-side="toggle" aria-controls="session-history" aria-expanded="${!!TM.sideOpen}">
        ${TM.sideOpen ? 'Hide solves' : `Solves (${SOLVES.length})`} ${uiIcon('down')}</button>
    </div>
    ${!TM.sideOpen && S.length > 1 ? `<div class="session-glance"><span>${group.guided ? 'Guided' : 'Solo'}</span>
      <span>Best <b>${fmtS(best)}</b></span><span>${S.length >= 5 ? 'ao5' : 'Mean'} <b>${fmtS(S.length >= 5 ? avgOf(S,5) : mean)}</b></span></div>` : ''}
    <div class="tm-sidebody" id="session-history" aria-label="Session controls and history" role="group">
      ${sessRow}
      ${guided.solves.length ? `<div class="segs small stats-modes" role="group" aria-label="Solve history and statistics">${mode(solo, 'Solo')}${mode(guided, 'Guided')}</div>` : ''}
      ${S.length ? `<div class="side-cb" role="table" aria-label="Current and best">
        <span></span><span>Single</span><span>ao5</span><span>ao12</span>
        <span>Current</span><b>${S.length ? `<button class="cb-link" data-open="${indices.at(-1)}" title="Open this solve's analysis">${S[S.length - 1].pen === 'DNF' ? 'DNF' : fmtS(solveTime(S[S.length - 1]))}</button>` : '–'}</b><b>${fmtS(avgOf(S, 5))}</b><b>${fmtS(avgOf(S, 12))}</b>
        <span>Best</span><b class="pbv">${best == null ? '–' : best === Infinity ? 'DNF' : `<button class="cb-link" data-open="${bestIndex}" title="Open this solve's analysis">${fmtS(best)}</button>`}</b><b class="pbv">${fmtS(group.ao5)}</b><b class="pbv">${fmtS(group.ao12)}</b>
      </div>
      <p class="hint side-note">Mean ${mean == null ? '–' : fmtS(mean)} · ${S.length} solve${S.length === 1 ? '' : 's'}</p>
      ${S.slice(-12).some(s => s.a || s.rs) ? `<div class="side-stats small">${['cross', 'f2l', 'oll', 'pll'].map(k => stat(k === 'f2l' ? 'F2L' : k.toUpperCase(), stageAvg(S, k))).join('')}</div>
      <p class="hint side-note">Stage averages: last 12 solves${rotAvg(S) ? ` · F2L rotations ${rotAvg(S).f2l.toFixed(1)} avg, ${rotAvg(S).total.toFixed(1)} per solve` : ''}</p>` : ''}` : '<div class="session-start">' + uiIcon('timer') + '<b>No solves yet</b><span>Your times and averages will appear here.</span></div>'}
      <div class="tm-list" role="table" ${S.length ? '' : 'hidden'} aria-label="${group.guided ? 'Guided' : 'Solo'} solves in this session">
        <div class="tl-row head" role="row"><span>#</span><span>Time</span><span>ao5</span></div>
        ${rows.length ? rows.map(({ s, i, ao5 }) => `<button class="tl-row ${s === TM.last && TM.showResult ? 'cur' : ''}" role="row" data-open="${i}"><span>${i + 1}</span><b>${s.pen === 'DNF' ? 'DNF' : fmtS(solveTime(s)) + (s.pen ? '+' : '')}${s.guided ? ' <small class="gtag" title="Solved with the Guide">G</small>' : ''}</b><span>${ao5 == null ? '' : fmtS(ao5)}</span></button>`).join('') : `<p class="hint">No solves in this session yet.</p>`}
      </div>
      ${pageCount > 1 ? `<div class="history-pages"><button class="ghost small" data-page="${page - 1}" ${page ? '' : 'disabled'}>Newer</button><span>${page + 1} / ${pageCount}</span><button class="ghost small" data-page="${page + 1}" ${page + 1 >= pageCount ? 'disabled' : ''}>Older</button></div>` : ''}
      ${S.length ? `<button class="ghost small" data-tm="clear">${TM.clearArm ? `Clear all ${SOLVES.length} solves? Tap again` : 'Clear entire session'}</button>` : ''}
    </div>`;
}
function renderTimer() {
  if (!historyStore.ready) return '<p role="status">Loading solve history…</p>';
  if (!TM.scramble) setTimeout(() => { startScramble(true); timerUpdate(); }, 30);
  return `<section class="intro tm-intro">
    <div class="page-name"><h1>Timer</h1>${helpMenu([['timer', 'Using the timer'], ['splits', 'Splits and stats'], ['analysis', 'Analysing a solve']])}</div>
    <div class="tm-togs">
      <label class="tog"><input type="checkbox" role="switch" id="tm-insp" ${TM.inspection ? 'checked' : ''}>15s inspection</label>
      <label class="tog" title="Show suggested moves during a smart cube solve"><input type="checkbox" role="switch" id="tm-guide" ${guideChecked() ? 'checked' : ''}>Guide</label>
      <label class="tog ai-tog" title="Send each solve to your selected AI provider for analysis"><input type="checkbox" role="switch" id="tm-aiauto" ${aiAutoOn() ? 'checked' : ''}>Auto AI analysis</label>
    ${guideChecked() ? `<label class="tog gd-ll">Last layer <select id="tm-guide-ll"><option value="1" ${guideLL2() ? '' : 'selected'}>Full OLL/PLL</option><option value="2" ${guideLL2() ? 'selected' : ''}>2-look</option></select></label>` : ''}</div></section>
    <div class="tm-layout"><aside class="tm-side ${TM.sideOpen ? 'open' : ''}" id="tm-side" aria-label="Session and solves">${sideHTML()}</aside>
      <div class="tm-stage"><div id="tm-main">${timerMainHTML()}</div></div></div>`;
}
views.timer = renderTimer;
// The same live canvas and clock stay mounted between turns. A report, an
// opposite-face turn or a correction can change more than one tile at once.
function updateLiveScramble(track) {
  const template = document.createElement('template');
  template.innerHTML = scrambleHTML();
  const [line, hint] = template.content.children;
  const tiles = [...line.children];
  while (track.children.length > tiles.length) track.lastElementChild.remove();
  tiles.forEach((tile, i) => {
    const old = track.children[i];
    if (old?.isEqualNode(tile)) return;
    if (old) old.replaceWith(tile);
    else track.append(tile);
    if (tile.classList.contains('cur')) markMove(tile);
    else if (tile.classList.contains('done')) {
      timerEffect(tile, 'done', [{ transform: 'scale(1.08)' }, { transform: 'scale(.91)' }, { transform: 'none' }], 180);
    } else if (tile.classList.contains('fix')) {
      timerEffect(tile, 'correct', { transform: ['translateX(3px)','translateX(-3px)','translateX(2px)','none'] }, 230);
    }
  });
  const oldHint = track.nextElementSibling;
  if (!hint) oldHint?.remove();
  else if (!oldHint?.isEqualNode(hint)) {
    oldHint?.remove();
    track.after(hint);
  }
}
function updateTimerFromCube() {
  if ($('#main').dataset.v !== 'timer') return;
  const main = $('#tm-main');
  if (main && SM.conn === 'connected' && !TM.manual) {
    if (TM.phase === 'scrambling' && !!TM.showResult === !!$('.tm-result', main)
        && $('.tm-sh [data-copy]', main)?.dataset.copy === TM.scramble) {
      const track = $('.tm-scramble .scr.live', main);
      if (track) {
        updateLiveScramble(track);
        kickGyro();
        return;
      }
    }
    if (focusPhase() && $('.tm-focus .tm-clock.' + TM.phase, main)) {
      if (guideOn() && guideUsed()) guidePaint();
      kickGyro();
      return;
    }
  }
  timerUpdate();
}
function timerUpdate() {
  if ($('#main').dataset.v !== 'timer') return;
  const main = $('#tm-main'), side = $('#tm-side');
  if (main) {
    const previous = $('.tm-sh [data-copy]', main)?.dataset.copy;
    const leavingResult = !TM.showResult && $('.tm-result', main);
    const enterFocus = focusPhase() && !$('.tm-focus .tm-clock.' + TM.phase, main);
    main.innerHTML = timerMainHTML();
    if (!focusPhase() && TM.scramble && TM.scramble !== previous) dealScramble(main);
    else if (leavingResult && TM.phase === 'scrambling') markMove($('.tm-scramble .mv:is(.cur,.fix)', main));
    if (enterFocus) {
      timerEffect($('.tm-focus-msg', main), 'phase', [{ transform: 'translateY(-6px)' }, { transform: 'none' }], 230);
      timerEffect($('#tm-clock', main), 'start', [{ transform: 'scale(.955)' }, { transform: 'none' }], 170);
    }
  }
  if (side && document.activeElement?.id !== 'sess-name') {
    const list = $('.tm-list', side), scroll = list?.scrollTop;
    side.innerHTML = sideHTML();
    side.classList.toggle('open', !!TM.sideOpen);
    if (scroll && $('.tm-list', side)) $('.tm-list', side).scrollTop = scroll;
  }
  $('#main').classList.toggle('tm-focusing', focusPhase());
  document.body.classList.toggle('tm-focusing', focusPhase());
}
function tick() {
  TM.raf = 0;
  const c = $('#tm-clock');
  if (c) {
    const time = clockText();
    if (c.textContent !== time) {
      c.textContent = time;
      c.classList.toggle('long', time.length > 6);
      if (TM.phase === 'inspect' && !TM.hold) {
        timerEffect(c, 'second', [{ transform: 'translateY(-.04em) scale(1.045)' }, { transform: 'none' }], 190);
      }
    }
  }
  if (TM.phase === 'inspect') {
    const e = (performance.now() - TM.inspectStart) / 1000;
    const track = $('.inspection-track span');
    if (track) track.style.transform = `scaleX(${Math.max(0, 1 - e/15)})`;
    const call = e >= 12 ? 12 : e >= 8 ? 8 : 0;
    if (call && call !== TM.lastCall) { TM.lastCall = call; toast(call + ' seconds'); }
  }
  if (TM.phase === 'running' || TM.phase === 'inspect') TM.raf = requestAnimationFrame(tick);
}
const startTick = () => { if (!TM.raf) TM.raf = requestAnimationFrame(tick); };

// ---- cube events
const timerActive = () => historyStore.ready && !Replay.practising() && $('#main').dataset.v === 'timer';
function timerOnMove(m, now) {
  if (!timerActive()) return;
  const ph0 = TM.phase;
  try { timerOnMove0(m, now); } finally { if (TM.phase !== ph0) try { SmartCube.log(`timer: ${ph0} → ${TM.phase}`); } catch (e) {} }
  try {
    const live = ['inspect', 'ready', 'running'].includes(TM.phase);
    if (live && !['inspect', 'ready', 'running'].includes(ph0)) guideStart();   // scramble just finished
    else if (live) guideOnMove(m);
  } catch (e) {}
}
function timerOnMove0(m, now) {
  if (TM.phase === 'needSolved') return;
  if (TM.phase === 'scrambling') {
    TM.showResult = false;
    trackScramble(m);
    if (!TM.pending.length) {
      const target = Detect.toFacelets(Cube.apply(Cube.solved(), TM.scramble));
      if (Detect.toFacelets(SM.st) === target) {
        if (TM.inspection) { TM.phase = 'inspect'; TM.inspectStart = now; TM.lastCall = 0; startTick(); } else TM.phase = 'ready';
        setTimeout(() => window.scrollTo(0, 0), 0); // focus on the cube
      } else { TM.phase = 'mismatch'; try { SmartCube.log(`mismatch: scramble ${TM.scramble} · last turns ${SM.moves.slice(-30).join(' ')}`); } catch (e) {} }
    }
    return;
  }
  if (TM.phase === 'inspect' || TM.phase === 'ready') {
    const insp = TM.phase === 'inspect' ? (now - TM.inspectStart) / 1000 : 0;
    TM.penaltyInspect = insp > 17 ? 'DNF' : insp > 15 ? 2000 : 0;
    TM.phase = 'running'; TM.t0 = now;
    TM.states = [TM.preState]; TM.times = [now]; TM.moves = [];
    TM.rot = G.q && now - G.tLast < 2000 ? Rot.start(G.q, now) : null;   // only with a live gyro
    startTick();
  }
  if (TM.phase === 'running') {
    TM.states.push(Cube.clone(SM.st)); TM.times.push(now); TM.moves.push(m);
    if (TM.rot) Rot.tick(TM.rot, now);
    if (Detect.isSolved(SM.st)) finishSolve(now);
  }
}
function finishSolve(now) {
  TM.phase = 'done';
  const t = Math.round(now - TM.t0);
  let a = null; try { a = Analyze.analyze(TM.states, TM.times, TM.moves); } catch (e) { a = null; }
  if (a?.idx) a.pairCases = Trends.pairCases(TM.states, a);
  const s = { t, pen: TM.penaltyInspect || 0, d: Date.now(), scr: TM.scramble, a, cube: SM.name, mv: TM.moves.join(' '), ts: TM.times.slice(1).map(x => Math.round(x - TM.t0)) };
  if (TM.usedGuide || guideUsed()) { s.guided = true; guideReset(); }
  if (TM.rot) {
    Rot.tick(TM.rot, now);
    s.rot = a && a.bottom ? Rot.label(TM.rot.list, a.bottom) : TM.rot.list.map(r => ({ t: r.t, a: r.a === 'tilt' ? 'x/z' : r.a }));
    if (a && a.idx) { const E = i => i >= 0 ? Math.round(TM.times[i] - TM.t0) : null; s.rs = Rot.byStage(s.rot, { cross: E(a.idx.cross), f2l: E(a.idx.f2l), oll: E(a.idx.oll) }); }
    else s.rs = { total: s.rot.length };
  }
  TM.rot = null;
  saveNewSolve(s);
}
// shared by smart-cube and manual solves: save, celebrate, analyse, next scramble
function saveNewSolve(s) {
  try { SmartCube.log(`solve saved: ${(s.t / 1000).toFixed(2)}s, ${s.mv ? s.mv.split(' ').length : 0} turns`); } catch (e) {}
  const previous = sessionGroups().solo;
  SOLVES.push(s); saveSolves(s); TM.last = s; TM.page = 0; TM.statsGuided = !!s.guided;
  const solo = sessionGroups().solo.solves;
  const pb = !s.guided && previous.best != null && solveTime(s) < previous.best, avgs = [];
  if (!s.guided && Number.isFinite(previous.ao5) && avgOf(solo, 5) < previous.ao5) avgs.push('ao5');
  if (!s.guided && Number.isFinite(previous.ao12) && avgOf(solo, 12) < previous.ao12) avgs.push('ao12');
  TM.celebrate = { solve: s, pb, prev: pb ? previous.best : null, avgs }; TM.showResult = true;
  // Wait for the result DOM. Repainting the same result (penalty, session
  // controls, AI response) must never replay a celebration.
  const celebration = TM.celebrate;
  requestAnimationFrame(() => {
    if (!timerActive() || TM.last !== s || !TM.showResult || TM.celebrate !== celebration) return;
    window.scrollTo(0, 0);
    revealResult(celebration);
  });
  if (!s.guided) recordFromSolve(s);
  setTimeout(() => aiAuto(s), 0);
  startScramble(true);
}
// called after every state change: start tracking once the cube is solved
// Where is the cube in the scramble, judged by its state alone? Returns the pending list the tracker should
// have (as trackScramble builds it), or null. It recognises the cube between two scramble moves, partway
// through one (one turn of an R2), partway through the next one when two opposite faces commute, or one
// stray turn off the scramble (shown as a fix). The turn-by-turn tracker can't recover from a turn the cube
// misreported or never sent; this can, because self-healing puts the true state back into SM.st.
function scrambleProgress(st) {
  const f = Detect.toFacelets(st), g = toGroups(TM.scramble), c = Cube.solved();
  const turned = (x, face, q) => { const y = Cube.clone(x); for (let i = 0; i < q; i++) Cube.apply(y, face); return Detect.toFacelets(y); };
  for (let k = 0; k <= g.length; k++) {
    if (k) Cube.apply(c, gName(g[k - 1]));
    if (Detect.toFacelets(c) === f) return g.slice(k);
    const cur = g[k], nxt = g[k + 1];
    for (const X of 'URFDLB') for (let q = 1; q <= 3; q++) {
      if (turned(c, X, q) !== f) continue;
      if (cur && X === cur.f) { const a = (cur.a - q + 4) % 4; if (a) return [{ f: X, a }, ...g.slice(k + 1)]; continue; }
      if (cur && nxt && X === nxt.f && OPP[cur.f] === X) { const a = (nxt.a - q + 4) % 4; return [cur, ...(a ? [{ f: X, a }] : []), ...g.slice(k + 2)]; }
      return [{ f: X, a: (4 - q) % 4, fix: true }, ...g.slice(k)];
    }
  }
  return null;
}
function resyncScramble() {
  const want = scrambleProgress(SM.st); if (!want) return;
  const same = (p, q) => p.f === q.f && p.a === q.a && !p.fix === !q.fix;
  const ph0 = TM.phase;
  if (ph0 === 'scrambling' && TM.pending.length === want.length && TM.pending.every((p, i) => same(p, want[i]))) return;   // tracker agrees
  TM.pending = want.map(p => ({ ...p })); TM.done = TM.total - want.filter(p => !p.fix).length;
  if (!want.length) {
    const now = performance.now();
    if (TM.inspection) { TM.phase = 'inspect'; TM.inspectStart = now; TM.lastCall = 0; startTick(); } else TM.phase = 'ready';
    setTimeout(() => window.scrollTo(0, 0), 0);
    try { guideStart(); } catch (e) {}
  } else TM.phase = 'scrambling';
  try { SmartCube.log(`timer: ${ph0} → ${TM.phase} (resynced: ${want.length ? want.map(gName).join(' ') + ' to go' : 'scramble done'})`); } catch (e) {}
}
function timerOnState() {
  if (!timerActive() || SM.sync || TM.manual) return;
  const conn = SM.conn === 'connected'; // A disconnected cube cannot advance the scramble.
  if (!conn) { if (!['done'].includes(TM.phase)) TM.phase = 'idle'; return; }
  if (['scrambling', 'mismatch'].includes(TM.phase) && TM.scramble) resyncScramble();
  if (['idle', 'needSolved', 'mismatch'].includes(TM.phase)) {
    if (Detect.isSolved(SM.st)) startScramble(false); else if (TM.phase === 'idle') TM.phase = 'needSolved';
  }
}
// keep a copy of the state before each move so the first solve move has a "before" state
const _preHook = () => { TM.preState = Cube.clone(SM.st); };

document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t || !t.dataset.tm) return;
  const a = t.dataset.tm, L = TM.last;
  if (a !== 'clear') TM.clearArm = false;
  if (a === 'abort') { abortSolve(); return; }
  if (a === 'new') { TM.showResult = false; startScramble(true); }
  else if (a === 'p2' && L) { L.pen = L.pen === 2000 ? 0 : 2000; TM.celebrate = null; saveSolves(L); }
  else if (a === 'dnf' && L) { L.pen = L.pen === 'DNF' ? 0 : 'DNF'; TM.celebrate = null; saveSolves(L); }
  else if (a === 'del' && L) {
    if (!t.dataset.confirm) {
      t.textContent = 'Confirm delete'; t.dataset.confirm = '1';
      setTimeout(() => { t.textContent = 'Delete'; delete t.dataset.confirm; }, 4500);
      return;
    }
    SOLVES = SOLVES.filter(s => s !== L); TM.last = SOLVES.at(-1) || null;
    TM.showResult = false; TM.celebrate = null; saveSolves();
  }
  else if (a === 'clear') { if (TM.clearArm) { SOLVES = []; TM.last = null; TM.showResult = false; TM.clearArm = false; saveSolves(); toast('Session cleared'); } else TM.clearArm = true; }
  timerUpdate();
});
// ---------- manual timer (no smart cube): hold Space or touch and hold, let go to start; any key or touch stops
TM.hold = 0;
function focusStatus() {
  if (TM.manual) {
    if (TM.hold === 1) return 'Keep holding…';
    if (TM.hold === 2) return 'Let go to start';
    if (TM.phase === 'inspect') return 'Hold the screen or Space, then let go to start.';
    return '';
  }
  return TM.phase === 'inspect' ? 'Inspection. The timer starts on your first turn.' : TM.phase === 'ready' ? 'The timer starts on your first turn.' : '';
}
const manualOK = () => timerActive() && SM.conn !== 'connected' && !!TM.scramble &&
  !document.querySelector('.backdrop:not([hidden]), .pop:not([hidden]), .topic-help[open]');
// While a finger or key is held, only style the time in place: rebuilding the page under a finger
// detaches the touched element, and the phone then never reports the finger lifting.
function mPaint() {
  const c = document.getElementById('tm-clock'); if (!c) return;
  c.classList.toggle('holding', TM.hold === 1); c.classList.toggle('armed', TM.hold === 2);
  if (TM.hold && TM.phase !== 'inspect') c.textContent = '0.00';
  const st = document.querySelector('.tm-focus .tm-status'); if (st) st.textContent = focusStatus();
  const hint = document.querySelector('.tm-clock.mzone .tm-status, #tm-main > .tm-status.center');
  if (hint && TM.phase !== 'inspect') { if (TM.hold) { hint.dataset.was ??= hint.innerHTML; hint.textContent = TM.hold === 2 ? 'Let go to start' : 'Keep holding…'; } else if (hint.dataset.was != null) { hint.innerHTML = hint.dataset.was; delete hint.dataset.was; } }
}
const HOLD_TO_START_MS = 300;
function mHoldStart() {
  const clock = $('#tm-clock');
  stopTimerEffects(clock);
  clock?.style.setProperty('--hold-time', HOLD_TO_START_MS + 'ms');
  TM.hold = 1; clearTimeout(TM.holdT); mPaint();
  TM.holdT = setTimeout(() => { if (TM.hold === 1) { TM.hold = 2; mPaint(); } }, HOLD_TO_START_MS);
}
function mCancelHold() { TM.hold = 0; TM.armInsp = false; clearTimeout(TM.holdT); mPaint(); if (TM.phase !== 'inspect') { const c = document.getElementById('tm-clock'); if (c) c.textContent = clockText(); } }
function mDown(now) {
  // Preventing the touch/pointer default keeps the hold intact, but would
  // otherwise leave a previously used switch or popup button focused.
  $('#tm-clock')?.focus({preventScroll:true});
  if (TM.phase === 'running' && TM.manual) { mStop(now); TM.justStopped = true; return true; }
  TM.justStopped = false;
  if (TM.phase === 'idle' || TM.phase === 'done') {
    if (TM.inspection) { TM.armInsp = true; return true; }   // inspection starts when you let go
    mHoldStart(); return true;
  }
  if (TM.phase === 'inspect' && TM.manual) { mHoldStart(); return true; }
  return false;
}
function mUp(now) {
  if (TM.justStopped) { TM.justStopped = false; return true; }
  if (TM.armInsp) {
    TM.armInsp = false; TM.manual = true; TM.phase = 'inspect'; TM.inspectStart = now; TM.lastCall = 0; TM.showResult = false;
    startTick(); timerUpdate(); window.scrollTo(0, 0); return true;
  }
  if (!TM.hold) return false;
  const armed = TM.hold === 2; TM.hold = 0; clearTimeout(TM.holdT);
  if (armed) {
    const insp = TM.phase === 'inspect' ? (now - TM.inspectStart) / 1000 : 0;
    TM.penaltyInspect = insp > 17 ? 'DNF' : insp > 15 ? 2000 : 0;
    TM.manual = true; TM.showResult = false; TM.phase = 'running'; TM.t0 = now; startTick(); timerUpdate(); window.scrollTo(0, 0);
  } else mCancelHold();
  return true;
}
function mStop(now) {
  TM.manual = false; TM.hold = 0;
  saveNewSolve({ t: Math.round(now - TM.t0), pen: TM.penaltyInspect || 0, d: Date.now(), scr: TM.scramble, manual: true });
  timerUpdate();
}
const typing = e => e.target.closest && e.target.closest('input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea, select, [contenteditable]');
document.addEventListener('keydown', e => {
  if (!manualOK() || typing(e) || e.key === 'Escape' || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.target.closest('button, input, summary, [contenteditable]')) return;
  if (TM.phase === 'running' && TM.manual) { if (['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) return; e.preventDefault(); mStop(performance.now()); if (e.code === 'Space') TM.justStopped = true; return; }
  if (e.code !== 'Space') return;
  e.preventDefault(); if (e.repeat) return;
  mDown(performance.now());
});
document.addEventListener('keyup', e => {
  if (e.code !== 'Space' || !(TM.hold || TM.armInsp || TM.justStopped)) return;
  if (manualOK() && !typing(e)) { e.preventDefault(); mUp(performance.now()); }
  else cancelPendingStart();
});
function cancelPendingStart() {
  if (TM.hold || TM.armInsp) mCancelHold();
  TM.justStopped = false;
}
window.addEventListener('blur', cancelPendingStart);
window.addEventListener('hashchange', cancelPendingStart);
document.addEventListener('pointercancel', cancelPendingStart);
// Where a touch or click counts: the time while waiting, the whole screen during inspection and the solve
const NOT_ZONE = 'button, a, input, select, label, .pop, .modal, .tm-side, .rbar, .ai-mini';
const mZone = t => !t.closest(NOT_ZONE) && (!!(TM.manual && ['inspect', 'running'].includes(TM.phase)) || !!t.closest('.mzone'));
// touch: touch events with preventDefault stop long-press menus, text selection and scrolling from interrupting the hold
document.addEventListener('touchstart', e => {
  if (!manualOK() || e.touches.length > 1 || !mZone(e.target)) return;
  if (mDown(performance.now())) e.preventDefault();
}, { passive: false });
const tUp = e => { if (manualOK() && (TM.hold || TM.armInsp || TM.justStopped)) { if (e.cancelable) e.preventDefault(); mUp(performance.now()); } };
document.addEventListener('touchend', tUp, { passive: false });
document.addEventListener('touchcancel', () => { if (TM.hold || TM.armInsp) mCancelHold(); TM.justStopped = false; });
document.addEventListener('contextmenu', e => { if (manualOK() && mZone(e.target)) e.preventDefault(); });
// mouse (and pen): pointer events
document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch' || !manualOK() || e.button > 0 || !mZone(e.target)) return;
  if (mDown(performance.now())) e.preventDefault();
});
document.addEventListener('pointerup', e => { if (e.pointerType !== 'touch' && manualOK() && (TM.hold || TM.armInsp || TM.justStopped)) mUp(performance.now()); });

// ---- abort: tap anywhere during a solve to reveal the button (it hides again after a few seconds)
const focusPhase = () => ['inspect', 'ready', 'running'].includes(TM.phase);
function abortControl() {
  if (TM.manual) return TM.phase === 'running'
    ? '<span class="hint">Tap anywhere or press any key to stop · Esc aborts</span>'
    : '<button class="ghost small" data-tm="abort">Cancel</button>';
  return TM.abortShow ? `<button class="ghost tm-abortbtn" data-tm="abort">Abort ${TM.phase === 'running' ? 'solve' : 'attempt'}</button>`
    : '<span class="hint">Tap or press Esc for abort</span>';
}
function showAbortControl(show) {
  TM.abortShow = show;
  const area = $('.tm-focus .tm-abort');
  if (area) area.innerHTML = abortControl();
}
function abortSolve() {
  if (!focusPhase()) return;
  TM.rot = null; try { guideReset(); } catch (e) {} TM.manual = false; TM.hold = 0; TM.armInsp = false; clearTimeout(TM.holdT); TM.states = []; TM.times = []; TM.moves = [];
  TM.showResult = false; startScramble(true); timerUpdate(); toast('Solve aborted. Not saved');
}
document.addEventListener('click', e => {
  if (!timerActive() || !focusPhase() || TM.manual || e.target.closest('button, a, input, select, label, .pop, .modal')) return;
  showAbortControl(true); clearTimeout(TM.abortT);
  TM.abortT = setTimeout(() => showAbortControl(false), 5000);
  const b = document.querySelector('.tm-abortbtn'); if (b) b.focus({ preventScroll: true });
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && timerActive() && focusPhase() && !document.querySelector('.backdrop:not([hidden])')) { e.preventDefault(); abortSolve(); } });
document.addEventListener('change', e => {
  if (e.target.id !== 'tm-insp') return;
  TM.inspection = e.target.checked;
  historyStore.preference('cfop-lab-insp', TM.inspection ? '1' : '0');
  timerUpdate();
});
// Return Space to the timer after a pointer click. A keyboard user can still toggle a focused switch.
document.addEventListener('click', e => {
  if (e.detail && e.target.matches('.tm-togs input')) e.target.blur();
});
document.addEventListener('input', e => {
  if (e.target.id === 'sess-name') TM.sessDraft = e.target.value;
});


// Show the exact time immediately. Animate the surrounding breakdown once.
function revealResult(celebration) {
  const result = $('.tm-result');
  if (!result || reducedTimerMotion.matches || TM.hold || TM.armInsp) return;
  const clock = $('#tm-clock', result);
  timerEffect(clock, 'finish', [
    { transform: clock.classList.contains('long') ? 'translateY(-6px)' : 'scale(1.055)' },
    { transform: 'scale(.985)', offset: .65 }, { transform: 'none' },
  ], 295);
  timerEffect($('.cv', result), 'cube', [{ transform: 'translateY(-7px) scale(.9)' }, { transform: 'none' }], 325);
  timerEffect($('#tm-side .tl-row.cur'), 'history', [{ transform: 'translateY(-6px)' }, { transform: 'none' }], 230);
  result.querySelectorAll('.rb-bar, .splitbar').forEach((bar, i) => timerEffect(bar, 'split',
    [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 270, 50 + i * 52));
  result.querySelectorAll('.pb').forEach((badge, i) => timerEffect(badge, 'best', [
    { transform: 'scale(.76)' }, { transform: 'scale(1.06)', offset: .57 }, { transform: 'none' },
  ], 350, 80 + i * 60));
  if (celebration.solve.pen !== 'DNF') confetti(celebration.pb ? 'big' : celebration.avgs.length ? 'medium' : 'small', celebration);
}

// ---- confetti in the cube's colours (skipped when the device asks for reduced motion)
function confetti(size, celebration) {
  const clock = document.getElementById('tm-clock'); if (!clock) return;
  const r = clock.getBoundingClientRect(), ox = r.left + r.width / 2, oy = r.top + r.height / 2;
  const cv = document.createElement('canvas'); cv.className = 'confetti'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
  const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  const cs = getComputedStyle(document.documentElement), cols = ['--cY', '--cW', '--cG', '--cB', '--cR', '--cO'].map(v => cs.getPropertyValue(v).trim());
  // Time-based (not per-frame) so it runs at the same speed on 60 Hz and 120 Hz screens.
  // Units: px per 1/60 s. Pieces burst up, then drift down like paper with air drag and a sideways sway.
  const n = { small: 54, medium: 170, big: 280 }[size], life = { small: 1650, medium: 4400, big: 5500 }[size];
  // Two bursts beside the digits. Narrow screens send the paper higher.
  const offset = Math.min(r.width / 2 + 6, ox - 32, innerWidth - ox - 32);
  const spread = Math.min(1, innerWidth / 880);
  const P = Array.from({ length: n }, (_, i) => {
    const side = i % 2 ? 1 : -1, a = (Math.random() - .16) * 1.4 * spread;
    const v = 5 + Math.random() * (size === 'big' ? 7 : 5);
    return { x: ox + side * (offset + Math.random() * 48 * spread), y: oy - r.height * Math.random() * .4,
      vx: side * Math.sin(a) * v, vy: -Math.cos(a) * v, s: 4 + Math.random() * 5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.12,
      ph: Math.random() * 6.28, sw: 0.6 + Math.random() * 0.9, fall: 1.2 + Math.random() * 1.3, c: cols[Math.floor(Math.random() * cols.length)] }; });
  const t0 = performance.now(); let last = t0;
  const frame = now => {
    if (TM.celebrate !== celebration || !TM.showResult || TM.hold || TM.armInsp ||
        !timerActive() || reducedTimerMotion.matches || document.querySelector('.backdrop:not([hidden])')) {
      cv.remove();
      return;
    }
    const t = now - t0, dt = Math.min(3, (now - last) / 16.67); last = now; ctx.clearRect(0, 0, innerWidth, innerHeight);
    const alpha = t < life * 0.65 ? 1 : Math.max(0, 1 - (t - life * 0.65) / (life * 0.35));
    for (const p of P) {
      p.vy += 0.14 * dt; if (p.vy > p.fall) p.vy += (p.fall - p.vy) * 0.08 * dt;   // gravity, capped at a slow terminal speed
      p.vx *= Math.pow(0.975, dt);
      p.x += (p.vx + Math.sin(p.ph + t / 380) * p.sw * (p.vy > 0 ? 1 : 0)) * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const flip = Math.abs(Math.cos(p.ph + t / 260));   // paper tumbling
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s * 0.35 * flip, p.s, p.s * 0.7 * flip + 0.5); ctx.restore(); }
    if (t < life) requestAnimationFrame(frame); else cv.remove();
  };
  requestAnimationFrame(frame);
}

// ---- session and sidebar controls
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.side === 'toggle') { TM.sideOpen = !TM.sideOpen; timerUpdate(); return; }
  if (t.dataset.stats || t.dataset.page != null) {
    if (t.dataset.stats) TM.statsGuided = t.dataset.stats === 'guided';
    TM.page = Number(t.dataset.page || 0); TM.clearArm = false; timerUpdate();
    const focus = t.dataset.stats ? '.stats-modes .on' : '.history-pages button:not(:disabled)';
    document.querySelector(focus)?.focus({ preventScroll: true });
    return;
  }
  const a = t.dataset.sess; if (!a) { if (!t.dataset.tm && TM.sessDel) { TM.sessDel = false; } return; }
  if (a === 'new' || a === 'rename') { TM.sessDraft = null; TM.sessEdit = a; TM.sessDel = false; timerUpdate(); const i = document.getElementById('sess-name'); if (i) { i.focus(); i.select(); } return; }
  if (a === 'cancel') { TM.sessDraft = null; TM.sessEdit = null; timerUpdate(); return; }
  if (a === 'delete') {
    if (!TM.sessDel) { TM.sessDel = true; timerUpdate(); return; }
    const gone = curSess(); SESS.list = SESS.list.filter(s => s !== gone); TM.sessDel = false; TM.sessEdit = null; switchSession(SESS.list[SESS.list.length - 1].id, true); toast('Deleted ' + gone.name); timerUpdate();
  }
});
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-sessform]'); if (!f) return; e.preventDefault();
  const name = (document.getElementById('sess-name').value || '').trim() || 'Session ' + (SESS.list.length + 1);
  if (f.dataset.sessform === 'new') { const id = 's' + Date.now().toString(36); SESS.list.push({ id, name, solves: [] }); switchSession(id); toast('Started ' + name); }
  else { curSess().name = name; saveSolves(null); }
  TM.sessDraft = null; TM.sessEdit = null; timerUpdate();
});
document.addEventListener('change', e => { if (e.target.id === 'tm-sess') { switchSession(e.target.value); timerUpdate(); } });

