const COL = { U: 'var(--cY)', D: 'var(--cW)', F: 'var(--cG)', B: 'var(--cB)', R: 'var(--cO)', L: 'var(--cR)' };
let CB = true;
try { const v = localStorage.getItem('cfop-lab-cb'); if (v !== null) CB = v === '1'; } catch (e) {}
document.documentElement.classList.toggle('cb', CB);
const LET = { U: 'Y', D: 'W', F: 'G', B: 'B', R: 'O', L: 'R' }, DARKST = { F: 1, B: 1, L: 1 };
const lab = (x, y, c, sz) => CB ? `<text x="${x}" y="${y}" font-size="${sz}" text-anchor="middle" dominant-baseline="central" style="font-family:'JetBrains Mono',ui-monospace,monospace;font-weight:700;pointer-events:none" fill="${DARKST[c] ? '#fff' : '#15181d'}">${LET[c]}</text>` : '';
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- status storage ----------
const STATUS = ['New', 'Learning', 'Learned'];
let store = {};
try { store = JSON.parse(localStorage.getItem('cfop-lab-v1') || '{}'); } catch (e) { store = {}; }
const getS = id => store[id] || 0;
function setS(id, v) { store[id] = v; try { localStorage.setItem('cfop-lab-v1', JSON.stringify(store)); } catch (e) {} }

// ---------- case data ----------
PLL.forEach(c => { c.st = Cube.caseOf(c.alg); c.tl = Cube.topLayer(c.st); c.arrows = pllArrows(c.st); c.tip = PLL_TIPS[c.id]; c.sides = sideDesc(c.tl); });
OLL.forEach(c => { c.st = Cube.caseOf(c.alg); c.tl = Cube.topLayer(c.st); });
F2L_CASES.forEach(c => { c.st = Cube.caseOf(c.alg); });

function pllArrows(st) {
  const tl = Cube.topLayer(st), pos = [];
  for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) {
    if (!x && !z) continue;
    const s = tl.U[z + 1][x + 1]; pos.push({ p: [x, z], h: [s.o[0], s.o[2]] });
  }
  const rot = ([x, z]) => [-z, x];
  let best = null;
  for (let k = 0; k < 4; k++) {
    const mv = pos.map(({ p, h }) => { let t = h; for (let i = 0; i < k; i++) t = rot(t); return { p, t }; })
      .filter(m => m.p[0] !== m.t[0] || m.p[1] !== m.t[1]);
    if (!best || mv.length < best.length) best = mv;
  }
  return best;
}
function sideDesc(tl) {
  const opp = { F: 'B', B: 'F', R: 'L', L: 'R' };
  const d = row => {
    const [a, b, c] = row.map(s => s.c);
    if (a === b && b === c) return 'Bar';
    if (a === c) return opp[a] === b ? 'Headlights · opp edge' : 'Headlights · adj edge';
    if (a === b) return '2-bar left';
    if (b === c) return '2-bar right';
    return opp[a] === c ? 'Opposite corners' : '—';
  };
  return { Front: d(tl.F), Right: d(tl.R), Back: d(tl.B), Left: d(tl.L) };
}

