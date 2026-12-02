// Cube rotations from the gyro: the cube counts as rotated when it settles within 30° of a new
// 90°/180° orientation (relative to how it was held) and stays there for 180 ms. Wrist tilts and
// wobble from turning stay well under that, so they don't count.
const Rot = (() => {
  const QM = Q;
  const HOLD = 180, NEAR = 30 * Math.PI / 180;
  const R = [];
  const add = (q, name) => R.push({ q, name });
  add(QM.id(), '');
  for (const [ax, n] of [[[1, 0, 0], 'x'], [[0, 1, 0], 'y'], [[0, 0, 1], 'z']]) { add(QM.axis(ax, 90), n); add(QM.axis(ax, 180), n + '2'); add(QM.axis(ax, -90), n); }
  for (const d of [[1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]]) { const l = Math.sqrt(3), ax = d.map(v => v / l); add(QM.axis(ax, 120), 'tilt'); add(QM.axis(ax, -120), 'tilt'); }
  for (const d of [[1, 1, 0], [1, -1, 0], [1, 0, 1], [1, 0, -1], [0, 1, 1], [0, 1, -1]]) { const l = Math.SQRT2, ax = d.map(v => v / l); add(QM.axis(ax, 180), 'tilt'); }
  const ang = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z)));
  function nearest(rel) { let k = 0, best = 9; R.forEach((r, i) => { const a = ang(rel, r.q); if (a < best) { best = a; k = i; } }); return { k, a: best }; }
  function start(q, t) { return { ref: q, cand: -1, candT: 0, t0: t, list: [], last: t }; }
  function commit(tr) { tr.list.push({ t: Math.round(tr.candT - tr.t0), a: R[tr.cand].name }); tr.ref = QM.mul(tr.ref, R[tr.cand].q); tr.cand = -1; }
  function feed(tr, q, t) {
    tr.last = t;
    const n = nearest(QM.mul(QM.conj(tr.ref), q));
    if (n.k === 0 || n.a > NEAR) { tr.cand = -1; return; }
    if (n.k !== tr.cand) { tr.cand = n.k; tr.candT = t; return; }
    if (t - tr.candT >= HOLD) commit(tr);
  }
  // no new gyro reading (the cube is sitting still): count a rotation that has been held long enough
  function tick(tr, t) { if (tr.cand > 0 && t - tr.candT >= HOLD) commit(tr); }
  // split the rotations by stage using the solve's stage end times (ms from the start)
  function byStage(list, ends) {
    const out = { cross: 0, f2l: 0, oll: 0, pll: 0, total: list.length };
    for (const r of list) { const k = r.t <= ends.cross ? 'cross' : r.t <= ends.f2l ? 'f2l' : ends.oll != null && r.t <= ends.oll ? 'oll' : ends.oll != null ? 'pll' : 'oll'; out[k]++; }
    return out;
  }
  // The gyro names rotations by the cube's own axes (x = red/orange, y = white/yellow, z = green/blue).
  // Rename them for the solver: turning about the cross axis is y; anything about a horizontal axis is x/z.
  function label(list, bottom) {
    const crossAx = { U: 'y', D: 'y', R: 'x', L: 'x', F: 'z', B: 'z' }[bottom] || 'y';
    return list.map(r => r.a === 'tilt' ? { t: r.t, a: 'x/z' } : { t: r.t, a: (r.a[0] === crossAx ? 'y' : 'x/z') + (r.a.endsWith('2') ? '2' : '') });
  }
  return { start, feed, tick, byStage, label, R };
})();
if (typeof module !== 'undefined') module.exports = Rot;
