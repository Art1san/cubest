// ---------- F2L cases: recognition of the front-right pair from the cube state ----------
const F2L = (() => {
  const N = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };
  const centre = (st, n) => Cube.at(st, n, n).c;
  const ORIENTS = [];
  for (const b of ['', 'x', 'x2', "x'", 'z', "z'"]) for (const y of ['', 'y', 'y2', "y'"]) ORIENTS.push((b + ' ' + y).trim());
  const SLOT_FR = '1,1', OTHERS = ['1,-1', '-1,1', '-1,-1'];
  // where the front-right corner and edge are, and which way they face; the same for any colour scheme
  function rawKey(o) {
    const Bc = centre(o, N.D), Fc = centre(o, N.F), Rc = centre(o, N.R), byPos = {};
    for (const s of o) (byPos[s.p.join(',')] ??= []).push(s);
    const parts = [];
    for (const [pos, ss] of Object.entries(byPos)) {
      const cols = ss.map(s => s.c).sort().join('');
      const role = ss.length === 3 && cols === [Bc, Fc, Rc].sort().join('') ? 'c' : ss.length === 2 && cols === [Fc, Rc].sort().join('') ? 'e' : null;
      if (!role) continue;
      for (const s of ss) parts.push(role + (s.c === Bc ? 'b' : s.c === Fc ? 'f' : 'r') + '@' + s.p.join(',') + '/' + s.n.join(','));
    }
    return parts.sort().join(' ');
  }
  // canonical over top-layer turns (an F2L case doesn't depend on U adjustments)
  function key(o) { let best = null, c = Cube.clone(o); for (let k = 0; k < 4; k++) { const r = rawKey(c); if (best === null || r < best) best = r; c = Cube.apply(c, 'U'); } return best; }
  function readyIn(o) { if (!Analyze.crossDone(o)) return false; const s = Analyze.solvedSlots(o); return !s.includes(SLOT_FR) && OTHERS.every(k => s.includes(k)); }
  const CASES = [], BYKEY = {};
  function add(c) { CASES.push(c); BYKEY[c.key] = c; }
  const TO_BOTTOM = { U: 'x2', D: '', F: "x'", B: 'x', R: "z'", L: 'z' };
  const orientsWithBottom = b => ['', 'y', 'y2', "y'"].map(y => (TO_BOTTOM[b] + ' ' + y).trim());
  // which F2L case is on the cube (cross + three slots solved, one open); bottom = the cross face, if known
  function detect(st, bottom) {
    for (const r of (bottom ? orientsWithBottom(bottom) : ORIENTS)) {
      const o = r ? Cube.apply(Cube.clone(st), r) : st;
      if (!readyIn(o)) continue;
      const c = BYKEY[key(o)];
      if (c) return { case: c, top: centre(st, N.U) === centre(o, N.U) ? 'U' : Object.keys(N).find(f => centre(st, N[f]) === centre(o, N.U)) };
    }
    return null;
  }
  function done(st, bottom) {
    for (const r of (bottom ? [TO_BOTTOM[bottom]] : ['', 'x', 'x2', "x'", 'z', "z'"])) { const o = r ? Cube.apply(Cube.clone(st), r) : st; if (Analyze.crossDone(o) && Analyze.solvedSlots(o).length === 4) return true; }
    return false;
  }
  // a pair step in a timed solve: which case was it? Compares the state before and after the step.
  function caseForPair(before, after, bottomFace) {
    const tb = { U: 'x2', D: '', F: "x'", B: 'x', R: "z'", L: 'z' }[bottomFace];
    for (const yy of ['', 'y', 'y2', "y'"]) {
      const r = (tb + ' ' + yy).trim(), b = r ? Cube.apply(Cube.clone(before), r) : before, a = r ? Cube.apply(Cube.clone(after), r) : after;
      if (!Analyze.crossDone(b)) continue;
      if (!Analyze.solvedSlots(b).includes(SLOT_FR) && Analyze.solvedSlots(a).includes(SLOT_FR)) return BYKEY[key(b)] || 'advanced';
    }
    return null;
  }
  return { key, readyIn, add, detect, done, caseForPair, CASES, BYKEY };
})();
if (typeof module !== 'undefined') module.exports = F2L;