// ---------- drawing ----------
const rect = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.2" fill="${f}" stroke="var(--edge)" stroke-width=".6"/>`;
function topSVG(tl, mode, arrows) {
  const o = 16, st = 24, c = 22;
  const fill = s => mode === 'oll' ? (s.c === 'U' ? COL.U : s.c === 'X' ? 'var(--line)' : 'var(--off)') : COL[s.c];
  let r = `<rect x="1" y="1" width="100" height="100" rx="9" fill="var(--body)"/>`;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r += rect(o + j * st, o + i * st, c, c, mode === 'pll' ? COL.U : fill(tl.U[i][j]));
  for (let j = 0; j < 3; j++) {
    r += rect(o + j * st, 4, c, 9, fill(tl.B[2 - j]));
    r += rect(o + j * st, 89, c, 9, fill(tl.F[j]));
    r += rect(4, o + j * st, 9, c, fill(tl.L[j]));
    r += rect(89, o + j * st, 9, c, fill(tl.R[2 - j]));
    if (mode !== 'oll') {
      const m = o + j * st + c / 2;
      r += lab(m, 8.6, tl.B[2 - j].c, 7.5) + lab(m, 93.6, tl.F[j].c, 7.5) + lab(8.6, m, tl.L[j].c, 7.5) + lab(93.6, m, tl.R[2 - j].c, 7.5);
    }
  }
  if (arrows) {
    const ctr = ([x, z]) => [o + (x + 1) * st + c / 2, o + (z + 1) * st + c / 2];
    const done = new Set();
    for (const m of arrows) {
      const k = m.p + '>' + m.t;
      if (done.has(k)) continue;
      const back = arrows.find(n => n.p + '' === m.t + '' && n.t + '' === m.p + '');
      if (back) done.add(back.p + '>' + back.t);
      r += arrow(ctr(m.p), ctr(m.t), !!back);
    }
  }
  return `<svg viewBox="0 0 102 102" class="dia" role="img" aria-hidden="true">${r}</svg>`;
}
function arrow(a, b, both) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  const s = [a[0] + ux * 6, a[1] + uy * 6], e = [b[0] - ux * 6, b[1] - uy * 6];
  const head = (p, vx, vy) => `<polygon points="${p[0]},${p[1]} ${p[0] - vx * 6 - vy * 3.6},${p[1] - vy * 6 + vx * 3.6} ${p[0] - vx * 6 + vy * 3.6},${p[1] - vy * 6 - vx * 3.6}" fill="var(--arrow)"/>`;
  const ls = both ? [s[0] + ux * 5, s[1] + uy * 5] : s, le = [e[0] - ux * 5, e[1] - uy * 5];
  return `<line x1="${ls[0]}" y1="${ls[1]}" x2="${le[0]}" y2="${le[1]}" stroke="var(--arrow)" stroke-width="2.4" stroke-linecap="round"/>` + head(e, ux, uy) + (both ? head(s, -ux, -uy) : '');
}
function isoSVG(st, colorFn) {
  const P = v => [(v[0] - v[2]) * 0.866, (v[0] + v[2]) * 0.5 - v[1]];
  const TAN = { '0,1,0': [[1, 0, 0], [0, 0, 1]], '0,0,1': [[1, 0, 0], [0, 1, 0]], '1,0,0': [[0, 0, 1], [0, 1, 0]] };
  const quad = (c, u, v, k) => [[-k, -k], [k, -k], [k, k], [-k, k]].map(([a, b]) => P([c[0] + a * u[0] + b * v[0], c[1] + a * u[1] + b * v[1], c[2] + a * u[2] + b * v[2]]).map(n => n.toFixed(3)).join(',')).join(' ');
  let r = '';
  for (const key of Object.keys(TAN)) {
    const n = key.split(',').map(Number), [u, v] = TAN[key];
    r += `<polygon points="${quad(n.map(x => x * 1.5), u, v, 1.53)}" fill="var(--body)" stroke="var(--body)" stroke-width=".08" stroke-linejoin="round"/>`;
  }
  for (const s of st) {
    const key = s.n.join(','); if (!TAN[key]) continue;
    const [u, v] = TAN[key], c = s.p.map((x, i) => x + s.n[i] * 0.5);
    const f = colorFn(s);
    r += `<polygon points="${quad(c, u, v, 0.455)}" fill="${f}" stroke-linejoin="round"/>`;
    if (f !== 'var(--off)' && s.c !== 'U') { const q = P(c); r += lab(q[0].toFixed(3), q[1].toFixed(3), s.c, 0.46); }
  }
  return `<svg viewBox="-2.8 -3.2 5.6 6.4" class="iso" role="img" aria-hidden="true">${r}</svg>`;
}

// ---------- alg formatting ----------
const TRIG = [["R U R' U'", 'sexy'], ["R' F R F'", 'sledge'], ["U R U' R'", 'sexy']];
function fmtAlg(a) {
  let h = esc(a);
  for (const [t] of TRIG) h = h.split(esc(t)).join(`<span class="trig">${esc(t)}</span>`);
  return h;
}
function copyBtn(a) { return `<button class="copy" data-copy="${esc(a)}" aria-label="Copy algorithm">Copy</button>`; }

