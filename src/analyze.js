// Solve analysis: splits (cross, F2L pairs, OLL, PLL), cases, 2-look detection, pauses and turn speed.
const Analyze = (() => {
  const FACES = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };
  const TO_BOTTOM = { U: 'x2', D: '', F: "x'", B: 'x', R: "z'", L: 'z' };
  const centre = (st, n) => Cube.at(st, n, n).c;
  const match = (st, s) => s.c === centre(st, s.n);
  // orient a state so the face whose centre has colour c is at the bottom
  function bottomOn(st, c) {
    for (const f of Object.keys(FACES)) if (centre(st, FACES[f]) === c) return TO_BOTTOM[f] ? Cube.apply(Cube.clone(st), TO_BOTTOM[f]) : Cube.clone(st);
    return null;
  }
  const at = (st, p) => st.filter(s => s.p[0] === p[0] && s.p[1] === p[1] && s.p[2] === p[2]);
  const pieceOk = (st, p) => at(st, p).every(s => match(st, s));
  const CROSS = [[0, -1, 1], [0, -1, -1], [1, -1, 0], [-1, -1, 0]];
  const SLOTS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  function crossDone(o) { return CROSS.every(p => pieceOk(o, p)); }
  function slotsDone(o) { return SLOTS.filter(([x, z]) => pieceOk(o, [x, -1, z]) && pieceOk(o, [x, 0, z])).length; }
  function topOriented(o) { const c = centre(o, [0, 1, 0]); return o.filter(s => s.p[1] === 1 && s.n[1] === 1).every(s => s.c === c); }
  function topEdgesOriented(o) { const c = centre(o, [0, 1, 0]); return [[0, 1, 1], [0, 1, -1], [1, 1, 0], [-1, 1, 0]].every(p => Cube.at(o, p, [0, 1, 0]).c === c); }
  function cornersPermuted(o) { const t = Cube.topLayer(o); return [t.F, t.R, t.B, t.L].every(r => r[0].c === r[2].c); }
  const isSolved = st => st.every(s => match(st, s));

  // states[i] = cube state after move i (states[0] = scrambled state before the first move); times[i] matching (ms)
  function analyze(states, times, moves) {
    const n = states.length - 1, t0 = times[1] ?? times[0];
    const colours = ['U', 'D', 'F', 'B', 'R', 'L'];
    let best = null;
    for (const c of colours) {
      let cross = -1, f2l = -1;
      for (let i = 1; i <= n; i++) {
        const o = bottomOn(states[i], c);
        if (cross < 0 && crossDone(o)) cross = i;
        if (cross >= 0 && slotsDone(o) === 4 && crossDone(o)) { f2l = i; break; }
      }
      if (f2l < 0) continue;
      if (!best || f2l < best.f2l || (f2l === best.f2l && cross < best.cross)) best = { c, cross, f2l };
    }
    const end = n, total = times[end] - t0;
    const r = { total, moves: n, bottom: best && best.c, cross: null, f2l: null, oll: null, pll: null, pairs: [], ollCase: null, pllCase: null, twoLookOLL: false, twoLookPLL: false, pause: null, stageMoves: {} };
    if (!best) return r;
    // pairs: time each extra slot is first completed after the cross
    let have = 0;
    for (let i = best.cross; i <= best.f2l; i++) {
      const o = bottomOn(states[i], best.c);
      const k = crossDone(o) ? slotsDone(o) : 0;
      while (k > have) { r.pairs.push(i); have++; }
    }
    let oll = -1;
    for (let i = best.f2l; i <= n; i++) { const o = bottomOn(states[i], best.c); if (Cube.f2lSolved(o) && topOriented(o)) { oll = i; break; } }
    const T = i => times[i] - t0;
    r.cross = T(best.cross); r.f2l = T(best.f2l) - T(best.cross);
    r.pairTimes = r.pairs.map((i, k) => T(i) - (k ? T(r.pairs[k - 1]) : T(best.cross)));
    if (oll >= 0) { r.oll = T(oll) - T(best.f2l); r.pll = T(end) - T(oll); }
    const dF = Detect.detect(states[best.f2l]); if (dF.stage === 'oll') r.ollCase = dF.case && dF.case.id; else if (dF.stage === 'pll') r.ollCase = 'skip';
    if (oll >= 0) { const dO = Detect.detect(states[oll]); r.pllCase = dO.stage === 'pll' ? dO.case && dO.case.id : 'skip'; }
    // 2-look: an in-between state with the top edges oriented (OLL) or the corners permuted (PLL)
    if (oll > best.f2l) {
      const s0 = bottomOn(states[best.f2l], best.c);
      if (!topEdgesOriented(s0)) for (let i = best.f2l + 1; i < oll; i++) { const o = bottomOn(states[i], best.c); if (Cube.f2lSolved(o) && topEdgesOriented(o)) { r.twoLookOLL = true; break; } }
    }
    if (oll >= 0 && oll < end) {
      const s0 = bottomOn(states[oll], best.c);
      if (!cornersPermuted(s0)) for (let i = oll + 1; i < end; i++) { const o = bottomOn(states[i], best.c); if (Cube.f2lSolved(o) && topOriented(o) && cornersPermuted(o) && !isSolved(o)) { r.twoLookPLL = true; break; } }
    }
    // pauses during F2L (between cross done and F2L done)
    let longest = 0, sum = 0, count = 0;
    for (let i = best.cross + 1; i <= best.f2l; i++) { const g = times[i] - times[i - 1]; if (g > longest) longest = g; if (g >= 600) { sum += g; count++; } }
    r.pause = { longest, sum, count };
    // move counts per stage (half-turn metric: consecutive same-face turns count once)
    const htm = (a, b) => { let k = 0, prev = ''; for (let i = a + 1; i <= b; i++) { const f = moves[i - 1][0]; if (f !== prev) k++; prev = f; } return k; };
    r.stageMoves = { cross: htm(0, best.cross), f2l: htm(best.cross, best.f2l), oll: oll >= 0 ? htm(best.f2l, oll) : null, pll: oll >= 0 ? htm(oll, end) : null };
    r.htm = htm(0, end);
    r.idx = { cross: best.cross, pairs: r.pairs.slice(), f2l: best.f2l, oll, end };
    return r;
  }
  const solvedSlots = o => SLOTS.filter(([x, z]) => pieceOk(o, [x, -1, z]) && pieceOk(o, [x, 0, z])).map(s => s.join(','));
  return { analyze, bottomOn, crossDone, slotsDone, solvedSlots, isSolved };
})();
if (typeof module !== 'undefined') module.exports = Analyze;
