// ---------- Guide: the best CFOP solution from the cube's current state, white cross on the bottom ----------
// The search runs on "reference stickers": one sticker per piece is enough to know where the piece is and how it
// is turned. Moves are facelet permutations taken from the cube simulator, so there are no hand-written tables.
// Frame: the solver's view (white bottom, yellow top, green front) in Kociemba facelet order URFDLB.

// Pure engine: runs in a Web Worker (or on the page if workers aren't available). `PERM[m][i]` = where the sticker
// at facelet i goes after move m (18 moves: U U2 U' R … B').
function GuideEngine(PERM) {
  const MOVES = []; 'URFDLB'.split('').forEach(f => ['', '2', "'"].forEach(s => MOVES.push(f + s)));
  const FACE = m => 'URFDLB'.indexOf(MOVES[m][0]);
  const OPP = [3, 4, 5, 0, 1, 2];
  const CF = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
  const EF = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
  const EDGE_F = EF.flat(), CORN_F = CF.flat();
  const eIdx = new Int8Array(54).fill(-1), cIdx = new Int8Array(54).fill(-1);
  EDGE_F.forEach((f, i) => eIdx[f] = i); CORN_F.forEach((f, i) => cIdx[f] = i);
  // moves on compact edge-sticker (24) and corner-sticker (24) indices
  const eMv = MOVES.map((_, m) => Int8Array.from(EDGE_F, f => eIdx[PERM[m][f]]));
  const cMv = MOVES.map((_, m) => Int8Array.from(CORN_F, f => cIdx[PERM[m][f]]));
  // cross: the white (D) sticker of edges DF, DR, DB, DL; slots: corner's white sticker + the pair edge's F/B sticker
  const CROSS_HOME = [28, 32, 34, 30].map(f => eIdx[f]);                    // DF DR DB DL
  const SLOTS = [                                                            // name, corner white sticker, edge sticker
    { name: 'front-right', c: 29, e: 23 }, { name: 'front-left', c: 27, e: 21 },
    { name: 'back-left', c: 33, e: 50 }, { name: 'back-right', c: 35, e: 48 },
  ].map(s => ({ name: s.name, c: cIdx[s.c], e: eIdx[s.e] }));
  // breadth-first distance tables
  const crossKey = a => ((a[0] * 24 + a[1]) * 24 + a[2]) * 24 + a[3];
  const crossD = new Uint8Array(331776).fill(255);
  { let fr = [CROSS_HOME.slice()]; crossD[crossKey(fr[0])] = 0;
    for (let d = 0; fr.length; d++) { const nx = []; for (const s of fr) for (let m = 0; m < 18; m++) { const t = s.map(x => eMv[m][x]), k = crossKey(t); if (crossD[k] === 255) { crossD[k] = d + 1; nx.push(t); } } fr = nx; } }
  const F2L_MOVES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 13, 14, 15, 16, 17];      // everything but D
  const NO_B = F2L_MOVES.filter(m => MOVES[m][0] !== 'B');
  const RUL = F2L_MOVES.filter(m => 'RUL'.includes(MOVES[m][0]));
  const pairD = SLOTS.map(sl => {
    const T = new Uint8Array(576).fill(255); let fr = [[sl.c, sl.e]]; T[sl.c * 24 + sl.e] = 0;
    for (let d = 0; fr.length; d++) { const nx = []; for (const [c, e] of fr) for (const m of F2L_MOVES) { const c2 = cMv[m][c], e2 = eMv[m][e], k = c2 * 24 + e2; if (T[k] === 255) { T[k] = d + 1; nx.push([c2, e2]); } } fr = nx; }
    return T;
  });
  // where each tracked sticker is, from a facelet string (letters = the face whose colour the sticker has)
  function locate(f) {
    const findEdge = (a, b, want) => { for (const [x, y] of EF) { if (f[x] === a && f[y] === b) return want === 0 ? x : y; if (f[x] === b && f[y] === a) return want === 0 ? y : x; } return -1; };
    const findCorner = (cols, want) => { for (const t of CF) { const got = t.map(i => f[i]); if (got.slice().sort().join('') === cols.slice().sort().join('')) return t[got.indexOf(cols[want])]; } return -1; };
    const cross = [['D', 'F'], ['D', 'R'], ['D', 'B'], ['D', 'L']].map(([a, b]) => eIdx[findEdge(a, b, 0)]);
    const pairs = [['D', 'F', 'R', 'F', 'R'], ['D', 'L', 'F', 'F', 'L'], ['D', 'B', 'L', 'B', 'L'], ['D', 'R', 'B', 'B', 'R']]
      .map(([d, x, y, e1, e2]) => ({ c: cIdx[findCorner([d, x, y], 0)], e: eIdx[findEdge(e1, e2, 0)] }));
    return { cross, pairs };
  }
  const crossDone = st => st.cross.every((x, i) => x === CROSS_HOME[i]);
  const slotDone = (st, k) => st.pairs[k].c === SLOTS[k].c && st.pairs[k].e === SLOTS[k].e;
  function crossSolution(st) {
    let cur = st.cross.slice(), out = [];
    const order = [4, 5, 3, 6, 7, 8, 0, 1, 2, 9, 10, 11, 12, 13, 14, 15, 16, 17]; // prefer R, F, U, D, L, B
    for (let guard = 0; crossD[crossKey(cur)] > 0 && guard < 12; guard++) {
      const d = crossD[crossKey(cur)];
      for (const m of order) { const t = cur.map(x => eMv[m][x]); if (crossD[crossKey(t)] === d - 1 && (!out.length || FACE(m) !== FACE(out[out.length - 1]))) { out.push(m); cur = t; break; } }
    }
    return out.map(m => MOVES[m]);
  }
  // Uniformly sample one of the cross positions at the requested exact depth.
  // Reuse the distance table, even at depth 8 where rejection sampling is slow.
  function sampleCross(depth) {
    let key = -1, count = 0;
    for (let k = 0; k < crossD.length; k++) {
      if (crossD[k] !== depth) continue;
      count++;
      if (Math.random() * count < 1) key = k;
    }
    if (key < 0) return [];
    const cross = new Array(4);
    for (let i = 3; i >= 0; i--) { cross[i] = key % 24; key = Math.floor(key / 24); }
    return crossSolution({ cross });
  }
  // IDA*: solve pair `k` while keeping the cross and every already-solved pair
  function pairSolution(st, k, moveSet, maxDepth) {
    const keep = [0, 1, 2, 3].filter(j => j !== k && slotDone(st, j));
    const cr = st.cross.slice(), pc = [st.pairs[k].c, st.pairs[k].e], kp = keep.map(j => [st.pairs[j].c, st.pairs[j].e]);
    const h = () => { let v = Math.max(crossD[crossKey(cr)], pairD[k][pc[0] * 24 + pc[1]]); for (let i = 0; i < kp.length; i++) v = Math.max(v, pairD[keep[i]][kp[i][0] * 24 + kp[i][1]]); return v; };
    const path = []; let nodes = 0;
    function dfs(g, bound, last) {
      const hv = h(); if (hv === 0) return true;
      if (g + hv > bound || ++nodes > 3e6) return false;
      for (const m of moveSet) {
        const f = FACE(m); if (f === last || (last >= 0 && OPP[f] === last && f > last)) continue;
        const sc = cr.slice(), sp = pc.slice(), sk = kp.map(x => x.slice());
        for (let i = 0; i < 4; i++) cr[i] = eMv[m][cr[i]];
        pc[0] = cMv[m][pc[0]]; pc[1] = eMv[m][pc[1]];
        for (const x of kp) { x[0] = cMv[m][x[0]]; x[1] = eMv[m][x[1]]; }
        path.push(m);
        if (dfs(g + 1, bound, f)) return true;
        path.pop(); for (let i = 0; i < 4; i++) cr[i] = sc[i]; pc[0] = sp[0]; pc[1] = sp[1]; kp.forEach((x, i) => { x[0] = sk[i][0]; x[1] = sk[i][1]; });
      }
      return false;
    }
    for (let b = h(); b <= maxDepth; b++) if (dfs(0, b, -1)) return path.map(m => MOVES[m]);
    return null;
  }
  // the best next step: cross first, then the shortest pair (fewer B and F turns breaks ties; B-free if it costs at most one move)
  function plan(f) {
    const st = locate(f);
    if (st.cross.some(x => x < 0) || st.pairs.some(p => p.c < 0 || p.e < 0)) return { stage: 'invalid' };
    if (!crossDone(st)) return { stage: 'cross', moves: crossSolution(st) };
    const open = [0, 1, 2, 3].filter(k => !slotDone(st, k));
    if (!open.length) return { stage: 'll' };
    const cands = [];
    // human-friendly: R, U and L turns if they cost at most 2 extra moves, then adding F (1 extra), else anything
    const humanCost = mv => mv.length + 0.6 * mv.filter(m => m[0] === 'B').length + 0.35 * mv.filter(m => m[0] === 'F').length + 0.15 * mv.filter(m => m.endsWith('2') && m[0] !== 'U').length;
    for (const k of open) {
      const any = pairSolution(st, k, F2L_MOVES, 13); if (!any) continue;
      const opts = [any];
      const rul = pairSolution(st, k, RUL, any.length + 2); if (rul) opts.push(rul);
      if (!rul || rul.length > any.length) { const nb = pairSolution(st, k, NO_B, any.length + 1); if (nb) opts.push(nb); }
      opts.sort((a, b) => humanCost(a) - humanCost(b));
      cands.push({ slot: SLOTS[k].name, moves: opts[0], cost: humanCost(opts[0]) });
    }
    cands.sort((a, b) => a.cost - b.cost);
    return cands.length ? { stage: 'f2l', slot: cands[0].slot, moves: cands[0].moves, others: cands.slice(1).map(c => ({ slot: c.slot, n: c.moves.length })), done: 4 - open.length } : { stage: 'stuck' };
  }
  function request({ f, depth }) {
    if (depth == null) return plan(f);
    return { restore: crossSolution(locate(f)), moves: sampleCross(depth) };
  }
  return { plan, request, MOVES };
}