// ---------- views ----------
const views = { pll: renderPLL, oll: renderOLL, f2l: () => { try { return renderF2LCases(); } catch (e) { return ''; } }, train: renderTrain };
const filt = { pll: { g: 'All', s: -1 }, oll: { g: 'All', s: -1 } };

function chips(kind, groups) {
  const f = filt[kind];
  const g = ['All', ...groups].map(x => `<button class="chip ${f.g === x ? 'on' : ''}" data-g="${esc(x)}" data-k="${kind}">${esc(x)}</button>`).join('');
  const s = [['All', -1], ['New', 0], ['Learning', 1], ['Learned', 2]].map(([l, v]) => `<button class="seg ${f.s === v ? 'on' : ''}" data-s="${v}" data-k="${kind}">${l}</button>`).join('');
  return `<div class="filters"><div class="chiprow">${g}</div><div class="segs" role="group" aria-label="Filter by status">${s}</div></div>`;
}
function statusBtn(id) { const v = getS(id); return `<button class="status s${v}" data-id="${esc(id)}" title="Tap to change">${STATUS[v]}</button>`; }
function progress(list) { const n = list.filter(c => getS(c.id) === 2).length; return `<span class="prog"><b>${n}</b>/${list.length} learned</span>`; }

function renderPLL() {
  const groups = ['2-look', ...new Set(PLL.map(c => c.group))], f = filt.pll;
  const list = PLL.filter(c => (f.g === 'All' || c.group === f.g || (f.g === '2-look' && c.twoLook)) && (f.s < 0 || getS(c.id) === f.s));
  return `<section class="intro"><div><h1>PLL <span class="count">21 cases</span></h1>
    <p class="helprow">${helpLink('diagrams', 'Reading the diagrams')}${helpLink('order', 'What to learn first')}${helpLink('algs', 'Choosing your algorithm')}</p></div>${progress(PLL)}</section>
    ${chips('pll', groups)}
    ${algLiveHTML('pll')}
    <div class="grid">${list.map(c => `<article class="card" data-case="${esc(c.id)}">
      <div class="cardhead"><h3><button class="title-btn" data-case-open="${esc(c.id)}">${c.id}</button>${c.twoLook ? ' <span class="tl">2-look</span>' : ''}</h3>${statusBtn(c.id)}</div>
      <div class="cardbody"><button class="dia-btn" data-case-open="${esc(c.id)}" aria-label="Open ${esc(c.id)} perm">${topSVG(c.tl, 'pll', c.arrows)}</button>
        <div class="txt"><div class="alg"><code>${fmtAlg(myAlg(c))}</code>${copyBtn(myAlg(c))}</div>
        ${altLine(c)}
        <p class="tip">${esc(c.tip)}</p></div></div>
      <dl class="sides">${Object.entries(c.sides).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    </article>`).join('') || empty()}</div>`;
}
function renderOLL() {
  const groups = ['2-look', ...new Set(OLL.map(c => c.group))], f = filt.oll;
  const list = OLL.filter(c => (f.g === 'All' || c.group === f.g || (f.g === '2-look' && c.twoLook)) && (f.s < 0 || getS(c.id) === f.s));
  const byG = {};
  list.forEach(c => (byG[c.group] ??= []).push(c));
  return `<section class="intro"><div><h1>OLL <span class="count">57 cases</span></h1>
    <p class="helprow">${helpLink('diagrams', 'Reading the diagrams')}${helpLink('order', 'What to learn first')}${helpLink('algs', 'Choosing your algorithm')}</p></div>${progress(OLL)}</section>
    ${algLiveHTML('oll')}
    ${chips('oll', groups)}
    ${f.g === '2-look' ? (() => { try { return eoCardsHTML(); } catch (e) { return ''; } })() : ''}${Object.entries(byG).map(([g, cs]) => `<h2 class="gh">${esc(g)} <span>${cs.length}</span></h2><p class="gtip">${esc(OLL_GROUP_TIPS[g] || '')}</p>
    <div class="grid ollgrid">${cs.map(c => `<article class="card" data-case="${esc(c.id)}">
      <div class="cardhead"><h3><button class="title-btn" data-case-open="${esc(c.id)}">OLL ${c.n}</button>${c.nick ? ` <span class="nick">${esc(c.nick)}</span>` : ''}${c.twoLook ? ' <span class="tl">2-look</span>' : ''}</h3>${statusBtn(c.id)}</div>
      <div class="cardbody"><button class="dia-btn" data-case-open="${esc(c.id)}" aria-label="Open OLL ${c.n}">${topSVG(c.tl, 'oll')}</button>
        <div class="txt"><div class="alg"><code>${fmtAlg(myAlg(c))}</code>${copyBtn(myAlg(c))}</div>
        ${altLine(c)}</div></div>
    </article>`).join('')}</div>`).join('') || empty()}`;
}
function altLine(c) {
  const n = (typeof optionsFor === 'function' ? (() => { try { return optionsFor(c).length; } catch (e) { return 0; } })() : 0);
  const mine = myAlg(c) !== c.alg;
  return `<div class="alt">${mine ? '<span class="tag">My alg</span> ' : c.alt ? `<span>Alt</span> <code>${esc(c.alt)}</code> ` : ''}${n > 1 ? `<button class="linkbtn" data-case-open="${esc(c.id)}">${n} algorithms</button>` : ''}</div>`;
}
function empty() { return `<p class="empty">No cases match this filter. Tap <b>All</b> to see everything.</p>`; }

const FR = new Set(['1,-1,1', '1,0,1']);
// F2L diagrams: last-layer pieces are grey wherever they are; the pair and the solved F2L keep their colours
function f2lColor(s) { return s.o[1] === 1 ? 'var(--off)' : COL[s.c]; }
function f2lGuideHTML() {
  const moves = [
    ['U', 'Right index flicks the back-right of the top layer to the left.'],
    ["U'", 'Left index flicks the back-left of the top layer to the right. Use this instead of regripping the right hand.'],
    ['U2', 'Right index then right middle in one motion (double flick). Left hand for U2 when the right hand is busy.'],
    ["R / R'", 'Wrist turn. Thumb stays on the front face so you return to home grip automatically.'],
    ['F', 'Right index pulls the top-right of the front face down.'],
    ["F'", 'Right thumb pushes the bottom-right of the front face up.'],
    ['D', 'Left ring finger pulls the back-left of the bottom layer toward you.'],
    ["D'", 'Right ring finger pulls the back-right of the bottom layer toward you.'],
    ["L' / L", 'Left wrist, mirror of R. Lets you solve front-left slots without a y rotation.'],
  ];
  const drills = [
    ['Slow-turn drill', 'Solve F2L at half speed with no pauses at all. If you have to stop to look, you are turning too fast. This is the single best lookahead drill.'],
    ['Track the next pair', 'While inserting a pair, move your eyes away to find the next corner. Your hands know the insert; your eyes should already be elsewhere.'],
    ['No-rotation solves', "Ban y rotations for a session. Use U-adjustments plus L' U' L inserts for left slots and R' U R for back slots."],
    ['Cross + 1 planning', 'In inspection, plan the cross and spot the first pair. Even just knowing where its corner is saves a pause.'],
  ];
  return `<h2 class="gh">Home grip</h2>
    <p class="prose">Thumbs on the front face around the middle row, index fingers resting on the top layer near the back corners, other fingers on the back face. Every trigger below starts and ends in this grip. If a move forces you out of it, that is the regrip to eliminate.</p>
    <h2 class="gh">Move by move</h2>
    <div class="movetable">${moves.map(([m, t]) => `<div class="mv"><code>${esc(m)}</code><p>${esc(t)}</p></div>`).join('')}</div>
    <h2 class="gh">Efficiency habits</h2>
    <ul class="list">
      <li><b>Replace y with a D or U adjustment.</b> Turn the slot you want to the front-right instead of turning the cube.</li>
      <li><b>Use empty slots.</b> Pair pieces using a slot that's still open (keyhole) rather than taking a pair out of a solved one.</li>
      <li><b>Left-hand inserts.</b> <code>L' U' L</code> is as fast as <code>R U R'</code> once drilled and saves a rotation for front-left slots.</li>
      <li><b>Back slots.</b> <code>R' U R</code> and <code>L U' L'</code> insert into the back without rotating.</li>
    </ul>
    <h2 class="gh">Lookahead drills</h2>
    <div class="drills">${drills.map(([h, t]) => `<div class="drill"><h3>${esc(h)}</h3><p>${esc(t)}</p></div>`).join('')}</div>`;
}

// ---------- trainer ----------
const tr = { mode: 'pll', scope: 'all', cur: null, view: null, answered: false, right: 0, total: 0, streak: 0, revealed: false };
function pool() {
  const src = tr.mode === 'pll' ? PLL : OLL;
  const p = tr.scope === 'all' ? src : src.filter(c => getS(c.id) !== 2);
  return p.length ? p : src;
}
function nextCase() {
  const p = pool(); let c;
  do { c = p[Math.floor(Math.random() * p.length)]; } while (p.length > 1 && c === tr.cur);
  tr.cur = c; tr.answered = false; tr.revealed = false; tr.pick = null;
  const auf = ['', 'U', 'U2', "U'"][Math.floor(Math.random() * 4)];
  if (tr.mode === 'pll') {
    const y = ['', 'y', 'y2', "y'"][Math.floor(Math.random() * 4)];
    let st = Cube.clone(c.st); if (auf) Cube.apply(st, auf); if (y) Cube.apply(st, y);
    tr.view = isoSVG(st, s => COL[s.c]);
  } else {
    let st = Cube.clone(c.st); if (auf) Cube.apply(st, auf);
    tr.view = topSVG(Cube.topLayer(st), 'oll');
  }
}
function renderTrain() {
  if (!tr.cur) nextCase();
  const c = tr.cur, acc = tr.total ? Math.round(tr.right / tr.total * 100) : 0;
  const head = `<section class="intro"><div><h1>Trainer</h1>
    <p class="helprow">${helpLink('trainer')}</p></div>
    <div class="stats"><div><b>${tr.right}/${tr.total}</b><span>correct</span></div><div><b>${acc}%</b><span>accuracy</span></div><div><b>${tr.streak}</b><span>streak</span></div></div></section>
    <div class="filters"><div class="segs" role="group" aria-label="Mode">
      <button class="seg ${tr.mode === 'pll' ? 'on' : ''}" data-trm="pll">PLL 2-side</button><button class="seg ${tr.mode === 'oll' ? 'on' : ''}" data-trm="oll">OLL cards</button></div>
      <div class="segs" role="group" aria-label="Scope"><button class="seg ${tr.scope === 'all' ? 'on' : ''}" data-sc="all">All cases</button><button class="seg ${tr.scope === 'todo' ? 'on' : ''}" data-sc="todo">Not learned yet</button></div></div>`;
  if (tr.mode === 'pll') {
    const groups = [...new Set(PLL.map(p => p.group))];
    const btns = groups.map(g => `<div class="ansgroup"><span>${g}</span><div>${PLL.filter(p => p.group === g).map(p => {
      let cls = '';
      if (tr.answered) { if (p === c) cls = 'ok'; else if (p === tr.pick) cls = 'bad'; }
      return `<button class="ans ${cls}" data-ans="${p.id}" ${tr.answered ? 'disabled' : ''}>${p.id}</button>`;
    }).join('')}</div></div>`).join('');
    return head + `<div class="trainer"><div class="stage">${tr.view}</div>
      <div class="panel">${tr.answered ? `<div class="result ${tr.pick === c ? 'ok' : 'bad'}"><b>${tr.pick === c ? 'Correct' : 'It was ' + c.id}</b>
        <code>${fmtAlg(c.alg)}</code><p>${esc(c.tip)}</p><button class="primary" data-next>Next case</button></div>` : '<p class="ask">Which PLL is this?</p>'}
      <div class="answers">${btns}</div></div></div>`;
  }
  return head + `<div class="trainer"><div class="stage flat">${tr.view}</div><div class="panel">
    ${tr.revealed ? `<div class="result"><b>OLL ${c.n}${c.nick ? ' · ' + esc(c.nick) : ''}</b><span class="grp">${esc(c.group)}</span><code>${fmtAlg(c.alg)}</code>
      <p>Did you get it?</p><div class="row"><button class="primary" data-grade="1">Got it</button><button class="ghost" data-grade="0">Missed</button></div></div>`
      : `<p class="ask">Name the case, then reveal.</p><button class="primary" data-reveal>Reveal</button>`}</div></div>`;
}

// ---------- shell ----------
function route() {
  let v = location.hash.slice(1); if (!views[v]) v = 'pll';
  document.querySelectorAll('.tabs a').forEach(a => a.setAttribute('aria-current', a.dataset.v === v ? 'page' : 'false'));
  $('#main').classList.remove('tm-focusing');
  $('#main').innerHTML = views[v]();
  $('#main').dataset.v = v;
}
function rerender() { const y = window.scrollY; $('#main').innerHTML = views[$('#main').dataset.v](); window.scrollTo(0, y); }
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.hasAttribute('data-cb')) {
    CB = !CB; try { localStorage.setItem('cfop-lab-cb', CB ? '1' : '0'); } catch (err) {}
    document.documentElement.classList.toggle('cb', CB); syncCB(); rerender(); return;
  }
  if (t.dataset.copy != null) {
    const done = () => { t.textContent = 'Copied'; setTimeout(() => t.textContent = 'Copy', 1200); };
    try { navigator.clipboard.writeText(t.dataset.copy).then(done, () => {}); } catch (err) {}
    return;
  }
  if (t.dataset.id) { setS(t.dataset.id, (getS(t.dataset.id) + 1) % 3); rerender(); return; }
  if (t.dataset.g) { filt[t.dataset.k].g = t.dataset.g; rerender(); return; }
  if (t.dataset.s != null && t.dataset.k) { filt[t.dataset.k].s = +t.dataset.s; rerender(); return; }
  if (t.dataset.trm) { tr.mode = t.dataset.trm; tr.cur = null; rerender(); return; }
  if (t.dataset.sc) { tr.scope = t.dataset.sc; tr.cur = null; rerender(); return; }
  if (t.dataset.ans) { tr.pick = PLL.find(p => p.id === t.dataset.ans); tr.answered = true; tr.total++; if (tr.pick === tr.cur) { tr.right++; tr.streak++; } else tr.streak = 0; rerender(); return; }
  if (t.hasAttribute('data-next')) { nextCase(); rerender(); return; }
  if (t.hasAttribute('data-reveal')) { tr.revealed = true; rerender(); return; }
  if (t.dataset.grade != null) { tr.total++; if (t.dataset.grade === '1') { tr.right++; tr.streak++; } else tr.streak = 0; nextCase(); rerender(); }
});
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
// Theme: Auto follows the device (or the page host); Dark / Light force it. Remembered in this browser.
const HOST_THEME = document.documentElement.getAttribute('data-theme');
let THEME = 'auto'; try { THEME = localStorage.getItem('cfop-lab-theme') || 'auto'; } catch (e) {}
function applyTheme() {
  const r = document.documentElement, v = THEME === 'auto' ? HOST_THEME : THEME;
  if (v) r.setAttribute('data-theme', v); else r.removeAttribute('data-theme');
  const b = $('#themetoggle'); if (b) b.textContent = 'Theme: ' + { auto: 'Auto', dark: 'Dark', light: 'Light' }[THEME];
  try { syncThemeSegs(); } catch (e) {}
  try { cssColAt = 0; drawCubes(); } catch (e) {} // repaint the 3D cubes in the new colours
}
document.addEventListener('click', e => {
  if (!e.target.closest('[data-themebtn]')) return;
  THEME = { auto: 'dark', dark: 'light', light: 'auto' }[THEME];
  try { localStorage.setItem('cfop-lab-theme', THEME); } catch (err) {}
  applyTheme();
});
applyTheme();
function syncCB() { const b = $('#cbtoggle'); if (b) { b.setAttribute('aria-pressed', CB); b.textContent = CB ? 'On' : 'Off'; } }
syncCB();
route();
