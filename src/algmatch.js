// Which algorithm did the solver use? Compares turns as the smart cube sees them (face turns only)
// to each known option, allowing any holding angle, slice/wide moves, and top-layer adjustments.
const AlgMatch = (() => {
  const AX = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 }, AXF = [['U', 'D'], ['R', 'L'], ['F', 'B']];
  const OPPF = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
  const amt = t => t.endsWith('2') ? 2 : t.endsWith("'") ? 3 : 1;
  const tok = (f, a) => f + (a === 2 ? '2' : a === 3 ? "'" : '');
  // merge commuting runs (same axis), fixed face order inside a run; repeat until stable
  function canon(tokens) {
    let seq = tokens.filter(Boolean).map(t => ({ f: t[0], a: amt(t) }));
    for (let pass = 0; pass < 8; pass++) {
      const out = []; let i = 0, changed = false;
      while (i < seq.length) {
        const ax = AX[seq[i].f], sums = {}; let n = 0;
        while (i < seq.length && AX[seq[i].f] === ax) { sums[seq[i].f] = ((sums[seq[i].f] || 0) + seq[i].a) % 4; i++; n++; }
        const g = AXF[ax].filter(f => sums[f]).map(f => ({ f, a: sums[f] }));
        if (g.length !== n) changed = true;
        out.push(...g);
      }
      seq = out; if (!changed) break;
    }
    return seq.map(g => tok(g.f, g.a));
  }
  // strip top-layer adjustments (U turns) at either end
  // strip top-layer adjustments (U turns) at either end; a U and a D commute, so look through the whole U/D run at each end
  const stripU = s => {
    let a = 0; while (a < s.length && AX[s[a][0]] === 0) a++;
    let b = s.length; while (b > a && AX[s[b - 1][0]] === 0) b--;
    const head = s.slice(0, a).filter(t => t[0] !== 'U'), tail = s.slice(b).filter(t => t[0] !== 'U');
    return [...head, ...s.slice(a, b), ...tail];
  };
  // the 4 ways to relabel cube faces so that `top` becomes U
  const MAPS = {};
  for (const r of ['', 'x', 'x2', "x'", 'z', "z'"]) for (const y of ['', 'y', 'y2', "y'"]) {
    const rot = (r + ' ' + y).trim(), st = rot ? Cube.apply(Cube.solved(), rot) : Cube.solved(), map = {};
    for (const [pos, n] of Object.entries({ U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] })) map[Cube.at(st, n, n).c] = pos;
    (MAPS[Object.keys(map).find(k => map[k] === 'U')] ??= []).push(map);
  }
  function lev(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  const optionKey = alg => stripU(canon(faceOnly(alg).split(' '))).join(' ');
  // same algorithm started from a different angle counts as the same option
  const sameKey = alg => { const fo = faceOnly(alg).split(' ').filter(Boolean); return MAPS.U.map(m => stripU(canon(fo.map(t => m[t[0]] + t.slice(1)))).join(' ')).sort()[0]; };
  // userMoves: cube-frame quarter turns; top: cube face holding the last layer
  function match(userMoves, top, options) {
    let best = null;
    for (const map of MAPS[top] || []) {
      const u = stripU(canon(userMoves.map(m => map[m[0]] + m.slice(1))));
      options.forEach((alg, i) => {
        const o = optionKey(alg).split(' ').filter(Boolean), dist = lev(u, o);
        if (!best || dist < best.dist || (dist === best.dist && i < best.index)) best = { index: i, dist, len: o.length, user: u, map };
      });
    }
    if (!best) return null;
    best.exact = best.dist === 0;
    best.close = !best.exact && best.dist <= Math.max(1, Math.round(best.len * 0.25));
    return best;
  }
  return { match, canon, stripU, optionKey, sameKey, OPPF, MAPS };
})();
if (typeof module !== 'undefined') module.exports = AlgMatch;
