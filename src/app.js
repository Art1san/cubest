const COL = { U: 'var(--cY)', D: 'var(--cW)', F: 'var(--cG)', B: 'var(--cB)', R: 'var(--cO)', L: 'var(--cR)' };
let CB = true;
try { const v = localStorage.getItem('cfop-lab-cb'); if (v !== null) CB = v === '1'; } catch (e) {}
document.documentElement.classList.toggle('cb', CB);
const LET = { U: 'Y', D: 'W', F: 'G', B: 'B', R: 'O', L: 'R' }, DARKST = { F: 1, B: 1 };
// The compact alternative to letters still separates green from red and orange.
function lab(x, y, c, sz) {
  if (!CB) return c === 'F' ? `<circle cx="${x}" cy="${y}" r="${sz / 4}" fill="#fff" stroke="#15181d" stroke-width="${sz / 10}"/>` : '';
  return `<text x="${x}" y="${y}" font-size="${sz}" text-anchor="middle" dominant-baseline="central" style="font-family:'JetBrains Mono',ui-monospace,monospace;font-weight:700;pointer-events:none" fill="${DARKST[c] ? '#fff' : '#15181d'}">${LET[c]}</text>`;
}
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- status storage ----------
const STATUS = ['New', 'Learning', 'Learned'];
let store = {};
try { store = JSON.parse(localStorage.getItem('cfop-lab-v1') || '{}'); } catch (e) { store = {}; }
const getS = id => store[id] || 0;
function setS(id, v) { store[id] = v; historyStore.preference('cfop-lab-v1', JSON.stringify(store)); }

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
// A hardware frame maps original white-up faces to the positions in a drill,
// replay or live solve. Library algorithms start yellow up (LET) instead.
function frameColours(map = null) {
  const letters = {};
  for (const face of Object.keys(PHYS)) letters[map ? map[face] : face] = LET[PHYS[face]];
  return letters;
}
// Each sequence gets its own cursor. Track the centre under the named face
// before each turn. A slice or rotation changes the grip but has no face colour.
function moveColours(letters = LET) {
  return token => {
    if (!/^(?:[URFDLB]w?|[urfdlbMESxyz])\d*'?$/.test(token)) return '';
    const sticker = letters[token[0].toUpperCase()];
    if (/^[urfdlbMESxyz]|w/.test(token)) {
      const frame = faceOnlyFrame(token);
      const next = {};
      for (const pos of Object.keys(frame)) next[pos] = letters[frame[pos]];
      letters = next;
    }
    return sticker ? ` data-sticker="${sticker}"` : '';
  };
}
// Keep spaces and annotations intact for selecting, copying and screen readers.
function moveText(algorithm, letters = LET, triggers = false) {
  const colour = moveColours(letters);
  const text = s => esc(s).replace(/[^\s()[\]]+/g, token => {
    const attr = colour(token);
    return attr ? `<span${attr}>${token}</span>` : token;
  });
  if (!triggers) return text(algorithm);
  return String(algorithm).split(/(R U R' U'|R' F R F'|U R U' R')/g)
    .map((s, i) => i % 2 ? `<span class="trig">${text(s)}</span>` : text(s)).join('');
}
function fmtAlg(a) { return moveText(a, LET, true); }
function copyBtn(a, label = 'Copy algorithm') { return `<button class="copy" data-copy="${esc(a)}" title="${label}" aria-label="${label}">${uiIcon('copy')}</button>`; }

// ---------- views ----------
const views = { pll: renderPLL, oll: renderOLL, f2l: () => renderF2LCases(), train: renderTrain };
const filt = { pll: { g: 'All', s: -1 }, oll: { g: 'All', s: -1 } };

// A single card layout keeps all three libraries consistent. Details and alternate
// algorithms live in the case dialog. The button extends over the whole card.
let caseLayout = 'grid';
try { if (localStorage.getItem('cfop-lab-layout') === 'list') caseLayout = 'list'; } catch (e) {}
function statusBtn(id) {
  const v = getS(id), label = STATUS[v], next = STATUS[(v + 1) % STATUS.length];
  return `<button class="status s${v}" data-id="${esc(id)}" aria-label="${esc(id)}, ${label}. Mark as ${next}" title="Mark as ${next}">${uiIcon(['circle', 'half', 'check'][v])}${label}</button>`;
}
function caseCard(c, diagram, title = c.id) {
  const id = esc(c.id), alg = myAlg(c);
  const badge = c.nick || (c.twoLook ? '2-look' : '');
  const optionCount = optionsFor(c).length;
  return `<article class="card" data-case="${id}">
    <div class="cardhead"><h3><button class="title-btn" data-case-open="${id}" aria-label="Open ${esc(title)}">${esc(title)}</button>${badge ? `<span class="tl">${esc(badge)}</span>` : ''}</h3>${statusBtn(c.id)}</div>
    <div class="diagram">${diagram}</div>
    <div class="alg"><code>${moveText(alg)}</code>${copyBtn(alg)}</div>
    <span class="alt sr">${optionCount} algorithm${optionCount === 1 ? '' : 's'} available. Open for recognition tips.</span>
  </article>`;
}
function caseGrid(list, diagram) {
  return list.length ? `<div class="grid case-${caseLayout}">${list.map(c => caseCard(c, diagram(c), c.name || c.id)).join('')}</div>` : empty();
}
function caseHeader(kind, list, groups) {
  const f = filt[kind], n = list.filter(c => getS(c.id) === 2).length;
  const select = (label, attr, opts, current, icon) => `<label class="case-select">
    ${icon ? uiIcon(icon) : ''}<span>${esc(opts.find(([value]) => value === current)?.[1] || label)}</span>${uiIcon('down')}
    <select aria-label="${label}" data-filter="${attr}" data-k="${kind}">${opts.map(([value, text]) =>
      `<option value="${esc(value)}" ${current === value ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;
  const groupOptions = [['All', 'All cases'], ...groups.map(g => [g, g])];
  const groupButtons = groupOptions.filter(([g]) => kind === 'pll' || g === '2-look');
  const fewGroups = kind === 'pll';
  const topics = kind === 'f2l' ? [['f2l', 'F2L cases'], ['casepage', 'Practising a case']] :
    [['diagrams', 'Reading diagrams'], ['order', 'What to learn first'], ['algs', 'Choosing an algorithm']];
  return `<section class="library-head" aria-label="Algorithm library">
    <div class="page-name"><h1>Algorithms</h1>${helpMenu(topics)}</div>
    <nav class="library-switch" aria-label="Algorithm set">${['pll', 'oll', 'f2l'].map(k =>
      `<a href="#${k}" data-cfop="${k}" ${kind === k ? 'aria-current="page"' : ''}>${k.toUpperCase()}</a>`).join('')}</nav>
    <div class="learn-progress">
      <span><b>${n}</b> of ${list.length} learned</span>
      <progress aria-label="Cases learned" value="${n}" max="${list.length}"></progress>
    </div>
    <div class="case-search search-field">
      ${uiIcon('search')}<input id="case-search" type="search" placeholder="Search cases" autocomplete="off" spellcheck="false"
        aria-label="Search ${kind.toUpperCase()} by case or moves" aria-keyshortcuts="/" aria-controls="case-results" value="${esc(f.q || '')}">
      <kbd aria-hidden="true">/</kbd><button data-clear-query aria-label="Clear search">${uiIcon('x')}</button>
    </div>
    <div class="case-tools" role="group" aria-label="Filter and display cases">
      <div class="case-groups">
        <div role="group" aria-label="Case group" class="chiprow">${groupButtons.map(([g, name]) =>
          `<button class="chip ${f.g === g ? 'on' : ''}" data-g="${esc(g)}" data-k="${kind}" aria-pressed="${f.g === g}">${name}</button>`).join('')}</div>
        <div class="group-select ${fewGroups ? 'compact-only' : ''}">${select('Case group', 'g', groupOptions, f.g)}</div>
      </div>
      <div class="case-options">
        ${select('Learning status', 's', [[-1, 'All statuses'], [0, 'New'], [1, 'Learning'], [2, 'Learned']], f.s, 'filter')}
        <div class="layout-pick" role="group" aria-label="Layout">${['grid', 'list'].map(mode =>
          `<button data-layout="${mode}" aria-label="${mode === 'grid' ? 'Grid view' : 'List view'}" title="${mode === 'grid' ? 'Grid view' : 'List view'}" aria-pressed="${mode === caseLayout}">${uiIcon(mode)}</button>`).join('')}</div>
      </div>
    </div>
    </section>
    <span class="sr" role="status" id="case-count"></span>
    ${algLiveHTML(kind)}`;
}
function searchMoves(value) {
  // Keep the case of face turns. In standard notation r and Rw mean a wide R.
  return value.replace(/[()[\]]/g, ' ').replace(/([URFDLB])w/g, (_, face) => face.toLowerCase())
    .replace(/2'/g, '2').trim().replace(/\s+/g, ' ');
}
function matchesQuery(c, f) {
  const raw = (f.q || '').trim().replace(/[’′]/g, "'").replace(/\s+/g, ' '), q = raw.toLowerCase();
  if (!q) return true;
  const number = /^(?:(oll|f2l)\s*)?#?\s*(\d+)$/.exec(q);
  if (number) return (!number[1] || number[1] === kindOf(c)) && kindOf(c) !== 'eo' && Number(c.n) === Number(number[2]);
  const name = [c.id, c.name, c.nick, caseName(c)].filter(Boolean).map(s => s.toLowerCase());
  if (q.length === 1) return name.some(s => s.startsWith(q));
  if (name.some(s => s.includes(q)) || c.group.toLowerCase().includes(q) || (c.twoLook && /^2[ -]?look$/.test(q))) return true;
  // Match complete turns so "R U" cannot find "R U2".
  const moves = searchMoves(raw);
  return /^[URFDLBMESxyzurfdlb][URFDLBMESxyzurfdlb2' ]*$/.test(moves) &&
    optionsFor(c).some(alg => (' ' + searchMoves(alg) + ' ').includes(' ' + moves + ' '));
}
function matchesCase(c, f) {
  return (f.g === 'All' || c.group === f.g || (f.g === '2-look' && c.twoLook)) &&
    (f.s < 0 || getS(c.id) === f.s) && matchesQuery(c, f);
}
function groupedCases(list, tips, diagram) {
  const grouped = new Map();
  for (const c of list) {
    if (!grouped.has(c.group)) grouped.set(c.group, []);
    grouped.get(c.group).push(c);
  }
  return Array.from(grouped, ([g, cases]) =>
    `<h2 class="gh case-group">${esc(g)} <span>${cases.length}</span></h2>
    ${tips[g] ? `<p class="gtip">${esc(tips[g])}</p>` : ''}${caseGrid(cases, diagram)}`).join('');
}
function libraryCards(kind) {
  const f = filt[kind];
  if (kind === 'pll') return caseGrid(PLL.filter(c => matchesCase(c, f)), c => topSVG(c.tl, 'pll', c.arrows));
  if (kind === 'f2l') return groupedCases(F2LC.filter(c => matchesCase(c, f)), F2L_GROUP_TIPS, c => isoSVG(c.st, f2lColor)) || empty();
  const edges = f.g === '2-look' ? eoCardsHTML() : '';
  const cards = groupedCases(OLL.filter(c => matchesCase(c, f)), OLL_GROUP_TIPS, c => topSVG(c.tl, 'oll'));
  return edges + (edges && cards ? '<h2 class="gh">Step 2 · Orient the corners</h2>' : '') + (cards || (edges ? '' : empty()));
}
function library(kind, list) {
  const groups = [...new Set(list.map(c => c.group))];
  if (kind !== 'f2l') groups.unshift('2-look');
  return caseHeader(kind, list, groups) + `<div id="case-results">${libraryCards(kind)}</div>`;
}
function renderPLL() { return library('pll', PLL); }
function renderOLL() { return library('oll', OLL); }
function searchCases(input) {
  const kind = $('#main').dataset.v;
  filt[kind].q = input.value;
  const results = $('#case-results');
  results.innerHTML = libraryCards(kind);
  const n = results.querySelectorAll('[data-case]').length;
  $('#case-count').textContent = n + (n === 1 ? ' case found' : ' cases found');
  if (SM.conn === 'connected') {
    $('#alg-live').innerHTML = algLiveInner(kind);
    highlight(kind, false);
  }
}
document.addEventListener('input', e => {
  if (e.target.id === 'case-search') searchCases(e.target);
});
function clearCaseSearch() {
  const input = $('#case-search');
  input.value = '';
  searchCases(input);
  input.focus();
}
document.addEventListener('keydown', e => {
  const field = $('#case-search');
  if (!field || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || $('.backdrop:not([hidden])')) return;
  if (e.key === '/' && !e.target.closest('input, select, textarea, [contenteditable]')) {
    e.preventDefault(); field.focus(); field.select();
  } else if (e.target === field && e.key === 'Escape') {
    e.preventDefault();
    if (field.value) clearCaseSearch(); else field.blur();
  } else if (e.target === field && e.key === 'Enter') {
    const hits = document.querySelectorAll('#case-results [data-case-open]');
    if (hits.length === 1) { e.preventDefault(); openCase(hits[0].dataset.caseOpen); }
  }
});
function empty() {
  return `<div class="empty"><p>No cases match these filters.</p><button class="ghost small" data-showall="${location.hash.slice(1) === 'oll' ? 'oll' : location.hash.slice(1) === 'f2l' ? 'f2l' : 'pll'}">Reset filters</button></div>`;
}
document.addEventListener('change', e => {
  const { k, filter } = e.target.dataset;
  if (!filter || !filt[k]) return;
  filt[k][filter] = filter === 's' ? Number(e.target.value) : e.target.value;
  rerender();
  document.querySelector(`[data-filter="${filter}"]`)?.focus({ preventScroll: true });
});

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
    <div class="movetable">${moves.map(([m, t]) => `<div class="mv"><code>${moveText(m)}</code><p>${esc(t)}</p></div>`).join('')}</div>
    <h2 class="gh">Efficiency habits</h2>
    <ul class="list">
      <li><b>Replace y with a D or U adjustment.</b> Turn the slot you want to the front-right instead of turning the cube.</li>
      <li><b>Use empty slots.</b> Pair pieces using a slot that's still open (keyhole) rather than taking a pair out of a solved one.</li>
      <li><b>Left-hand inserts.</b> <code>${moveText("L' U' L")}</code> is as fast as <code>${moveText("R U R'")}</code> once drilled and saves a rotation for front-left slots.</li>
      <li><b>Back slots.</b> <code>${moveText("R' U R")}</code> and <code>${moveText("L U' L'")}</code> insert into the back without rotating.</li>
    </ul>
    <h2 class="gh">Lookahead drills</h2>
    <div class="drills">${drills.map(([h, t]) => `<div class="drill"><h3>${esc(h)}</h3><p>${esc(t)}</p></div>`).join('')}</div>`;
}

// ---------- trainer ----------
const tr = { mode: 'pll', scope: 'adaptive', cur: null, view: null, answered: false, right: 0, total: 0, streak: 0, revealed: false };
function pool() {
  const src = tr.mode === 'pll' ? PLL : OLL;
  const p = tr.scope !== 'todo' ? src : src.filter(c => getS(c.id) !== 2);
  return p.length ? p : src;
}
function nextCase() {
  const p = pool(); let c;
  if (tr.scope === 'adaptive') c = Practice.pick(p, tr.cur);
  else do { c = p[Math.floor(Math.random() * p.length)]; } while (p.length > 1 && c === tr.cur);
  tr.started = performance.now();
  tr.cur = c; tr.answered = false; tr.revealed = false; tr.pick = null;
  const auf = ['', 'U', 'U2', "U'"][Math.floor(Math.random() * 4)];
  if (tr.mode === 'pll') {
    const y = ['', 'y', 'y2', "y'"][Math.floor(Math.random() * 4)];
    let st = Cube.clone(c.st); if (auf) Cube.apply(st, auf); if (y) Cube.apply(st, y);
    tr.st = st;
  } else {
    let st = Cube.clone(c.st); if (auf) Cube.apply(st, auf);
    tr.st = st;
  }
}
function recordRecognition(ok, ms) {
  Practice.record(tr.cur.id, { mode: 'recall', ok, ms });
  tr.total++;
  if (ok) { tr.right++; tr.streak++; } else tr.streak = 0;
}
function renderTrain() {
  if (!historyStore.ready) return '<p role="status">Loading practice history…</p>';
  if (!['pll', 'oll'].includes(tr.mode)) return Drills.render();
  if (!tr.cur) nextCase();
  const c = tr.cur, head = Drills.header();
  const details = `<button class="in-link" data-case-open="${esc(c.id)}">Case details</button>`;
  const scope = `<select class="dr-pool" aria-label="Recognition pool">${[['adaptive','Adaptive'],['all','All cases'],['todo','Unlearned']].map(([key,name]) =>
    `<option value="${key}" ${tr.scope === key ? 'selected' : ''}>${name}</option>`).join('')}</select>`;
  const question = `<div class="in-head"><h2>Which ${tr.mode.toUpperCase()}?</h2>${scope}</div>`;
  const exercise = (diagram, panel) => head + `<div class="dr-exercise classic">
    <div class="dr-stage dr-box"><div class="recognition-diagram">${diagram}</div>
      <div class="dr-pov">${tr.mode === 'pll' ? 'Two-sided recognition' + (CB ? '' : ' · ● green stickers') : 'Top view · yellow stickers'}</div>
    </div>
    <div class="dr-box dr-task">${panel}</div></div>`;
  if (tr.mode === 'pll') {
    const groups = [...new Set(PLL.map(p => p.group))];
    const btns = groups.map(g => `<div class="ansgroup"><span>${g}</span><div>${PLL.filter(p => p.group === g).map(p => {
      let cls = '';
      if (tr.answered) { if (p === c) cls = 'ok'; else if (p === tr.pick) cls = 'bad'; }
      const mark = cls === 'ok' ? '✓' : cls === 'bad' ? '×' : '';
      const meaning = cls === 'ok' ? ', correct answer' : cls === 'bad' ? ', your answer, incorrect' : '';
      return `<button class="ans ${cls}" data-ans="${p.id}" aria-label="${p.id}${meaning}" ${tr.answered ? 'disabled' : ''}>${p.id}${mark ? `<span class="mark" aria-hidden="true">${mark}</span>` : ''}</button>`;
    }).join('')}</div></div>`).join('');
    const diagram = isoSVG(tr.st, s => COL[s.c]);
    if (!tr.answered) return exercise(diagram, question + `<div class="answers">${btns}</div>`);
    return exercise(diagram, `<div role="status" class="result ${tr.pick === c ? 'ok' : 'bad'}">
        <b>${tr.pick === c ? '✓ Correct' : '× You chose ' + tr.pick.id}</b>
        <div class="recognition-answer"><h2>${esc(caseName(c))}</h2><div class="graded">${btns}</div></div>
        <p>${esc(c.tip)}</p><div class="dr-solution"><code>${fmtAlg(myAlg(c))}</code></div>
        <div class="dr-actions"><button class="primary" data-next>Next case ${uiIcon('next')}</button>${details}</div></div>`);
  }
  const diagram = topSVG(Cube.topLayer(tr.st), 'oll');
  if (!tr.revealed) return exercise(diagram, `${question}
    <p>Name the case or recall its moves.</p><div class="dr-actions"><button class="primary" data-reveal>Reveal answer</button></div>`);
  return exercise(diagram, `<div class="result" role="status">
    <span class="dr-kicker">${esc(c.group)} · ${fmtS(tr.elapsed)}s</span><h2>${esc(caseName(c))}</h2>
    <div class="dr-solution"><code>${fmtAlg(myAlg(c))}</code></div>
    <p>Did you recognise it?</p><div class="dr-actions"><button class="primary" data-grade="1">✓ Got it</button><button class="ghost" data-grade="0">× Missed</button>${details}</div></div>`);
}
document.addEventListener('change', e => {
  if (!e.target.matches('.dr-pool')) return;
  tr.scope = e.target.value; tr.cur = null; rerender();
  $('.dr-pool')?.focus({preventScroll:true});
});
// ---------- shell ----------
document.querySelector('.skip-link')?.addEventListener('click', e => {
  e.preventDefault();
  $('#main').focus({ preventScroll: true });
  window.scrollTo(0, 0);
});
function route() {
  let v = location.hash.slice(1);
  if (v === 'train' || v.startsWith('train/')) { Drills.enter(v.split('/')[1]); v = 'train'; }
  if (!Object.hasOwn(views, v)) v = 'pll';
  const library = Object.hasOwn(filt, v);
  const section = library ? 'library' : v;
  const current = document.querySelector('.tabs a[data-v="' + section + '"]');
  if (library) current.href = '#' + v;
  if (v === 'train') current.href = location.hash;
  for (const a of document.querySelectorAll('.tabs a, #helpbtn')) {
    a.setAttribute('aria-current', (a === current || (v === 'help' && a.id === 'helpbtn')) ? 'page' : 'false');
  }
  const label = library ? v.toUpperCase() + ' algorithms' : v === 'help' ? 'Help' :
    ({ smart:'Smart cube', train:'Trainer', timer:'Timer', insights:'Insights' })[v];
  document.title = label ? label + ' · Cubest' : 'Cubest';
  closePops();
  const timing = v === 'timer' && focusPhase();
  document.body.classList.toggle('tm-focusing', timing);
  $('#main').classList.toggle('tm-focusing', timing);
  $('#main').innerHTML = views[v]();
  $('#main').dataset.v = v;
}
function rerender() { const y = window.scrollY; $('#main').innerHTML = views[$('#main').dataset.v](); window.scrollTo(0, y); }
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.hasAttribute('data-cb')) {
    CB = !CB; historyStore.preference('cfop-lab-cb', CB ? '1' : '0');
    document.documentElement.classList.toggle('cb', CB); syncCB(); cssCol = null; rerender(); return;
  }
  if (t.dataset.copy != null) {
    const done = () => {
      t.innerHTML = uiIcon('tick'); t.setAttribute('aria-label', 'Copied');
      clearTimeout(t.resetCopy);
      t.resetCopy = setTimeout(() => { t.innerHTML = uiIcon('copy'); t.setAttribute('aria-label', t.title); }, 1400);
    };
    const failed = () => toast('Copy unavailable. Select the moves to copy them.');
    try { navigator.clipboard.writeText(t.dataset.copy).then(done, failed); } catch (err) { failed(); }
    return;
  }
  if (t.hasAttribute('data-clear-query')) { clearCaseSearch(); return; }
  if (t.dataset.layout) {
    caseLayout = t.dataset.layout;
    historyStore.preference('cfop-lab-layout', caseLayout);
    rerender(); $(`[data-layout="${caseLayout}"]`)?.focus({ preventScroll: true }); return;
  }
  if (t.dataset.id) {
    setS(t.dataset.id, (getS(t.dataset.id) + 1) % 3);
    rerender();
    if (!t.closest('.cm')) $(`#main [data-id="${CSS.escape(t.dataset.id)}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (t.dataset.g) {
    filt[t.dataset.k].g = t.dataset.g; rerender();
    $(`.chip[data-g="${CSS.escape(t.dataset.g)}"]`)?.focus({ preventScroll: true }); return;
  }
  if (t.dataset.trm) { location.hash = 'train/' + t.dataset.trm; return; }
  if (t.dataset.ans) {
    if (tr.answered) return;
    tr.pick = PLL.find(p => p.id === t.dataset.ans);
    tr.answered = true;
    recordRecognition(tr.pick === tr.cur, Math.round(performance.now() - tr.started));
    rerender(); $('[data-next]')?.focus({ preventScroll: true }); window.scrollTo(0,0); return;
  }
  if (t.hasAttribute('data-next')) { nextCase(); rerender(); window.scrollTo(0,0); return; }
  if (t.hasAttribute('data-reveal')) {
    tr.revealed = true; tr.elapsed = Math.round(performance.now() - tr.started);
    rerender(); $('[data-grade="1"]')?.focus({ preventScroll:true }); return;
  }
  if (t.dataset.grade != null) {
    recordRecognition(t.dataset.grade === '1', tr.elapsed);
    nextCase(); rerender(); $('[data-reveal]')?.focus({ preventScroll:true });
  }
});
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
// Theme: Auto follows the device (or the page host); Dark / Light force it. Remembered in this browser.
const HOST_THEME = document.documentElement.getAttribute('data-theme');
let THEME = 'auto'; try { THEME = localStorage.getItem('cfop-lab-theme') || 'auto'; } catch (e) {}
function applyTheme() {
  const r = document.documentElement, v = THEME === 'auto' ? HOST_THEME : THEME;
  if (v) r.setAttribute('data-theme', v); else r.removeAttribute('data-theme');
  const chrome = document.querySelector('meta[name="theme-color"]');
  if (chrome) chrome.content = getComputedStyle(r).getPropertyValue('--surface').trim();
  // Cross-fading between light and dark makes text disappear midway through.
  for (const a of document.getAnimations()) if (a.transitionProperty?.endsWith('color')) a.finish();
  try { syncThemeSegs(); } catch (e) {}
  try { cssCol = null; drawCubes(); document.dispatchEvent(new Event('cubest-theme')); } catch { /* First paint. */ }
}
document.addEventListener('click', e => {
  if (!e.target.closest('[data-themebtn]')) return;
  THEME = { auto: 'dark', dark: 'light', light: 'auto' }[THEME];
  historyStore.preference('cfop-lab-theme', THEME);
  applyTheme();
});
applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (THEME === 'auto') applyTheme(); });
function syncCB() { const b = $('#cbtoggle'); if (b) { b.setAttribute('aria-pressed', CB); b.textContent = CB ? 'On' : 'Off'; } }
syncCB();
