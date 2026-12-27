// ---------- Case page: live cube, tracked setup, algorithm options, detection of the alg you used ----------
const ls = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
const lsSet = (k, v) => { historyStore.preference(k, JSON.stringify(v)); };
let MYALG = ls('cfop-lab-myalg', {}), ALGT = ls('cfop-lab-algtimes', {}), CUSTOM = ls('cfop-lab-customalgs', {});
// F2L practice: yellow on top, so the white cross (the cube's own U face) is at the bottom
const F2L_BOTTOM = 'U', YELLOW_FACE = 'D';
// Finished an OLL / PLL attempt? Judged with the last layer on the top face (a cube face): solved, or only a turn
// of that top layer away; for OLL, that top layer all one colour. Any other side looking "nearly solved" doesn't count.
const TO_TOP = { U: '', D: 'x2', F: 'x', B: "x'", R: "z'", L: 'z' };
function finishedFor(kind, st, top) {
  if (Detect.isSolved(st)) return true;
  if (!top) return false; // no case seen yet, so nothing to finish
  if ([top, top + "'", top + '2'].some(m => Detect.isSolved(Cube.apply(Cube.clone(st), m)))) return true;
  if (kind !== 'oll') return false;
  const o = TO_TOP[top] ? Cube.apply(Cube.clone(st), TO_TOP[top]) : st;
  if (!Cube.f2lSolved(o)) return false;
  const c = Cube.at(o, [0, 1, 0], [0, 1, 0]).c;
  return o.filter(s => s.p[1] === 1 && s.n[1] === 1).every(s => s.c === c);
}
const kindOf = c => c.id.startsWith('OLL') ? 'oll' : c.id.startsWith('F2L') ? 'f2l' : c.id.startsWith('EO') ? 'eo' : 'pll';
const caseName = c => kindOf(c) === 'pll' ? c.id + ' perm' : kindOf(c) === 'f2l' ? 'F2L ' + c.n : kindOf(c) === 'eo' ? c.name + ' (2-look edges)' : 'OLL ' + c.n + (c.nick ? ' · ' + c.nick : '');
const findCase = id => [...PLL, ...OLL, ...(typeof F2LC !== 'undefined' ? F2LC : []), ...(typeof EOC !== 'undefined' ? EOC : [])].find(c => c.id === id);
// is case c on the cube right now (at any angle)? returns the face holding the last layer
function caseHere(c, st) {
  if (kindOf(c) === 'f2l') { const d = F2L.detect(st, F2L_BOTTOM); return d && d.case === c ? { top: d.top } : null; }
  if (kindOf(c) === 'eo') { const e = EO.read(st, F2L_BOTTOM); return e && e.pattern === c.key ? { top: e.top } : null; }
  const d = Detect.detect(st); return d.stage === kindOf(c) && d.case === c ? { top: d.topColour } : null;
}
function caseDone(c, st) {
  const k = kindOf(c); if (k === 'f2l') return F2L.done(st, F2L_BOTTOM);
  if (k === 'eo') { const e = EO.read(st, F2L_BOTTOM); return !!e && e.pattern === 'cross'; }
  return finishedFor(k, st, CM && CM.top || YELLOW_FACE);
}
function optionsFor(c) {
  const base = (typeof ALG_OPTIONS !== 'undefined' && ALG_OPTIONS[c.id]) || [c.alg];
  return [...base, ...(CUSTOM[c.id] || []).filter(a => !base.includes(a))];
}
function myAlg(c) { try { const m = MYALG[c.id]; return m && optionsFor(c).includes(m) ? m : c.alg; } catch (e) { return c.alg; } /* first paint runs before this file loads */ }
function recordAlgTime(c, alg, ms) {
  const k = AlgMatch.sameKey(alg); const e = ((ALGT[c.id] ??= {})[k] ??= []); e.push(Math.round(ms)); if (e.length > 50) e.shift(); lsSet('cfop-lab-algtimes', ALGT);
}
function algStats(c, alg) {
  const e = (ALGT[c.id] || {})[AlgMatch.sameKey(alg)] || []; if (!e.length) return null;
  const l5 = e.slice(-5); return { n: e.length, best: Math.min(...e), avg: l5.reduce((a, b) => a + b, 0) / l5.length };
}
// which option did a set of turns use? top = cube face holding the last layer
function detectAlg(c, moves, top) {
  const opts = optionsFor(c), r = AlgMatch.match(moves, top, opts);
  if (!r) return null;
  return { ...r, alg: (r.exact || r.close) ? opts[r.index] : null, user: r.user.join(' ') };
}

