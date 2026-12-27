// Sticker-level 3x3 simulator. Axes: x→R, y→U, z→F.
const Cube = (() => {
  const FACES = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };
  function solved() {
    const st = [];
    for (const [f, n] of Object.entries(FACES))
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) {
          let p;
          if (n[0]) p = [n[0], a, b];
          else if (n[1]) p = [a, n[1], b];
          else p = [a, b, n[2]];
          st.push({ p, n: [...n], c: f, o: [...p] });
        }
    return st;
  }
  function rot(v, ax, dir) {
    const [x, y, z] = v;
    if (ax === 0) return dir > 0 ? [x, -z, y] : [x, z, -y];
    if (ax === 1) return dir > 0 ? [z, y, -x] : [-z, y, x];
    return dir > 0 ? [-y, x, z] : [y, -x, z];
  }
  const all = () => true;
  const M = {
    R: [0, -1, p => p[0] === 1], L: [0, 1, p => p[0] === -1], M: [0, 1, p => p[0] === 0],
    U: [1, -1, p => p[1] === 1], D: [1, 1, p => p[1] === -1], E: [1, 1, p => p[1] === 0],
    F: [2, -1, p => p[2] === 1], B: [2, 1, p => p[2] === -1], S: [2, -1, p => p[2] === 0],
    r: [0, -1, p => p[0] >= 0], l: [0, 1, p => p[0] <= 0], u: [1, -1, p => p[1] >= 0],
    d: [1, 1, p => p[1] <= 0], f: [2, -1, p => p[2] >= 0], b: [2, 1, p => p[2] <= 0],
    x: [0, -1, all], y: [1, -1, all], z: [2, -1, all],
  };
  function parse(alg) {
    return alg.replace(/[()\[\]]/g, ' ').trim().split(/\s+/).filter(Boolean).map(t => {
      const m = t.match(/^([RLUDFBMESxyzrludfb])(w?)(\d*)('?)$/);
      if (!m) throw new Error('Bad token ' + t);
      let face = m[1];
      if (m[2]) face = face.toLowerCase();
      let n = m[3] ? parseInt(m[3]) : 1;
      if (m[4]) n = -n;
      return { face, n: ((n % 4) + 4) % 4 };
    });
  }
  function apply(st, alg) {
    for (const { face, n } of parse(alg)) {
      const [ax, dir, pred] = M[face];
      for (let i = 0; i < n; i++)
        for (const s of st) if (pred(s.p)) { s.p = rot(s.p, ax, dir); s.n = rot(s.n, ax, dir); }
    }
    return st;
  }
  function invert(alg) {
    return parse(alg).reverse().map(({ face, n }) => {
      const k = (4 - n) % 4;
      return face + (k === 2 ? '2' : k === 3 ? "'" : '');
    }).filter(t => !/^[A-Za-z]$/.test(t) || true).join(' ');
  }
  const eq = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  function at(st, p, n) { return st.find(s => eq(s.p, p) && eq(s.n, n)); }
  const clone = st => st.map(s => ({ p: [...s.p], n: [...s.n], c: s.c, o: [...s.o] }));
  const ROTS = [];
  for (const a of ['', 'x', 'x2', "x'", 'z', "z'"]) for (const b of ['', 'y', 'y2', "y'"]) ROTS.push((a + ' ' + b).trim());
  function normalize(st) {
    for (const r of ROTS) {
      const c = r ? apply(clone(st), r) : clone(st);
      if (at(c, [0, 1, 0], [0, 1, 0]).c === 'U' && at(c, [0, 0, 1], [0, 0, 1]).c === 'F') return c;
    }
    throw new Error('normalize failed');
  }
  // the case an algorithm solves, viewed with U on top / F in front
  function caseOf(alg) { return normalize(apply(solved(), invert(alg))); }
  function f2lSolved(st) {
    return st.every(s => s.p[1] === 1 || at(st, s.n, s.n).c === s.c);
  }
  function topFaceDone(st) {
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) if (at(st, [x, 1, z], [0, 1, 0]).c !== 'U') return false;
    return true;
  }
  // Read top layer: U grid [row z=-1..1][col x=-1..1], and side rows left→right as seen facing that side
  function topLayer(st) {
    const U = [];
    for (let z = -1; z <= 1; z++) { const row = []; for (let x = -1; x <= 1; x++) row.push(at(st, [x, 1, z], [0, 1, 0])); U.push(row); }
    const side = (n, pts) => pts.map(p => at(st, p, n));
    return {
      U,
      F: side([0, 0, 1], [[-1, 1, 1], [0, 1, 1], [1, 1, 1]]),
      R: side([1, 0, 0], [[1, 1, 1], [1, 1, 0], [1, 1, -1]]),
      B: side([0, 0, -1], [[1, 1, -1], [0, 1, -1], [-1, 1, -1]]),
      L: side([-1, 0, 0], [[-1, 1, -1], [-1, 1, 0], [-1, 1, 1]]),
    };
  }
  // Animation uses the simulator's predicates, including slices, wide moves and whole-cube turns.
  function turnGeometry({face, n}) {
    const [axis, dir, moves] = M[face];
    const layers = [-1, 0, 1].filter(i => { const p = [0, 0, 0]; p[axis] = i; return moves(p); });
    return { axis, layers, angle: (n === 3 ? -1 : n) * dir * Math.PI / 2 };
  }
  return { solved, apply, invert, parse, at, clone, normalize, caseOf, f2lSolved, topFaceDone, topLayer, eq, turnGeometry };
})();
if (typeof module !== 'undefined') module.exports = Cube;