// ---------- page side: tables from the simulator, the worker, and the live guide ----------
const Guide = (() => {
  const MOVES = []; 'URFDLB'.split('').forEach(f => ['', '2', "'"].forEach(s => MOVES.push(f + s)));
  let perm = null, worker = null, local = null, seq = 0;
  const pending = new Map();
  function permTables() {
    if (perm) return perm;
    const ids = Array.from({ length: 54 }, (_, i) => String.fromCharCode(48 + i)).join('');
    perm = MOVES.map(m => { const t = Detect.toFacelets(Cube.apply(Detect.fromFacelets(ids), m)), p = new Array(54); for (let j = 0; j < 54; j++) p[t.charCodeAt(j) - 48] = j; return p; });
    return perm;
  }
  function ensure() {
    if (worker || local) return;
    const P = permTables();
    try {
      const src = `${GuideEngine.toString()}\nconst E = GuideEngine(${JSON.stringify(P)});\nonmessage = e => postMessage({ id: e.data.id, r: E.request(e.data) });`;
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      try { worker = new Worker(url); } finally { URL.revokeObjectURL(url); }
      worker.onmessage = e => {
        const item = pending.get(e.data.id);
        pending.delete(e.data.id);
        if (item) item.resolve(e.data.r);
      };
      // A worker can fail after construction, e.g. when blob execution is blocked.
      // Finish any outstanding Guide or drill requests with the local engine.
      worker.onerror = e => {
        e.preventDefault();
        worker.terminate(); worker = null; local = GuideEngine(P);
        for (const { args, resolve } of pending.values()) resolve(local.request(args));
        pending.clear();
      };
    } catch (e) { worker = null; local = GuideEngine(P); }
  }
  // facelets in the solver's frame (white bottom, green front): the cube model has white on top, so turn it over (z2)
  function solverFacelets(st) {
    const d = Cube.apply(Cube.clone(st), 'z2'), raw = Detect.toFacelets(d);
    const map = {}; 'URFDLB'.split('').forEach((f, i) => { map[raw[i * 9 + 4]] = f; });
    return raw.split('').map(c => map[c] || '?').join('');
  }
  function request(args) {
    ensure();
    return new Promise(resolve => {
      if (local) return resolve(local.request(args));
      const id = ++seq;
      pending.set(id, { args, resolve });
      worker.postMessage({ id, ...args });
    });
  }
  const plan = st => request({ f: solverFacelets(st) });
  const sampleCross = (f, depth) => request({ f, depth });
  return { plan, solverFacelets, ensure, sampleCross };
})();