// ---- generic tracker for a sequence of turns (setup moves); same rules as the timer's scramble tracker
function makeTracker(alg) { const p = alg.split(' ').filter(Boolean).map(t => ({ f: t[0], a: t.endsWith('2') ? 2 : t.endsWith("'") ? 3 : 1 })); return { all: alg, pending: p, done: 0, total: p.length }; }
function trackSeq(tr, m) {
  const f = m[0], a = m.endsWith("'") ? 3 : 1, p = tr.pending; let k = -1;
  if (p[0] && p[0].f === f) k = 0;
  else if (p[0] && p[1] && p[1].f === f && OPP[p[0].f] === f && !p[0].fix) k = 1;
  if (k >= 0) { p[k].a = (p[k].a - a + 4) % 4; if (!p[k].a) { const fx = p[k].fix; p.splice(k, 1); if (!fx) tr.done++; } }
  else p.unshift({ f, a: (4 - a) % 4, fix: true });
}
function correctionHint(count) {
  if (!count) return '';
  return `<p class="hint fixhint">Off track. Do the ${count === 1 ? 'move in the <b>dashed box</b>' : 'moves in <b>dashed boxes</b>'} to get back.</p>`;
}
function trackerHTML(tr, letters = LET) {
  const colour = moveColours(letters);
  const tile = (g, state) => `<span class="mv ${state}"${state === 'cur' ? ' aria-current="step"' : ''}${colour(g.f)}>${esc(gName(g))}</span>`;
  const fixes = tr.pending.filter(g => g.fix), rest = tr.pending.filter(g => !g.fix);
  const original = toGroups(tr.all), past = original.slice(0, tr.done);
  // Opposite turns commute. If the second was done first, mark that face
  // complete instead of showing the still-pending face twice.
  if (past.length && rest[0] && past.at(-1).f === rest[0].f && original[tr.done]?.f === OPP[rest[0].f]) {
    past[past.length - 1] = original[tr.done];
  }
  const upcoming = rest.map((g, i) => tile(g, i === 0 && !fixes.length ? 'cur' : ''));
  return `<div class="scr live">${past.map(g => tile(g, 'done')).join('')}${fixes.map(g => tile(g, 'fix')).join('')}${upcoming.join('')}</div>${correctionHint(fixes.length)}`;
}

