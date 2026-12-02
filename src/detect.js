// Facelet strings (URFDLB, Kociemba order) <-> sticker simulator, and OLL/PLL detection in any orientation.
const Detect = (() => {
  const L = [-1, 0, 1], R = [1, 0, -1];
  const FACE_POS = {
    U: (r, c) => [[L[c], 1, L[r]], [0, 1, 0]],
    R: (r, c) => [[1, R[r], R[c]], [1, 0, 0]],
    F: (r, c) => [[L[c], R[r], 1], [0, 0, 1]],
    D: (r, c) => [[L[c], -1, R[r]], [0, -1, 0]],
    L: (r, c) => [[-1, R[r], L[c]], [-1, 0, 0]],
    B: (r, c) => [[R[c], R[r], -1], [0, 0, -1]],
  };
  const ORDER = 'URFDLB';
  function toFacelets(st) {
    let s = '';
    for (const f of ORDER) for (let i = 0; i < 9; i++) { const [p, n] = FACE_POS[f]((i / 3) | 0, i % 3); s += Cube.at(st, p, n).c; }
    return s;
  }
  function fromFacelets(str) {
    const st = Cube.solved();
    for (let k = 0; k < 6; k++) for (let i = 0; i < 9; i++) {
      const [p, n] = FACE_POS[ORDER[k]]((i / 3) | 0, i % 3);
      Cube.at(st, p, n).c = str[k * 54 / 6 + i];
    }
    return st;
  }
  const isSolved = st => st.every(s => s.c === Cube.at(st, s.n, s.n).c);

  // signatures, relative to the top centre colour so any colour scheme / orientation works
  function ollSig(st) {
    const top = Cube.at(st, [0, 1, 0], [0, 1, 0]).c, t = Cube.topLayer(st);
    return [...t.U.flat(), ...t.F, ...t.R, ...t.B, ...t.L].map(s => s.c === top ? 1 : 0).join('');
  }
  function pllSig(st) {
    const t = Cube.topLayer(st), seq = [...t.F, ...t.R, ...t.B, ...t.L].map(s => s.c), m = {}; let k = 0;
    return seq.map(x => m[x] ??= (k++)).join('');
  }
  function canon(st, fn, withY) {
    let best = null, c = Cube.clone(st);
    for (let a = 0; a < 4; a++) {
      let d = Cube.clone(c);
      for (let b = 0; b < (withY ? 4 : 1); b++) { const s = fn(d); if (best === null || s < best) best = s; d = Cube.apply(d, 'y'); }
      c = Cube.apply(c, 'U');
    }
    return best;
  }
  const OLLMAP = {}, PLLMAP = {};
  OLL.forEach(c => { OLLMAP[canon(c.st, ollSig, false)] = c; });
  PLL.forEach(c => { PLLMAP[canon(c.st, pllSig, true)] = c; });

  const ROTS = [];
  for (const a of ['', 'x', 'x2', "x'", 'z', "z'"]) ROTS.push(a);
  // Returns {stage:'solved'|'pll'|'oll'|'f2l', case?, topColour?}
  function detect(st) {
    if (isSolved(st)) return { stage: 'solved' };
    for (const r of ROTS) {
      const c = r ? Cube.apply(Cube.clone(st), r) : st;
      if (!Cube.f2lSolved(c)) continue;
      const top = Cube.at(c, [0, 1, 0], [0, 1, 0]).c;
      const t = Cube.topLayer(c);
      const oriented = t.U.flat().every(s => s.c === top);
      if (oriented) {
        let auf = null;
        for (const u of ['U', 'U2', "U'"]) if (isSolved(Cube.apply(Cube.clone(c), u))) auf = u;
        if (auf) return { stage: 'auf', auf, topColour: top };
        return { stage: 'pll', case: PLLMAP[canon(c, pllSig, true)], topColour: top };
      }
      return { stage: 'oll', case: OLLMAP[canon(c, ollSig, false)], topColour: top };
    }
    return { stage: 'f2l' };
  }
  // does `st` show the same OLL/PLL case as `target` (ignoring AUF / orientation)?
  function matchesCase(st, target, kind) {
    const d = detect(st);
    return d.stage === kind && d.case === target;
  }
  return { toFacelets, fromFacelets, detect, isSolved, matchesCase, OLLMAP, PLLMAP };
})();
if (typeof module !== 'undefined') module.exports = Detect;