// ---------- Guide mode in the timer: shows the next step while you solve and follows your turns ----------
const GD = { ll2: (() => { try { return localStorage.getItem('cfop-lab-guide-ll') === '2'; } catch (e) { return false; } })(), on: (() => { try { return localStorage.getItem('cfop-lab-guide') === '1'; } catch (e) { return false; } })(), plan: null, tr: null, busy: false, ver: 0, used: false };
// hoisted helpers, safe to call before this part of the file has run (first paint)
function guideChecked() { try { return GD.on; } catch (e) { return false; } }
function guideLL2() { try { return GD.ll2; } catch (e) { return false; } }
function guideUsed() { try { return GD.used; } catch (e) { return false; } }
const guideOn = () => GD.on && SM.conn === 'connected';
function guideReset() { GD.ver++; GD.plan = null; GD.tr = null; GD.busy = false; GD.used = false; GD.hold = 0; }
// How you hold the cube: `hold` = y turns from green in front. Moves are planned with green in front and then
// renamed for your hold, the way a solver rotates to bring a pair to the front instead of turning the back.
const Y1 = { R: 'F', F: 'L', L: 'B', B: 'R', U: 'U', D: 'D' }, Y1INV = { F: 'R', L: 'F', B: 'L', R: 'B', U: 'U', D: 'D' };
const yName = (h, m) => { let f = m[0]; for (let i = 0; i < ((h % 4) + 4) % 4; i++) f = Y1[f]; return f + m.slice(1); };
const yBack = (h, m) => { let f = m[0]; for (let i = 0; i < ((h % 4) + 4) % 4; i++) f = Y1INV[f]; return f + m.slice(1); };
const ROT_TOK = ['', 'y', 'y2', "y'"];
// How you're holding the cube right now, from the gyro (the same orientation the 3D cube shows).
// Returns { h, whiteDown } or null when there's no recent gyro data.
function gyroHold() {
  if (typeof G === 'undefined' || !G.live || !G.q0 || performance.now() - G.tLast > 1500) return null;
  const q = Q.mul(Q.conj(G.q0), G.q), N = { U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] };
  let up = null, front = null, bu = -9, bf = -9;
  for (const [f, n] of Object.entries(N)) { const r = Q.rot(q, n); if (r[1] > bu) { bu = r[1]; up = f; } if (r[2] > bf) { bf = r[2]; front = f; } }
  const whiteDown = up === 'D';   // the cube model has white on U, so yellow (D) up means white is on the bottom
  return { whiteDown, h: whiteDown ? { F: 0, R: 1, B: 2, L: 3 }[PHYS[front]] : null };
}
const SLOT_NAMES = ['front-right', 'front-left', 'back-left', 'back-right'];
const slotFor = (name, h) => SLOT_NAMES[(SLOT_NAMES.indexOf(name) + h) % 4];
// pick the hold that makes these moves easiest (R, U, L; few F, B or D), counting the cost of rotating to it
function bestHold(moves, from, slot) {
  const FC = { U: 1, R: 1, L: 1.15, F: 1.5, B: 2.6, D: 2.3 }, RC = [0, 1.2, 2, 1.2], SC = { 'front-right': 0, 'front-left': 0.4, 'back-right': 1.6, 'back-left': 1.8 };
  let best = from, bestC = Infinity;
  for (let h = 0; h < 4; h++) {
    const c = moves.reduce((a, m) => a + FC[yName(h, m)[0]] + (m.endsWith('2') ? 0.1 : 0), 0) + RC[(h - from + 4) % 4] + (slot ? SC[slotFor(slot, h)] : 0);
    if (c < bestC - 1e-9) { bestC = c; best = h; }
  }
  return best;
}
function guideStart() { guideReset(); const gh = gyroHold(); if (gh && gh.h != null) GD.hold = gh.h; if (guideOn()) { GD.used = true; TM.usedGuide = true; guideReplan(); } }
// the last layer: your chosen algorithm for the case, with the top-layer turn it needs first (and after, for PLL)
function guideLL(st, h = GD.hold || 0) {
  const d = Detect.detect(st), disp = Cube.apply(Cube.clone(st), ['z2', ROT_TOK[h]].filter(Boolean).join(' ')), AUF = ['', 'U', 'U2', "U'"];
  const topDone = c => { const f = Detect.toFacelets(c); return f.slice(0, 9).split('').every(x => x === f[4]); };
  if (d.stage === 'solved') return { stage: 'done', moves: [] };
  if (d.stage === 'auf') { for (const v of AUF.slice(1)) if (Detect.isSolved(Cube.apply(Cube.clone(disp), v))) return { stage: 'auf', moves: [yBack(h, v)], shown: [v] }; }
  // 2-look: edges then corners for OLL, corners then edges for PLL, with your chosen algorithms for each step
  if (GD.ll2 && (d.stage === 'oll' || d.stage === 'pll') && d.case) {
    const EDGES_ONLY = ['Ua', 'Ub', 'H', 'Z'];
    const edgesUp = c => { const f = Detect.toFacelets(c); return [1, 3, 5, 7].every(i => f[i] === f[4]); };
    let step = null;
    if (d.stage === 'oll' && !d.case.twoLook) step = { look: 1, cands: EOC, ok: after => edgesUp(after), what: 'orient the edges' };
    if (d.stage === 'pll' && !EDGES_ONLY.includes(d.case.id)) step = { look: 1, cands: ['T', 'Y', 'Aa'].map(id => PLL.find(c => c.id === id)).filter(Boolean), ok: after => { const x = Detect.detect(after); return x.stage === 'solved' || x.stage === 'auf' || (x.stage === 'pll' && x.case && EDGES_ONLY.includes(x.case.id)); }, what: 'solve the corners' };
    if (step) for (const c of step.cands) for (const u of AUF) {
      const alg = myAlg(c), full = [u, alg].filter(Boolean).join(' '), fo = faceOnly(full);
      if (step.ok(Cube.apply(Cube.clone(disp), fo))) {
        const toks = full.split(' ').filter(Boolean), pre = toks.map((_, k) => faceOnly(toks.slice(0, k + 1).join(' ')).split(' ').filter(Boolean).length);
        return { stage: d.stage, c, alg, moves: fo.split(' ').filter(Boolean).map(m => yBack(h, m)), toks, tokenHold: h, pre, pre0: u, look: 1, what: step.what };
      }
    }
  }
  if ((d.stage === 'oll' || d.stage === 'pll') && d.case) {
    const alg = myAlg(d.case);
    for (const u of AUF) for (const v of d.stage === 'pll' ? AUF : ['']) {
      const full = [u, alg, v].filter(Boolean).join(' '), fo = faceOnly(full);
      const after = Cube.apply(Cube.clone(disp), fo);
      if (d.stage === 'oll' ? topDone(after) : Detect.isSolved(after)) {
        const toks = full.split(' ').filter(Boolean), pre = toks.map((_, k) => faceOnly(toks.slice(0, k + 1).join(' ')).split(' ').filter(Boolean).length);
        const two = GD.ll2 ? { look: 2, what: d.stage === 'oll' ? 'orient the corners' : 'solve the edges' } : {};
        return { stage: d.stage, c: d.case, alg, moves: fo.split(' ').filter(Boolean).map(m => yBack(h, m)), toks, tokenHold: h, pre, pre0: u, post: v, ...two };
      }
    }
  }
  return { stage: 'lost' };
}
async function guideReplan() {
  const v = ++GD.ver; GD.busy = true; guidePaint();
  const st = Cube.clone(SM.st);
  let p = await Guide.plan(st);
  if (v !== GD.ver) return;
  if (p.stage === 'll') p = guideLL(st);
  if (p.stage === 'cross') { p.hold = GD.hold; p.shown = p.moves.map(m => yName(p.hold, m)); }
  if (p.stage === 'f2l') { p.hold = bestHold(p.moves, GD.hold, p.slot); p.rot = ROT_TOK[(p.hold - GD.hold + 4) % 4]; p.shown = p.moves.map(m => yName(p.hold, m)); }
  GD.plan = p; GD.tr = p.moves && p.moves.length ? makeTracker(p.moves.join(' ')) : null; GD.busy = false;
  guidePaint();
}
// every turn: follow the plan; if you went another way (or finished the step), plan again from where the cube is
function guideOnMove(m) {
  if (!guideOn() || !GD.used) return;
  if (!GD.tr || GD.busy) { guideReplan(); return; }
  const gh = gyroHold();
  if (gh && gh.h != null) GD.hold = gh.h;                                // the gyro says how you're holding it
  else if (GD.plan && GD.plan.hold != null) GD.hold = GD.plan.hold;     // no gyro: assume you followed the rotation
  trackSeq(GD.tr, PHYS[m[0]] + m.slice(1));
  if (GD.tr.pending.some(g => g.fix) || !GD.tr.pending.length) guideReplan();
}
function guidePanelHTML() {
  if (!guideOn() || !GD.used || !['inspect', 'ready', 'running'].includes(TM.phase)) return '';
  const p = GD.plan;
  if (!p || (GD.busy && !p)) return `<div class="guide" aria-live="polite"><p class="gd-h">Working out the best solution…</p></div>`;
  const STAGE = { cross: 'Cross', f2l: 'F2L', oll: 'OLL', pll: 'PLL', auf: 'Last turn', done: 'Solved', lost: 'Last layer', invalid: 'Guide', stuck: 'Guide' };
  let head = '', seq = '', note = '';
  const doneN = GD.tr ? GD.tr.done : 0;
  const tok = (t, done, cur) => `<span class="mv ${done ? 'done' : cur ? 'cur' : ''}"${cur ? ' aria-current="step"' : ''}${colour(t)}>${esc(t)}</span>`;
  // which way the moves are named: how you're holding it now (gyro), or the planned hold if we can't tell
  const gh = gyroHold(), live = !!(gh && gh.h != null);
  let frame = p.hold != null ? p.hold : GD.hold, rot = p.rot;
  if (live && (p.stage === 'cross' || p.stage === 'f2l')) { frame = GD.hold; const need = p.stage === 'f2l' ? (p.hold - GD.hold + 4) % 4 : 0; rot = need && doneN === 0 ? ROT_TOK[need] : ''; }
  // A last-layer algorithm keeps the grip in which it was written, even if the gyro sees a regrip.
  const letters = Object.fromEntries(Object.entries(LET).map(([face, letter]) => [yName(p.tokenHold ?? frame, face), letter]));
  const colour = moveColours(letters);
  const shownNow = p.moves && (p.stage === 'cross' || p.stage === 'f2l') ? p.moves.map(m => yName(frame, m)) : null;
  if (gh && !gh.whiteDown) note = 'Hold the cube with white on the bottom.';
  if (p.stage === 'cross') { head = `${p.moves.length ? `${p.moves.length} move${p.moves.length === 1 ? '' : 's'}` : 'Done'} · white on the bottom${frame ? '' : ', green in front'}`; }
  if (p.stage === 'f2l') {
    head = rot ? `Next pair: <b>rotate ${esc(rot)}</b> to bring it to the <b>${esc(slotFor(p.slot, p.hold))}</b>${live ? ', or solve it from here' : ''} · ${p.moves.length} moves · ${p.done} of 4 done`
      : `Next pair: <b>${esc(slotFor(p.slot, frame))} slot</b> · ${p.moves.length} moves · ${p.done} of 4 done`;
    if (!note && p.others && p.others.length) note = 'Other pairs (as you hold it now): ' + p.others.map(o => `${slotFor(o.slot, GD.hold)} ${o.n}`).join(', ');
  }
  if (p.stage === 'oll' || p.stage === 'pll') {
    const nm = String(p.c.id).startsWith('EO') ? p.c.name : p.stage === 'oll' ? 'Case ' + String(p.c.id).replace(/^OLL\s*/, '') : p.c.id + ' perm';
    head = `${p.look ? `<b>Step ${p.look} of 2:</b> ${esc(p.what)} · ` : ''}<b>${esc(nm)}</b>${p.c.name && !String(p.c.id).startsWith('EO') ? ' · ' + esc(p.c.name) : ''} · your algorithm${p.pre0 ? ` (turn the top ${esc(p.pre0)} first)` : ''}`;
  }
  if (p.stage === 'auf') head = 'Just turn the top layer';
  if (p.stage === 'done') head = 'Solved';
  if (['lost', 'invalid', 'stuck'].includes(p.stage)) head = "Can't plan from this position";
  if (p.toks) { let cur = -1; seq = p.toks.map((t, j) => { const d = (GD.tr && !GD.tr.pending.length) || p.pre[j] <= doneN && (j === 0 || p.pre[j] > p.pre[j - 1] || p.pre[j] < doneN); if (!d && cur < 0) cur = j; return tok(t, d, j === cur); }).join(''); }
  else if (p.moves && p.moves.length) {
    // with a rotation pending (no gyro), name the moves for after the rotation; with the gyro, for how you hold it now
    const shown = live ? (shownNow || p.shown || p.moves) : (rot ? p.moves.map(m => yName(p.hold, m)) : shownNow || p.shown || p.moves);
    seq = (rot ? `<span class="mv rot ${doneN > 0 ? 'done' : 'cur'}">${esc(rot)}</span>` : '')
      + toGroups(shown.join(' ')).map((g, i) => tok(gName(g), i < doneN, i === doneN && !(rot && doneN === 0))).join('');
  }
  return `<div class="guide${GD.busy ? ' busy' : ''}" aria-live="polite"><p class="gd-h"><span class="gd-stage" data-cfop="${p.stage}">${STAGE[p.stage] || 'Guide'}</span> ${head}</p>${seq ? `<div class="scr live gd-seq">${seq}</div>` : ''}${note ? `<p class="hint gd-note">${note}</p>` : ''}</div>`;
}
function guidePaint() { const el = document.querySelector('.guide'); if (el) el.outerHTML = guidePanelHTML() || '<div class="guide" hidden></div>'; else if (guideOn() && GD.used && typeof timerUpdate === 'function' && timerActive()) timerUpdate(); }
document.addEventListener('change', e => {
  if (e.target.id === 'tm-guide-ll') {
    GD.ll2 = e.target.value === '2'; historyStore.preference('cfop-lab-guide-ll', GD.ll2 ? '2' : '1');
    if (GD.plan && ['oll', 'pll', 'auf'].includes(GD.plan.stage)) { const np = guideLL(Cube.clone(SM.st)); GD.plan = np; GD.tr = np.moves && np.moves.length ? makeTracker(np.moves.join(' ')) : null; guidePaint(); }
    return;
  }
  if (e.target.id !== 'tm-guide') return;
  GD.on = e.target.checked; historyStore.preference('cfop-lab-guide', GD.on ? '1' : '0');
  if (GD.on && SM.conn !== 'connected') toast('Guide needs a connected smart cube');
  if (GD.on && ['inspect', 'ready', 'running'].includes(TM.phase)) { guideStart(); timerUpdate(); } else { guideReset(); rerender(); }
});

setInterval(() => {
  try {
    if (!guideOn() || !GD.used || !GD.plan || !['inspect', 'ready', 'running'].includes(TM.phase)) return;
    const gh = gyroHold(); if (!gh || gh.h == null || gh.h === GD.hold) return;
    GD.hold = gh.h;
    const p = GD.plan;
    if (['oll', 'pll', 'auf'].includes(p.stage) && (!GD.tr || GD.tr.done === 0)) { const np = guideLL(Cube.clone(SM.st)); GD.plan = np; GD.tr = np.moves && np.moves.length ? makeTracker(np.moves.join(' ')) : null; }
    guidePaint();
  } catch (e) {}
}, 250);