// ---- live alg tracking while you execute the case: every option is followed from every holding angle,
// and the one your turns fit best is shown with its moves lighting up (like the scramble tracker)
const ROT_RE = /^[xyz]/;
const algRotations = alg => alg.split(' ').filter(t => ROT_RE.test(t)).length;
function cmLiveStart() {
  const opts = optionsFor(CM.c), maps = AlgMatch.MAPS[CM.top] || [];
  CM.lt = [];
  opts.forEach((alg, i) => {
    const fo = faceOnly(alg).split(' ').filter(Boolean); let a = 0; while (a < fo.length && fo[a][0] === 'U') a++;
    let b = fo.length; while (b > a && fo[b - 1][0] === 'U') b--;
    const toks = alg.split(' ').filter(Boolean), pre = toks.map((_, k) => faceOnly(toks.slice(0, k + 1).join(' ')).split(' ').filter(Boolean).length);
    maps.forEach(map => CM.lt.push({ i, alg, toks, pre, map, lead: a, tr: makeTracker(fo.slice(a, b).join(' ')), started: false, off: 0 }));
  });
}
function cmLiveMove(m) {
  if (!CM.lt) return;
  for (const k of CM.lt) {
    const t = k.map[m[0]] + m.slice(1);
    if (t[0] === 'U' && (!k.started || !k.tr.pending.length)) continue; // top-layer adjustment before or after the alg
    k.started = true; trackSeq(k.tr, t); if (k.tr.pending.some(g => g.fix)) k.off++;
  }
}
function cmLiveBest() {
  if (!CM.lt || !CM.lt.length) return null;
  const mine = optionsFor(CM.c).indexOf(myAlg(CM.c)), fx = k => k.tr.pending.filter(g => g.fix).length;
  return CM.lt.slice().sort((a, b) => fx(a) - fx(b) || a.off - b.off || b.tr.done - a.tr.done || (b.i === mine) - (a.i === mine) || a.i - b.i)[0];
}
function cmLiveHTML() {
  const k = cmLiveBest(); if (!k) return '';
  const fixes = k.tr.pending.filter(g => g.fix), complete = !k.tr.pending.length, done = k.lead + k.tr.done;
  // an alg token is done once its face turns are done (a rotation once the turn after it is done)
  const isDone = j => complete || (k.pre[j] <= done && (k.pre[j] > (j ? k.pre[j - 1] : 0) ? true : k.pre[j] < done));
  let cur = -1;
  const colours = frameColours(k.map), colour = moveColours(colours);
  const toks = k.toks.map((t, j) => {
    const d = isDone(j);
    if (!d && cur < 0) cur = j;
    const active = j === cur && !fixes.length;
    return `<span class="mv ${d ? 'done' : active ? 'cur' : ''}${ROT_RE.test(t) ? ' rot' : ''}"${active ? ' aria-current="step"' : ''}${colour(t)}>${esc(t)}</span>`;
  });
  // name the fix-up turns the way the cube is held at this point of the alg
  const frame = faceOnlyFrame(k.toks.slice(0, Math.max(0, cur < 0 ? k.toks.length : cur)).join(' ')), back = {}; for (const [pos, f] of Object.entries(frame)) back[f] = pos;
  const fixColour = moveColours(colours);
  const fixHTML = fixes.map(g => `<span class="mv fix"${fixColour(g.f)}>${esc(gName({ ...g, f: back[g.f] || g.f }))}</span>`).join('');
  const nOpts = optionsFor(CM.c).length;
  return `<p class="hint lt-h">${k.started ? `Following ${nOpts > 1 ? `option ${k.i + 1}` : 'the algorithm'}${k.i === optionsFor(CM.c).indexOf(myAlg(CM.c)) ? ' (your alg)' : ''}` : `Your alg${nOpts > 1 ? ' (any option is recognised)' : ''}`}</p>
    <div class="scr live">${fixes.length ? (() => { const at = cur < 0 ? toks.length : cur; return toks.slice(0, at).join('') + fixHTML + toks.slice(at).join(''); })() : toks.join('')}</div>${correctionHint(fixes.length)}`;
}
function cmReady(top, now) {
  CM.phase = 'ready'; CM.top = top; cmLiveStart();
  CM.rot = typeof G !== 'undefined' && G.q && (now || performance.now()) - G.tLast < 2000 ? Rot.start(G.q, now || performance.now()) : null;
}

