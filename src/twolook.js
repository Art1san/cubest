// ---------- 2-look: edge-orientation cases (first look of 2-look OLL) ----------
const EO_DATA = [
  { key: 'line', name: 'Line', algs: ["F R U R' U' F'", "F' L' U' L U F"], tip: 'Two opposite edges oriented, making a line through the centre. Hold it as shown, then orient the edges.' },
  { key: 'L', name: 'L shape', algs: ["F U R U' R' F'", "f R U R' U' f'", "f' L' U' L U f"], tip: 'Two adjacent edges oriented, making an L with the centre. Each algorithm needs the L held at the angle shown.' },
  { key: 'dot', name: 'Dot', algs: ["F R U R' U' F' f R U R' U' f'", "f R U R' U' f' U' F R U R' U' F'"], tip: 'No edges oriented, just the centre. This is the line algorithm followed by the L algorithm.' },
];
const EO = (() => {
  const EDGES = [[0, 1, -1], [1, 1, 0], [0, 1, 1], [-1, 1, 0]];
  const ROTS = ['', 'x', 'x2', "x'", 'z', "z'"];
  // top-edge pattern of a cube with the first two layers solved: 'cross' | 'line' | 'L' | 'dot'
  // bottom: the cube face holding the cross; locked for practice so another side can't look "done" by coincidence
  function read(st, bottom) {
    for (const r of (bottom ? [{ U: 'x2', D: '', F: "x'", B: 'x', R: "z'", L: 'z' }[bottom]] : ROTS)) {
      const o = r ? Cube.apply(Cube.clone(st), r) : st;
      if (!Cube.f2lSolved(o)) continue;
      const top = Cube.at(o, [0, 1, 0], [0, 1, 0]).c, v = EDGES.map(p => Cube.at(o, p, [0, 1, 0]).c === top ? 1 : 0), n = v.reduce((a, b) => a + b, 0);
      const pattern = n === 4 ? 'cross' : n === 0 ? 'dot' : n === 2 ? ((v[0] && v[2]) || (v[1] && v[3]) ? 'line' : 'L') : null;
      const topFace = Object.keys(AlgMatch.OPPF).find(f => { const nn = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] }[f]; return Cube.at(st, nn, nn).c === top; });
      return { pattern, top: topFace };
    }
    return null;
  }
  return { read };
})();
const EOC = EO_DATA.map((d, i) => {
  const c = { id: 'EO ' + d.key, n: i + 1, key: d.key, name: d.name, group: '2-look edges', alg: d.algs[0], st: Cube.caseOf(d.algs[0]), tip: d.tip, twoLook: true };
  c.tl = Cube.topLayer(c.st);
  // the same turns started from another side count once (to the cube they're identical)
  const seen = new Set(); ALG_OPTIONS[c.id] = d.algs.filter(a => { const k = AlgMatch.sameKey(a); if (seen.has(k)) return false; seen.add(k); return true; });
  SETUP[c.id] = ALG_OPTIONS[c.id].map(a => Cube.invert(faceOnly(a))).sort((x, y) => x.split(' ').length - y.split(' ').length)[0];
  return c;
});
// the 7 corner cases of 2-look OLL are the Cross group
OLL.filter(c => c.group === 'Cross').forEach(c => { c.twoLook = true; });
// edge-only diagram: corners are drawn neutral because they can be anything
function eoSVG(c) {
  const tl = Cube.topLayer(c.st), mask = s => ({ c: s.c === 'U' ? 'U' : 'X' });
  const isCorner = (r, k) => (r === 0 || r === 2) && (k === 0 || k === 2);
  const t = { U: tl.U.map((row, r) => row.map((s, k) => isCorner(r, k) ? { c: 'X' } : mask(s))), F: tl.F.map((s, k) => k === 1 ? mask(s) : { c: 'X' }), R: tl.R.map((s, k) => k === 1 ? mask(s) : { c: 'X' }), B: tl.B.map((s, k) => k === 1 ? mask(s) : { c: 'X' }), L: tl.L.map((s, k) => k === 1 ? mask(s) : { c: 'X' }) };
  return topSVG(t, 'oll');
}
function eoCardsHTML() {
  const f = filt.oll, list = EOC.filter(c => f.s < 0 || getS(c.id) === f.s);
  if (!list.length) return '';
  return `<h2 class="gh">Step 1: orient the edges <span>${list.length}</span></h2><p class="gtip">Corners can be anything at this step, so they're drawn blank. Then use one of the Cross cases below.</p>
    <div class="grid">${list.map(c => `<article class="card" data-case="${esc(c.id)}">
      <div class="cardhead"><h3><button class="title-btn" data-case-open="${esc(c.id)}">${esc(c.name)}</button> <span class="tl">2-look</span></h3>${statusBtn(c.id)}</div>
      <div class="cardbody"><button class="dia-btn" data-case-open="${esc(c.id)}" aria-label="Open ${esc(c.name)}">${eoSVG(c)}</button>
        <div class="txt"><div class="alg"><code>${fmtAlg(myAlg(c))}</code>${copyBtn(myAlg(c))}</div>${altLine(c)}<p class="tip">${esc(c.tip)}</p></div></div>
    </article>`).join('')}</div><h2 class="gh">Step 2: orient the corners</h2>`;
}
