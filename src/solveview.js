// ---------- Analyse solve (reconstruction + step analysis) ----------
const CNAME = { U: 'yellow', D: 'white', F: 'green', B: 'blue', R: 'orange', L: 'red' }; // app colour letters -> names
const ROT24 = [];
for (const a of ['', 'x', 'x2', "x'", 'z', "z'"]) for (const b of ['', 'y', 'y2', "y'"]) ROT24.push((a + ' ' + b).trim());
const FACE_N = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };
// Choose a viewing frame: cross colour on the bottom, preferring green (else red/orange/blue) in front.
function solverFrame(cross) {
  let best = null;
  for (const r of ROT24) {
    const st = r ? Cube.apply(Cube.solved(), r) : Cube.solved();
    if (Cube.at(st, FACE_N.D, FACE_N.D).c !== cross) continue;
    const front = Cube.at(st, FACE_N.F, FACE_N.F).c, rank = ['F', 'L', 'R', 'B', 'U', 'D'].indexOf(front);
    if (!best || rank < best.rank) {
      const map = {}; for (const [pos, n] of Object.entries(FACE_N)) map[Cube.at(st, n, n).c] = pos; // cube face -> position in this view
      best = { r, rank, map, st };
    }
  }
  return best;
}
// Use names, not positions. A skipped stage must not shift subsequent colours.
function stageKey(name) {
  if (name.startsWith('Slot')) return 'f2l';
  if (name === 'Last layer') return 'pll';
  return name.toLowerCase();
}
// merge quarter turns into half-turn notation, relabelled into the solver's view
function notate(ms, map) {
  const out = [];
  for (const m of ms) {
    const f = map[m[0]], a = m.endsWith('2') ? 2 : m.endsWith("'") ? 3 : 1, last = out[out.length - 1];
    if (last && last.f === f) { last.a = (last.a + a) % 4; if (!last.a) out.pop(); } else out.push({ f, a });
  }
  return out.map(g => g.f + (g.a === 2 ? '2' : g.a === 3 ? "'" : ''));
}
function reconstruct(s, keepStates = false) {
  if (!s || !s.mv || !s.scr) return null;
  const moves = s.mv.split(' ').filter(Boolean), ts = s.ts || [];
  let st = Cube.apply(Cube.solved(), s.scr);
  const states = [Cube.clone(st)], times = [0];
  moves.forEach((m, i) => { Cube.apply(st, m); states.push(Cube.clone(st)); times.push(ts[i] || 0); });
  const a = Analyze.analyze(states, times, moves);
  if (!a.idx) return { a, moves, ok: false };
  const fr = solverFrame(a.bottom), I = a.idx, T = i => times[i];
  // which slot each pair filled (in the solver's view), in the order they were finished
  const slotKeys = [];
  for (const i of I.pairs) {
    const o = Cube.apply(Cube.clone(states[i]), fr.r || 'y y y y'), p = Cube.apply(Cube.clone(states[i - 1]), fr.r || 'y y y y');
    const now = Analyze.crossDone(o) ? Analyze.solvedSlots(o) : [], before = Analyze.crossDone(p) ? Analyze.solvedSlots(p) : [];
    slotKeys.push(now.find(k => !before.includes(k) && !slotKeys.includes(k)) || now.find(k => !slotKeys.includes(k)) || null);
  }
  const sideColour = pos => PHYS[Cube.at(fr.st, FACE_N[pos], FACE_N[pos]).c]; // app colour letter of a centre in this view
  const slotLabel = k => { if (!k) return []; const [x, z] = k.split(',').map(Number); return [z === 1 ? 'F' : 'B', x === 1 ? 'R' : 'L'].map(sideColour); };
  const bounds = [0, I.cross, ...I.pairs, ...(I.oll >= 0 ? [I.oll, I.end] : [I.end])];
  const names = ['Cross', ...I.pairs.map((_, k) => 'Slot ' + (k + 1)), ...(I.oll >= 0 ? ['OLL', 'PLL'] : ['Last layer'])];
  const steps = names.map((name, k) => {
    const a0 = bounds[k], a1 = bounds[k + 1], ms = moves.slice(a0, a1), first = a0 + 1;
    const startT = k === 0 ? 0 : T(a0), endT = T(a1), firstT = ms.length ? T(first) : endT;
    const recog = k === 0 ? null : firstT - startT, exec = endT - (k === 0 ? 0 : firstT), turns = notate(ms, fr.map);
    const isPair = k >= 1 && k <= I.pairs.length; let f2lCase = null; if (isPair) { try { f2lCase = F2L.caseForPair(states[a0], states[a1], a.bottom); } catch (e) {} }
    const rots = s.rot ? s.rot.filter(r => (k === 0 ? r.t >= 0 : r.t > startT) && (k === names.length - 1 || r.t <= endT)) : null;
    return { name, from: a0, to: a1, notation: turns, turns: turns.length, recog, exec, time: endT - startT, total: endT, slot: isPair ? slotLabel(slotKeys[k - 1]) : null, f2lCase, rots };
  });
  return { a, moves, steps, states: keepStates ? states : null, frame: fr, ok: true, crossColour: PHYS[a.bottom] };
}
function chip(c) {
  const mark = CB ? `<b style="color:${DARKST[c] ? '#fff' : '#15181d'}">${LET[c]}</b>` : c === 'F' ? '<i></i>' : '';
  return `<span class="cchip" role="img" aria-label="${CNAME[c]}" style="background:${COL[c]}" title="${CNAME[c]}">${mark}</span>`;
}
function manualSummary(s, idx) {
  const group = sessionGroups()[s.guided ? 'guided' : 'solo'];
  const through = group.solves.slice(0, group.indices.indexOf(idx) + 1);
  const previous = through.at(-2);
  const delta = previous ? solveTime(s) - solveTime(previous) : null;
  const change = !Number.isFinite(delta) ? '' : Math.abs(delta) < 5 ? 'Same time as the previous solve' :
    `${fmtS(Math.abs(delta))}s ${delta > 0 ? 'slower' : 'faster'} than the previous solve`;
  const avgs = [5,12].filter(n => through.length >= n);
  return `<div class="manual-summary">
    <p>Timed manually</p>
    <strong>${fmtS(solveTime(s))}${s.pen === 2000 ? '+' : ''}</strong>
    ${s.pen ? `<p>Before penalty <b>${fmtS(s.t)}</b></p>` : ''}
    ${change ? `<p>${change}</p>` : ''}
    ${avgs.length ? `<div>${avgs.map(n => `<span>ao${n} <b>${fmtS(avgOf(through,n))}</b></span>`).join('')}</div>` : ''}
  </div>`;
}
function solveNeighbour(idx, direction) {
  const guided = !!SOLVES[idx]?.guided;
  for (let i = idx + direction; SOLVES[i]; i += direction) {
    if (!!SOLVES[i].guided === guided) return i;
  }
  return -1;
}
function solveViewHTML(idx, R) {
  const s = SOLVES[idx]; if (!s) return '';
  const A = (R && R.a) || s.a, total = solveTime(s);
  const playable = Replay.available(s, R);
  const htm = R && R.ok ? R.steps.reduce((x, st) => x + st.turns, 0) : Number.isFinite(A?.htm) ? A.htm : null;
  const raw = s.t, tps = htm && raw ? (htm / (raw / 1000)).toFixed(2) : '–';
  const date = new Date(s.d), today = new Date();
  const dStr = date.toDateString() === today.toDateString() ? 'Today ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : date.toLocaleDateString();
  const head = `<div class="sv-head"><div><h2 id="sv-h">Solve ${idx + 1}</h2><p class="muted">${esc(dStr)}${s.guided ? ' · Guided' : ''}${s.cube ? ' · ' + esc(s.cube) : ''}</p></div>
      <div class="row"><button class="ghost small" data-sv="prev" ${solveNeighbour(idx, -1) >= 0 ? '' : 'disabled'} aria-label="Previous solve">‹</button><button class="ghost small" data-sv="next" ${solveNeighbour(idx, 1) >= 0 ? '' : 'disabled'} aria-label="Next solve">›</button><button class="modalx static" data-sv="close" aria-label="Close">×</button></div></div>
    ${s.manual ? manualSummary(s, idx) : `<div class="sv-stats"><div><span>Time</span><b>${s.pen === 'DNF' ? 'DNF' : fmtS(total) + (s.pen ? '+' : '')}</b></div><div><span>TPS</span><b>${tps}</b></div><div><span>Turns</span><b>${htm ?? '–'}</b></div>${s.rot ? `<div><span>Rotations</span><b>${s.rot.length}</b></div>` : ''}
      <div><span>Recognition</span><b>${R && R.ok ? Math.round(R.steps.slice(1).reduce((x, st) => x + (st.recog || 0), 0) / raw * 100) + '%' : '–'}</b></div><div><span>Cross</span><b>${R && R.ok ? chip(R.crossColour) + ' ' + CNAME[R.crossColour] : '–'}</b></div></div>`}
    ${Replay.markup(s, R)}
    ${s.scr ? `<div class="sv-scr"><span class="eyebrow">Scramble</span><code>${moveText(s.scr, frameColours())}</code><div class="row"><button class="ghost small" data-sv="copy">Copy</button><button class="ghost small" data-sv="use">Use this scramble</button></div></div>` : ''}
    <div class="row pen left"><span>Penalty</span>
      <button class="ghost small" data-sv="p2" aria-pressed="${s.pen === 2000}">+2</button>
      <button class="ghost small" data-sv="dnf" aria-pressed="${s.pen === 'DNF'}">DNF</button>
      <button class="ghost small" data-sv="del">Delete</button></div>`;
  if (s.manual) return head;
  if (!R || !R.ok) return head + `<p class="hint sv-note">${R ? "This solve couldn't be split into steps." : 'Step-by-step analysis is available for solves recorded with this version of the timer. Older solves only kept their summary.'}</p>` + (s.a ? `<div class="tm-card">${splitsHTML(s)}</div>` : '');
  const S = R.steps, sum = S.reduce((x, st) => x + st.time, 0) || 1;
  const timeline = `<div class="sv-tl" role="img" aria-label="Step times in seconds. ${S.map(st => st.name + ' ' + fmtS(st.time)).join(', ')}">${S.map(st => `<div class="sv-tseg" data-cfop="${stageKey(st.name)}" style="flex:${Math.max(st.time, 1)}" title="${st.name}: ${fmtS(st.time)}">
      ${st.recog ? `<i class="rec" style="flex:${st.recog}"></i>` : ''}<i class="exe" style="flex:${Math.max(st.exec, 1)}"></i><span>${st.name.replace('Slot ', 'S')}</span></div>`).join('')}</div>
    <p class="hint sv-legend"><span><i class="key rec"></i>Recognition (pause before the step)</span><span><i class="key exe"></i>Execution</span></p>`;
  let used = {}; try { used = algUseFromSolve(s); } catch (e) {}
  const algNote = u => !u || !u.det ? '' : u.det.alg ? ' · alg ' + (optionsFor(u.c).indexOf(u.det.alg) + 1) + (u.det.alg === myAlg(u.c) ? ' (yours)' : '') : ' · own alg';
  const caseOf = st => st.f2lCase ? (st.f2lCase === 'advanced' ? 'Advanced pair' : 'F2L ' + st.f2lCase.n) : st.name === 'OLL' ? (A.ollCase ? caseLabel(A.ollCase) + (A.twoLookOLL ? ' · 2-look' : algNote(used.oll)) : '') : st.name === 'PLL' ? (A.pllCase ? caseLabel(A.pllCase) + (A.twoLookPLL ? ' · 2-look' : algNote(used.pll)) : '') : '';
  function caseTag(st) {
    const name = caseOf(st);
    if (!name) return '';
    const id = st.f2lCase?.id || (st.name === 'OLL' ? A.ollCase : st.name === 'PLL' ? A.pllCase : null);
    return id && findCase(id) ? `<button data-case-open="${esc(id)}" class="tag case-tag">${esc(name)} ${uiIcon('next')}</button>` :
      `<span class="tag">${esc(name)}</span>`;
  }
  const recon = `<div class="sv-recon">${S.map((st, i) => `<div class="sv-step" data-cfop="${stageKey(st.name)}"><div class="sv-sh"><b>${st.slot ? st.slot.map(chip).join('') + ' ' : ''}${st.name}</b>${playable && st.to > st.from ? `<button class="in-link" data-replay-step="${i}" aria-label="Replay ${st.name}">Replay</button>` : ''}<span class="tnum">${fmtS(st.time)}</span>${caseTag(st)}${st.rots && st.rots.length ? `<span class="tag rot">${st.rots.length} rotation${st.rots.length > 1 ? 's' : ''}: ${st.rots.map(r => esc(r.a)).join(', ')}</span>` : ''}</div>
      <code>${moveText(st.notation.join(' ') || '(no turns)', frameColours(R.frame.map))}</code></div>`).join('')}</div>`;
  const recSum = S.slice(1).reduce((x, st) => x + (st.recog || 0), 0), exeSum = S.reduce((x, st) => x + st.exec, 0);
  const row = (label, f, totalCell) => `<tr><th scope="row">${label}</th>${S.map(f).join('')}<td class="tot">${totalCell}</td></tr>`;
  const table = `<div class="sv-tablewrap"><table class="sv-table"><thead><tr><th></th>${S.map(st => `<th scope="col">${st.slot ? st.slot.map(chip).join('') + '<br>' : ''}${st.name}${caseOf(st) ? `<br><small>${esc(caseOf(st))}</small>` : ''}</th>`).join('')}<th scope="col">Total</th></tr></thead><tbody>
      ${row('Recognition', st => `<td>${st.recog == null ? '–' : fmtS(st.recog)}</td>`, `${fmtS(recSum)} <small>(${Math.round(recSum / sum * 100)}%)</small>`)}
      ${row('Execution', st => `<td>${fmtS(st.exec)}</td>`, `${fmtS(exeSum)} <small>(${Math.round(exeSum / sum * 100)}%)</small>`)}
      ${row('Step time', st => `<td>${fmtS(st.time)}</td>`, fmtS(sum))}
      ${row('Total time', st => `<td>${fmtS(st.total)}</td>`, fmtS(sum))}
      ${row('Turns', st => `<td>${st.turns}</td>`, String(htm))}
      ${s.rot ? row('Rotations', st => `<td>${st.rots ? st.rots.length : '–'}</td>`, String(s.rot.length)) : ''}
      ${row('TPS', st => `<td>${st.time ? (st.turns / (st.time / 1000)).toFixed(2) : '–'}</td>`, tps)}
    </tbody></table></div>`;
  return head + `<h3 class="sv-h3">Timeline</h3>${timeline}<h3 class="sv-h3">Reconstruction</h3><p class="hint">${CNAME[R.crossColour][0].toUpperCase() + CNAME[R.crossColour].slice(1)} cross on the bottom, ${CNAME[PHYS[Cube.at(R.frame.st, FACE_N.F, FACE_N.F).c]]} in front. ${helpLink('analysis', 'About the reconstruction')}</p>${recon}<h3 class="sv-h3">Step analysis</h3>${table}<h3 class="sv-h3">AI coach</h3><div id="ai-box" aria-live="polite">${aiBoxHTML({ kind: "solve", obj: s, prompt: aiPrompt })}</div>`;
}
let SV = null;
function openSolve(idx) {
  if (!SOLVES[idx]) return;
  Replay.stop();
  SV = idx;
  let R = null;
  try { R = reconstruct(SOLVES[idx], true); } catch { /* Legacy or partial recording. */ }
  let el = document.getElementById('sv-modal');
  if (!el) { el = document.createElement('div'); el.id = 'sv-modal'; el.className = 'backdrop'; document.body.appendChild(el); }
  el.innerHTML = `<div class="modal sv ${SOLVES[idx].manual ? 'manual-detail' : ''}" role="dialog" aria-modal="true" aria-labelledby="sv-h">${solveViewHTML(idx, R)}</div>`;
  Dialogs.show(el, closeSolve);
  Replay.mount(el, SOLVES[idx], R);
  const c = el.querySelector('[data-sv=close]'); if (c) c.focus();
}
function closeSolve() { Replay.stop(); SV = null; Dialogs.hide($('#sv-modal')); }
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.open != null) { openSolve(+t.dataset.open); return; }
  if (!t.dataset.sv) { if (e.target.id === 'sv-modal') closeSolve(); return; }
  const a = t.dataset.sv, s = SOLVES[SV];
  if (a === 'close') return closeSolve();
  if (a === 'prev' || a === 'next') return openSolve(solveNeighbour(SV, a === 'prev' ? -1 : 1));
  if (a === 'copy') {
    const done = () => { t.textContent = 'Copied'; setTimeout(() => t.textContent = 'Copy', 1200); };
    const failed = () => toast('Copy unavailable. Select the scramble to copy it.');
    try { navigator.clipboard.writeText(s.scr).then(done, failed); } catch { failed(); }
    return;
  }
  if (a === 'use') { TM.showResult = false; TM.scramble = s.scr; startScramble(false); closeSolve(); location.hash = '#timer'; timerUpdate(); toast('Scramble loaded'); return; }
  if (a === 'p2') { s.pen = s.pen === 2000 ? 0 : 2000; }
  if (a === 'dnf') { s.pen = s.pen === 'DNF' ? 0 : 'DNF'; }
  if (a === 'del') { if (!t.dataset.confirm) { t.dataset.confirm = '1'; t.textContent = 'Confirm delete'; setTimeout(() => { delete t.dataset.confirm; t.textContent = 'Delete'; }, 4500); return; } SOLVES.splice(SV, 1); if (TM.last === s) TM.last = SOLVES[SOLVES.length - 1] || null; saveSolves(); closeSolve(); timerUpdate(); Insights.refresh(); return; }
  TM.celebrate = null; saveSolves(s); openSolve(SV); timerUpdate(); Insights.refresh();
});
document.addEventListener('click', e => { if (e.target && e.target.id === 'sv-modal') closeSolve(); });
window.addEventListener('hashchange', () => { if (SV != null || Replay.active()) closeSolve(); });