// ---- case page state
let CM = null; // { c, phase, tr, setup, moves, times, t0, result, idle }
function cmSetup() {
  const c = CM.c, auf = ['', 'U', 'U2', "U'"][Math.floor(Math.random() * 4)];
  CM.setup = (SETUP[c.id] + (auf ? ' ' + auf : '')).trim(); CM.tr = makeTracker(CM.setup);
  const here = caseHere(c, SM.st);
  const startOk = kindOf(c) === 'f2l' ? F2L.done(SM.st, F2L_BOTTOM) : kindOf(c) === 'eo' ? caseDone(c, SM.st) : Detect.isSolved(SM.st);
  CM.phase = SM.conn !== 'connected' ? 'offline' : startOk ? 'setup' : here ? 'ready' : 'needSolved';
  CM.moves = []; CM.times = []; CM.preAuf = []; CM.lt = null; CM.rot = null;
  if (CM.phase === 'ready') cmReady(here.top);
}
function openCase(id) {
  Replay.pause();
  const c = findCase(id); if (!c) return;
  CM = { c, result: null, source: document.activeElement }; cmSetup();
  let el = document.getElementById('cm-modal');
  if (!el) { el = document.createElement('div'); el.id = 'cm-modal'; el.className = 'backdrop'; document.body.appendChild(el); }
  Dialogs.show(el, () => { if (!Walkthrough.close()) closeCase(); });
  cmRender(true);
}
function closeCase() {
  if (!CM) return;
  const { source, c } = CM;
  clearTimeout(CM.idle); Walkthrough.destroy();
  CM = null;
  const el = $('#cm-modal');
  Dialogs.hide(el, false);
  rerenderIfList();
  const trigger = source?.isConnected ? source :
    source?.id === 'case-search' ? $('#case-search') : $(`[data-case-open="${CSS.escape(c.id)}"]`) || $('#case-search');
  trigger?.focus({ preventScroll: true });
}
window.addEventListener('hashchange', () => { if (CM) closeCase(); });
function rerenderIfList() { const v = $('#main').dataset.v; if (v === 'pll' || v === 'oll' || v === 'f2l') rerender(); }
function cmPracticeHTML() {
  const c = CM.c, k = kindOf(c), r = CM.result;
  let body = '';
  if (CM.phase === 'offline') body = '<a class="practice-link" href="#smart" data-cm="close">Connect a cube to practise</a>';
  else if (CM.phase === 'needSolved') {
    const d = Detect.detect(SM.st), fix = d.stage === 'auf' ? ['U', "U'", 'U2', 'D', "D'", 'D2', 'R', "R'", 'R2', 'L', "L'", 'L2', 'F', "F'", 'F2', 'B', "B'", 'B2'].find(m => Detect.isSolved(Cube.apply(Cube.clone(SM.st), m))) : null;
    body = k === 'eo' ? `<p class="step">Solve the first two layers and orient the top edges</p><p class="hint">Edge setups start from a yellow cross on top; the corners can be anything. Or do D4 if the cube is solved.</p>` : k === 'f2l' ? `<p class="step">Solve the first two layers</p><p class="hint">F2L setups start from the cross and all four pairs solved. Or do D4 if the cube is solved.</p>` : fix ? `<p class="step">Finish with one turn</p><p class="hint">Turn <code>${moveText(fix, frameColours())}</code> to solve the cube, and the next setup appears.</p>`
      : `<p class="step">Solve the cube first</p><p class="hint">Or do D4 if it's already solved.</p>`;
  }
  else if (CM.phase === 'setup') body = `<p class="step">Set up the case</p>${trackerHTML(CM.tr)}<p class="hint">Hold <b>yellow on top</b> and <b>green facing you</b>, starting from solved.</p>`;
  else if (CM.phase === 'ready') body = `<p class="step go">Case ready. Go!</p>${cmLiveHTML()}`;
  else if (CM.phase === 'running') body = `<p class="step go">Timing…</p>${cmLiveHTML()}<div class="row left lt-actions"><button class="ghost small" data-cm="restart">Start over</button></div>`;
  else if (CM.phase === 'lost') body = `<p class="step">That didn't finish the ${k.toUpperCase()}</p><p class="hint">Solve the cube and the setup appears again.</p>`;
  const rotNote = !r || r.rot == null ? '' : (() => { const exp = r.det && r.det.alg ? algRotations(r.det.alg) : null, extra = exp == null ? 0 : r.rot - exp;
    return `<p class="rotnote">${r.rot} rotation${r.rot === 1 ? '' : 's'}${r.rot ? ` (${r.rotList.join(', ')})` : ''}${exp == null ? '' : extra > 0 ? ` · ${extra} more than the alg needs${exp ? ` (it has ${exp})` : ''}` : exp && r.rot === exp ? ' · same as the alg' : ''}</p>`; })();
  const res = r ? `<div class="result ${r.ok ? 'ok' : 'bad'}"><b>${r.ok ? fmtT(r.ms) : 'Not solved'}</b>${rotNote}
      ${r.det && r.det.alg ? `<p>You used ${r.det.exact ? '' : 'something close to '}<b>option ${optionsFor(c).indexOf(r.det.alg) + 1}</b>${r.det.alg === myAlg(c) ? ' (your alg)' : ''}.</p>`
      : r.det ? `<p>That's not one of the listed algorithms. As the cube saw it: <code>${moveText(r.det.user, frameColours(r.det.map))}</code></p><button class="ghost small" data-cm="addalg">Add it as an option</button>` : ''}
    </div>` : '';
  return res + body;
}
function watchAlg(i) {
  return `<button class="watch-alg" data-cm="watch" data-i="${i}" aria-label="View moves for option ${i + 1}">${uiIcon('play')} View moves</button>`;
}
function compareAlgs(c, opts) {
  const keys = opts.map(a => AlgMatch.sameKey(a));
  return `<div class="cm-metrics">
    <table aria-label="Compare algorithms">
      <thead><tr><th>Option</th><th>Turns</th><th>Rotations</th><th>Uses</th><th>Mean</th><th>Best</th></tr></thead>
      <tbody>${opts.map((a, i) => {
        const s = algStats(c, a), mine = a === myAlg(c);
        return `<tr class="${mine ? 'mine' : ''}">
          <th scope="row"><button data-cm="watch" data-i="${i}" aria-label="View moves for option ${i + 1}">${uiIcon('play')} ${i + 1}${mine ? ' ✓' : ''}</button></th>
          <td>${faceOnly(a).split(' ').length}</td><td>${algRotations(a)}</td>
          <td>${s?.n || 0}</td><td>${s ? fmtT(s.avg) : '—'}</td><td>${s ? fmtT(s.best) : '—'}</td>
        </tr>`;
      }).join('')}</tbody>
    </table>
    <p class="hint">✓ marks your algorithm. Turns count outer face moves. The mean uses up to five recent times.${new Set(keys).size < keys.length ? ' Options with identical turns share times.' : ''}</p>
  </div>`;
}
function cmRender(focus) {
  const el = document.getElementById('cm-modal'); if (!el || !CM) return;
  const was = el.contains(document.activeElement) ? document.activeElement : null;
  Walkthrough.destroy();
  const c = CM.c, k = kindOf(c), opts = optionsFor(c), mine = myAlg(c), lastAlg = CM.result && CM.result.det && CM.result.det.alg;
  const tip = k === 'pll' || k === 'eo' ? c.tip : k === 'f2l' ? F2L_GROUP_TIPS[c.group] : OLL_GROUP_TIPS[c.group];
  const recognition = `<div class="case-notes">
    ${tip ? `<p class="tip cm-tip"><b>Recognition</b>${esc(tip)}</p>` : ''}
    ${c.ft ? `<p class="tip cm-tip"><b>Finger tricks${opts.length>1 ? ' · Option 1' : ''}</b>${esc(c.ft)}</p>` : ''}
    ${c.sides ? `<dl class="sides">${Object.entries(c.sides).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}
    </div>`;
  const offline = SM.conn !== 'connected';
  el.innerHTML = `<div class="modal sv cm ${offline ? 'cm-off' : ''}" role="dialog" aria-modal="true" aria-labelledby="cm-h">
    <div class="sv-head"><div><h2 id="cm-h">${esc(caseName(c))}</h2><p class="muted">${esc(c.group)}${c.twoLook ? ' · in 2-look' : ''}</p></div>
      <div class="row">${statusBtn(c.id)}<button class="modalx static" data-cm="close" aria-label="Close">×</button></div></div>
    <section id="cm-demo" aria-label="Algorithm demonstration" hidden></section>
    <div class="cm-top">
      <div class="cm-cube">${SM.conn === 'connected' ? cubeSlot('cm', 'Your cube') : ''}${k === 'f2l' ? isoSVG(c.st, f2lColor) : k === 'eo' ? eoSVG(c) : topSVG(c.tl, k === 'pll' ? 'pll' : 'oll', k === 'pll' ? c.arrows : null)}</div>
      <div class="case-coach">${offline ? recognition : ''}<div class="cm-prac" id="cm-prac">${cmPracticeHTML()}</div></div>
    </div>
    ${offline ? '' : recognition}
    <div class="cm-algh"><h3 class="sv-h3">Algorithms</h3>${helpMenu([['algs', 'Choosing an algorithm'], ['casepage', 'Practising a case']])}${opts.length > 1 ? `<button class="compare-algs" data-cm="compare" aria-pressed="${!!CM.compare}">${uiIcon('compare')} ${CM.compare ? 'Show moves' : 'Compare'}</button>` : ''}</div>
    ${CM.compare && opts.length > 1 ? compareAlgs(c, opts) : ''}
    <div class="cm-algs">${opts.map((a, i) => { const s = algStats(c, a), isMine = a === mine, custom = (CUSTOM[c.id] || []).includes(a);
      return `<div class="cm-alg ${isMine ? 'mine' : ''} ${a === lastAlg ? 'used' : ''}">
        <div class="cm-alg-h"><span class="cm-n">${i + 1}</span>${isMine ? '<span class="tag">My alg</span>' : `<button class="ghost small" data-cm="mine" data-i="${i}">Use this one</button>`}${a === lastAlg ? '<span class="tag ok">Just used</span>' : ''}${custom ? `<button class="linkbtn" data-cm="delalg" data-i="${i}">Remove</button>` : ''}</div>
        <div class="alg"><code>${fmtAlg(a)}</code>${copyBtn(a)}</div>
        <div class="cm-foot"><p class="cm-meta">${faceOnly(a).split(' ').length} turns${algRotations(a) ? ` · ${algRotations(a)} rotation${algRotations(a) > 1 ? 's' : ''}` : ''}${s ? ` · used ${s.n}× · best ${fmtT(s.best)} · avg ${fmtT(s.avg)}` : ''}</p>${watchAlg(i)}</div></div>`; }).join('')}</div>
  </div>`;
  if (focus) $('[data-cm=close]', el)?.focus({ preventScroll:true });
  else if (was) {
    const i = was.dataset.i, a = was.dataset.cm;
    const dest = i != null ? $(`[data-cm="watch"][data-i="${i}"]`, el) :
      was.dataset.id ? $('.status', el) : a ? $(`[data-cm="${a}"]`, el) : null;
    (dest || $('[data-cm=close]', el))?.focus({ preventScroll:true });
  }
}
function cmUpdate() { if (!CM) return; const p = document.getElementById('cm-prac'); if (p) p.innerHTML = cmPracticeHTML(); }

// ---- cube events for the case page
function cmOnMove(m, now) {
  if (!CM || SM.sync || CM.phase === 'offline') return;
  Walkthrough.close();
  const c = CM.c, k = kindOf(c);
  // setups are written for yellow on top, green in front (white cross on the bottom): translate the cube's own turns into that view
  if (CM.phase === 'setup') { trackSeq(CM.tr, PHYS[m[0]] + m.slice(1)); }
  const here = caseHere(c, SM.st), solved = k === 'f2l' ? F2L.done(SM.st, F2L_BOTTOM) : k === 'eo' ? caseDone(c, SM.st) : Detect.isSolved(SM.st);
  if (CM.phase === 'setup' || CM.phase === 'needSolved' || CM.phase === 'lost') {
    if (here) { cmReady(here.top, now); cmUpdate(); return; }
    if (CM.phase !== 'setup' && solved) { cmSetup(); }
    else if (CM.phase === 'setup' && !CM.tr.pending.length) CM.phase = 'needSolved';
    return;
  }
  if (CM.rot) Rot.tick(CM.rot, now);
  if (CM.phase === 'ready') {
    if (here) { CM.preAuf = (CM.preAuf || []).concat(m); cmLiveMove(m); return; } // top-layer adjustment before starting
    CM.phase = 'running'; CM.t0 = now; CM.moves = (CM.preAuf || []).slice(); CM.preAuf = [];
  }
  if (CM.phase === 'running') {
    CM.moves.push(m); CM.lastT = now; cmLiveMove(m);
    const done = caseDone(c, SM.st);
    clearTimeout(CM.idle);
    if (!done && here && CM.moves.length > 1) { const rot = CM.rot; cmReady(here.top, now); if (rot) CM.rot = rot; return; } // turned back to the start: begin again
    if (done) {
      const ms = now - CM.t0, det = detectAlg(c, CM.moves, CM.top);
      CM.result = { ok: true, ms, det };
      if (CM.rot) { const L = Rot.label(CM.rot.list, AlgMatch.OPPF[CM.top] || F2L_BOTTOM); CM.result.rot = L.length; CM.result.rotList = L.map(x => x.a); }
      CM.rot = null;
      if (det && det.alg) recordAlgTime(c, det.alg, ms);
      if (getS(c.id) === 0) setS(c.id, 1);
      // PLL leaves the cube solved (or one turn away); OLL needs the cube solved again
      if (solved) cmSetup(); else CM.phase = 'needSolved';
      cmRender();
    }
  }
}
function cmAfterSolvedMark() { if (CM && CM.phase !== 'offline') { clearTimeout(CM.idle); cmSetup(); cmUpdate(); } }

document.addEventListener('click', e => {
  const t = e.target.closest('button, a'); if (!t) { if (e.target.id === 'cm-modal') closeCase(); return; }
  if (t.dataset.caseOpen) { openCase(t.dataset.caseOpen); return; }
  if (t.dataset.id && CM) { setTimeout(() => cmRender(), 0); return; }
  const a = t.dataset.cm; if (!a || !CM) return;
  const c = CM.c, opts = optionsFor(c);
  if (a === 'close') { closeCase(); return; }
  if (a === 'compare') { CM.compare = !CM.compare; cmRender(); return; }
  if (a === 'watch') { Walkthrough.open(+t.dataset.i); return; }
  if (a === 'restart') { clearTimeout(CM.idle); CM.result = null; cmSetup(); cmUpdate(); return; }
  if (a === 'mine') { MYALG[c.id] = opts[+t.dataset.i]; lsSet('cfop-lab-myalg', MYALG); cmRender(); }
  if (a === 'addalg' && CM.result && CM.result.det) { (CUSTOM[c.id] ??= []).push(CM.result.det.user); lsSet('cfop-lab-customalgs', CUSTOM); CM.result.det.alg = CM.result.det.user; recordAlgTime(c, CM.result.det.user, CM.result.ms); cmRender(); toast('Added to the options'); }
  if (a === 'delalg') { const alg = opts[+t.dataset.i]; CUSTOM[c.id] = (CUSTOM[c.id] || []).filter(x => x !== alg); if (MYALG[c.id] === alg) delete MYALG[c.id]; lsSet('cfop-lab-customalgs', CUSTOM); lsSet('cfop-lab-myalg', MYALG); cmRender(); }
});

CV_HOME.cm = () => HOME;
// From a timed solve: which OLL / PLL algorithm was used, and its execution time
function algUseFromSolve(s) {
  const R = reconstruct(s); if (!R || !R.ok) return {};
  const A = R.a, I = A.idx, top = AlgMatch.OPPF[A.bottom], out = {};
  const step = name => R.steps.find(st => st.name === name);
  if (I.oll >= 0 && A.ollCase && A.ollCase !== 'skip' && !A.twoLookOLL) { const c = findCase(A.ollCase); if (c) out.oll = { c, det: detectAlg(c, R.moves.slice(I.f2l, I.oll), top), exec: step('OLL') && step('OLL').exec }; }
  if (I.oll >= 0 && A.pllCase && A.pllCase !== 'skip' && !A.twoLookPLL) { const c = findCase(A.pllCase); if (c) out.pll = { c, det: detectAlg(c, R.moves.slice(I.oll, I.end), top), exec: step('PLL') && step('PLL').exec }; }
  return out;
}
function recordFromSolve(s) {
  try { const u = algUseFromSolve(s); for (const k of ['oll', 'pll']) if (u[k] && u[k].det && u[k].det.alg && u[k].exec) recordAlgTime(u[k].c, u[k].det.alg, u[k].exec); } catch (e) {}
}
