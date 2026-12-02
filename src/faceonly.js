// Rewrite an algorithm into outer-face turns only (no rotations, slices or wide moves), as a smart cube sees it.
function faceOnly(alg) { return faceOnlyRun(alg).text; }
// After the turns of `alg`, which starting-frame face sits at each position (U, R, ...) — to name a fix-up turn
// the way the solver is holding the cube at that point (it changes after a rotation or a wide move).
function faceOnlyFrame(alg) { return faceOnlyRun(alg).map; }
function faceOnlyRun(alg) {
  let map = { U: 'U', D: 'D', F: 'F', B: 'B', R: 'R', L: 'L' };
  const ROT = { x: { U: 'F', F: 'D', D: 'B', B: 'U' }, y: { F: 'R', R: 'B', B: 'L', L: 'F' }, z: { R: 'U', U: 'L', L: 'D', D: 'R' } };
  const rotate = (ax, n) => { for (let i = 0; i < n; i++) { const m = { ...map }; for (const [to, from] of Object.entries(ROT[ax])) m[to] = map[from]; map = m; } };
  // wide/slice = outer face(s) + rotation
  const EXP = { r: [['L', 1]], l: [['R', 1]], u: [['D', 1]], d: [['U', 1]], f: [['B', 1]], b: [['F', 1]], M: [['R', 1], ['L', 3]], E: [['U', 1], ['D', 3]], S: [['F', 3], ['B', 1]] };
  const ROTOF = { r: ['x', 1], l: ['x', 3], u: ['y', 1], d: ['y', 3], f: ['z', 1], b: ['z', 3], M: ['x', 3], E: ['y', 3], S: ['z', 1] };
  const out = [];
  for (const { face, n } of Cube.parse(alg)) {
    if (!n) continue;
    if ('xyz'.includes(face)) { rotate(face, n); continue; }
    if ('UDFBRL'.includes(face)) { out.push([map[face], n]); continue; }
    for (const [f, k] of EXP[face]) out.push([map[f], (k * n) % 4]);
    rotate(ROTOF[face][0], (ROTOF[face][1] * n) % 4);
  }
  // merge consecutive turns of the same face (and commuting opposite pairs)
  const res = [];
  for (const [f, n] of out) {
    const last = res[res.length - 1];
    if (last && last[0] === f) { last[1] = (last[1] + n) % 4; if (!last[1]) res.pop(); }
    else res.push([f, n]);
  }
  return { text: res.map(([f, n]) => f + (n === 2 ? '2' : n === 3 ? "'" : '')).join(' '), map };
}
if (typeof module !== 'undefined') module.exports = faceOnly;
// The case an algorithm solves, worked out from the physical face turns. This handles algorithms that
// rotate the whole cube part-way (like the V perm's y): the case is shown at the angle you start from.
Cube.caseOf = alg => Cube.apply(Cube.solved(), Cube.invert(faceOnly(alg)));
