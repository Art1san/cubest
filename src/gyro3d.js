// ---------- Live 3D cube (gyro-driven) ----------
const Q = {
  id: () => ({ w: 1, x: 0, y: 0, z: 0 }),
  mul: (a, b) => ({ w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w }),
  conj: q => ({ w: q.w, x: -q.x, y: -q.y, z: -q.z }),
  axis: (ax, deg) => { const h = deg * Math.PI / 360, s = Math.sin(h); return { w: Math.cos(h), x: ax[0] * s, y: ax[1] * s, z: ax[2] * s }; },
  nlerp: (a, b, t) => { const d = a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z, k = d < 0 ? -1 : 1; const r = { w: a.w + (k * b.w - a.w) * t, x: a.x + (k * b.x - a.x) * t, y: a.y + (k * b.y - a.y) * t, z: a.z + (k * b.z - a.z) * t }; const l = Math.hypot(r.w, r.x, r.y, r.z); return { w: r.w / l, x: r.x / l, y: r.y / l, z: r.z / l }; },
  rot: (q, v) => { const p = Q.mul(Q.mul(q, { w: 0, x: v[0], y: v[1], z: v[2] }), Q.conj(q)); return [p.x, p.y, p.z]; },
};
// Gyro axes point to R, B, U; the cube model uses x=R, y=U, z=F.
const fromGyro = g => ({ w: g.w, x: g.x, y: g.z, z: -g.y });
// Home view: standard hold (white on top, green in front), tilted so the top, front and right show.
const HOME = Q.mul(Q.axis([1, 0, 0], 24), Q.axis([0, 1, 0], -34));
const HOME_BACK = Q.mul(Q.axis([1, 0, 0], -24), Q.axis([0, 1, 0], 146));
const G = { q: null, q0: null, shown: Q.id(), raf: 0, live: false, buf: [], tLast: 0, tFrame: 0 };
const tangents = n => n[0] ? [[0, 0, 1], [0, 1, 0]] : n[1] ? [[1, 0, 0], [0, 0, 1]] : [[1, 0, 0], [0, 1, 0]];
function cube3D(st, rq) {
  const pr = v => { const r = Q.rot(rq, v); return [r[0], -r[1], r[2]]; };
  const pts = (c, u, v, k) => [[-k, -k], [k, -k], [k, k], [-k, k]].map(([a, b]) => pr([c[0] + a * u[0] + b * v[0], c[1] + a * u[1] + b * v[1], c[2] + a * u[2] + b * v[2]]));
  const poly = (ps, fill, extra = '') => `<polygon points="${ps.map(p => p[0].toFixed(3) + ',' + p[1].toFixed(3)).join(' ')}" fill="${fill}" ${extra}/>`;
  let body = '', stick = '';
  for (const n of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
    if (Q.rot(rq, n)[2] <= 0.02) continue;
    const [u, v] = tangents(n);
    body += poly(pts(n.map(x => x * 1.5), u, v, 1.53), 'var(--body)', 'stroke="var(--body)" stroke-width=".08" stroke-linejoin="round"');
  }
  for (const s of st) {
    if (Q.rot(rq, s.n)[2] <= 0.02) continue;
    const [u, v] = tangents(s.n), c = s.p.map((x, i) => x + s.n[i] * 0.5), app = PHYS[s.c];
    stick += poly(pts(c, u, v, 0.455), COL[app], 'stroke-linejoin="round"');
    const m = pr(c);
    if (app !== 'U') stick += lab(m[0].toFixed(3), m[1].toFixed(3), app, 0.46);
  }
  return `<svg viewBox="-2.75 -2.75 5.5 5.5" class="iso" role="img" aria-label="Your cube">${body}${stick}</svg>`;
}

// ---- canvas renderer: persistent canvases mounted into <div class="cv" data-cv="…"> placeholders
const CV = {};
const CV_HOME = { sm: () => HOME, tm: () => HOME, sf: () => HOME, sb: () => HOME_BACK };
let cssCol = null, cssColAt = 0;
function colours() {
  const now = performance.now();
  if (!cssCol || now - cssColAt > 500) {
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
    cssCol = { U: v('--cY'), D: v('--cW'), F: v('--cG'), B: v('--cB'), R: v('--cO'), L: v('--cR'), body: v('--body') }; cssColAt = now;
  }
  return cssCol;
}
// Painter. When a layer is turning (anim = { axis, ang: { '-1': rad, '0': rad, '1': rad } }) the cube is drawn as
// three slabs along that axis. Each slab is a convex block and the slabs are separated by planes, so drawing
// them from the farthest to the nearest is exactly right.
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
// Orbit the walkthrough with a pointer, touch or the arrow keys.
function bindOrbit(canvas, scene, redraw) {
  let drag;
  function orbit(x, y) {
    scene.view = Q.mul(Q.axis(AXES[0], y), Q.mul(Q.axis(AXES[1], x), scene.view));
    redraw(scene);
  }
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY];
  };
  canvas.onlostpointercapture = () => { drag = null; };
  canvas.onpointermove = e => {
    if (!drag || !e.isPrimary) return;
    orbit((e.clientX - drag[0]) * .65, (e.clientY - drag[1]) * .65);
    drag = [e.clientX, e.clientY];
  };
  canvas.onkeydown = e => {
    const delta = { ArrowUp:[0,-15], ArrowDown:[0,15], ArrowLeft:[-15,0], ArrowRight:[15,0] }[e.key];
    if (delta) { e.preventDefault(); orbit(...delta); }
  };
}
function paint(cv, st, rq, anim, options) {
  // Existing replay and training canvases pass true for green dots. A
  // walkthrough provides the pixel dimensions and camera scale instead.
  const viewport = typeof options === 'object' ? options : null;
  const dpr = window.devicePixelRatio || 1, w = cv.clientWidth || 200;
  const px = viewport?.width || Math.round(w*dpr), py = viewport?.height || px;
  // A fresh canvas is 300 × 150, so its width can already match while its height does not.
  if (cv.width !== px) cv.width = px;
  if (cv.height !== py) cv.height = py;
  const ctx = cv.getContext('2d'), C = colours(), s = viewport?.scale || px / 5.5;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, px, py);
  ctx.setTransform(s, 0, 0, s, px / 2, viewport?.cy ?? py / 2);
  ctx.lineJoin = 'round';
  ctx.font = '700 0.46px "JetBrains Mono", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const fillPoly = (ps, col, strokeW) => { ctx.beginPath(); ps.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); if (strokeW) { ctx.strokeStyle = col; ctx.lineWidth = strokeW; ctx.stroke(); } };
  function sticker(ps,col,n) {
    if (!viewport) return fillPoly(ps,col,.03);
    // Lightly round the edges on the larger walkthrough canvas.
    const near=(p,q)=>[p[0]*.9+q[0]*.1,p[1]*.9+q[1]*.1];
    ctx.beginPath();
    ps.forEach((p,i)=>{
      const a=near(p,ps[(i+3)%4]),b=near(p,ps[(i+1)%4]);
      if (i) ctx.lineTo(...a); else ctx.moveTo(...a);
      ctx.quadraticCurveTo(...p,...b);
    });
    ctx.closePath();ctx.fillStyle=col;ctx.fill();
    // The same overhead key light as the hands. Keep the colour marks
    // above the lighting pass so letters and dots retain their contrast.
    const light=Math.max(0,-.51*n[0]+.72*n[1]+.47*n[2]);
    const shine=Math.max(0,-.297*n[0]+.419*n[1]+.858*n[2])**24;
    const shade=ctx.createLinearGradient(-1.88,-1.89,2,2);
    shade.addColorStop(0,'rgba(255,255,255,'+(.03+.11*light+.18*shine)+')');
    shade.addColorStop(.47,'rgba(224,238,255,'+(.07*light+.065*shine)+')');
    shade.addColorStop(1,'rgba(13,19,31,'+(.19-.12*light)+')');
    ctx.fillStyle=shade;ctx.fill();
    if (n[2]>.095) {
      // Feather the raised lip of the sticker from light to shadow.
      const p=ps[0],q=ps[2],x=(p[0]+q[0])*.5,y=(p[1]+q[1])*.5;
      const rim=ctx.createLinearGradient(x-.19,y-.29,x+.19,y+.29);
      rim.addColorStop(0,'rgba(255,255,255,'+(.19+.26*light)+')');
      rim.addColorStop(1,'rgba(12,15,22,.35)');
      ctx.strokeStyle=rim;ctx.lineWidth=.023*Math.sqrt(n[2]);ctx.stroke();
    }
  }
  // draw one convex block: body box [lo, hi] on each axis, plus the stickers that belong to it, all turned by q
  const block = (q, lo, hi, stickers) => {
    const rot = v => Q.rot(q, v);
    const quad = (c, u, v, ku, kv) => [[-ku, -kv], [ku, -kv], [ku, kv], [-ku, kv]].map(([a, b]) => { const r = rot([c[0] + a * u[0] + b * v[0], c[1] + a * u[1] + b * v[1], c[2] + a * u[2] + b * v[2]]); return [r[0], -r[1]]; });
    const mid = [0, 1, 2].map(i => (lo[i] + hi[i]) / 2), half = [0, 1, 2].map(i => (hi[i] - lo[i]) / 2);
    for (const n of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
      if (rot(n)[2] <= 0.02) continue;
      const i = n.findIndex(x => x), [u, v] = tangents(n), iu = u.findIndex(x => x), iv = v.findIndex(x => x);
      const c = mid.slice(); c[i] += n[i] * half[i];
      fillPoly(quad(c, u, v, half[iu] + 0.03, half[iv] + 0.03), C.body, 0.08);
    }
    for (const st1 of stickers) {
      const normal=rot(st1.n), facing=normal[2];
      if (facing <= 0.02) continue;
      const [u, v] = tangents(st1.n), c = st1.p.map((x, i) => x + st1.n[i] * 0.5), app = PHYS[st1.c];
      const radius=viewport ? .467 : .455;
      sticker(quad(c,u,v,radius,radius),C[app],normal);
      // Keep the letter or dot inside its own sticker as a layer turns
      // edge-on. A face normal's z component gives its foreshortening.
      if (CB ? app==='U' : app!=='F') continue;
      const m=rot(c), size=viewport ? Math.min(1,facing/(CB ? .39 : .34)) : 1;
      ctx.save();ctx.translate(m[0],-m[1]);ctx.scale(size,size);
      if (CB) {
        ctx.fillStyle=DARKST[app] ? '#fff' : '#15181d';
        ctx.fillText(LET[app],0,.02);
      } else {
        ctx.beginPath();ctx.arc(0,0,.12,0,2*Math.PI);
        ctx.fillStyle='#fff';ctx.fill();
        ctx.strokeStyle='#15181d';ctx.lineWidth=.045;ctx.stroke();
      }
      ctx.restore();
    }
  };
  if (!anim) return block(rq, [-1.5, -1.5, -1.5], [1.5, 1.5, 1.5], st);
  const ax = anim.axis, A = AXES[ax];
  // nearest slab last: if the axis points towards the viewer, +1 is nearest
  const order = Q.rot(rq, A)[2] >= 0 ? [-1, 0, 1] : [1, 0, -1];
  for (const k of order) {
    const lo = [-1.5, -1.5, -1.5], hi = [1.5, 1.5, 1.5]; lo[ax] = k - 0.5; hi[ax] = k + 0.5;
    const ang = anim.ang[k] || 0, q = ang ? Q.mul(rq, { w: Math.cos(ang / 2), x: A[0] * Math.sin(ang / 2), y: A[1] * Math.sin(ang / 2), z: A[2] * Math.sin(ang / 2) }) : rq;
    block(q, lo, hi, st.filter(s => s.p[ax] === k));
  }
}
// ---- turn animation: the app's logic updates instantly; only the picture plays turns from a queue
const ANIM = { D: null, queue: [], cur: null, mode: 'smooth' };
try { ANIM.mode = localStorage.getItem('cfop-lab-anim') || (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'smooth'); } catch (e) {}
const ANIM_MS = { smooth: 90, fast: 60 };
const FACE_AX = { R: [0, 1], L: [0, -1], U: [1, 1], D: [1, -1], F: [2, 1], B: [2, -1] };
function animReset() { ANIM.queue = []; ANIM.cur = null; ANIM.D = null; }
function animPush(m, now) {
  if (ANIM.mode === 'off') return;
  if (!ANIM.D) { ANIM.D = Cube.clone(SM.st); Cube.apply(ANIM.D, Cube.invert(m)); } // start from the state before this turn
  ANIM.queue.push({ m, t: now });
  if (ANIM.log) ANIM.log.push({ k: 'in', t: now });
  kickGyro();
}
function animNext(now) {
  const Qu = ANIM.queue; if (!Qu.length) return null;
  // fall too far behind: apply the older turns instantly
  while (Qu.length > 3) { Cube.apply(ANIM.D, Qu.shift().m); if (ANIM.log) ANIM.log.push({ k: 'out', t: now, skipped: true }); }
  const first = Qu.shift(), [ax, side] = FACE_AX[first.m[0]], moves = [first.m], ang = {};
  const turn = m => { const [, sd] = FACE_AX[m[0]], cw = !m.endsWith("'"); ang[sd] = (ang[sd] || 0) + (cw ? -1 : 1) * sd * Math.PI / 2; };
  turn(first.m);
  // merge what can play together: a second quarter turn of the same face (R R = R2), and the opposite face
  // arriving at the same moment (how a slice move like M reaches the app)
  while (Qu.length) {
    const n = Qu[0], [ax2, side2] = FACE_AX[n.m[0]];
    if (ax2 !== ax) break;
    if (side2 === side && n.m === first.m && moves.filter(x => x === first.m).length < 2) { moves.push(Qu.shift().m); turn(n.m); continue; }
    if (side2 !== side && n.t - first.t < 45 && !moves.some(x => FACE_AX[x[0]][1] === side2)) { moves.push(Qu.shift().m); turn(n.m); continue; }
    break;
  }
  const quarters = Math.max(...Object.values(ang).map(a => Math.round(Math.abs(a) / (Math.PI / 2))));
  const dur = ANIM_MS[ANIM.mode] * (quarters > 1 ? 1.5 : 1) / (1 + 1.2 * Qu.length);
  return { ax, ang, moves, t0: now, dur };
}
function animStep(now) {
  if (ANIM.mode === 'off') { animReset(); return null; }
  if (ANIM.cur && now - ANIM.cur.t0 >= ANIM.cur.dur) { for (const m of ANIM.cur.moves) { Cube.apply(ANIM.D, m); if (ANIM.log) ANIM.log.push({ k: 'out', t: now }); } ANIM.cur = null; }
  if (!ANIM.cur) ANIM.cur = animNext(now);
  if (!ANIM.cur) return null;
  const t = Math.min(1, (now - ANIM.cur.t0) / ANIM.cur.dur), e = 1 - Math.pow(1 - t, 3); // ease out
  const ang = {}; for (const k in ANIM.cur.ang) ang[k] = ANIM.cur.ang[k] * e;
  return { axis: ANIM.cur.ax, ang };
}
const animBusy = () => !!(ANIM.cur || ANIM.queue.length);
function cubeSlot(key, label) { return `<div class="cv" data-cv="${key}" role="img" aria-label="${label || 'Your cube'}"></div>`; }
function drawCubes(now) {
  now = now || performance.now();
  const a = animStep(now);
  if (!animBusy() && ANIM.D) ANIM.D = null; // idle: show the real state
  const st = ANIM.D || SM.st;
  document.querySelectorAll('.cv[data-cv]').forEach(slot => {
    const key = slot.dataset.cv;
    let cv = CV[key]; if (!cv) { cv = CV[key] = document.createElement('canvas'); cv.className = 'cubecanvas'; }
    if (cv.parentNode !== slot) slot.appendChild(cv);
    paint(cv, st, Q.mul(CV_HOME[key](), G.shown), a);
  });
}
new MutationObserver(() => { if (document.querySelector('.cv[data-cv]:empty')) drawCubes(); }).observe(document.body, { childList: true, subtree: true });
window.addEventListener('resize', () => drawCubes());
// Unfolded net (U on top; L F R B across; D below), in the cube's own frame: white top, green front.
function netSVG(st) {
  const f = Detect.toFacelets(st), POS = { U: [3, 0], L: [0, 3], F: [3, 3], R: [6, 3], B: [9, 3], D: [3, 6] };
  let r = '';
  'URFDLB'.split('').forEach((face, k) => {
    const [ox, oy] = POS[face];
    r += `<rect x="${ox + 0.04}" y="${oy + 0.04}" width="2.92" height="2.92" rx=".18" fill="var(--body)"/>`;
    for (let i = 0; i < 9; i++) {
      const x = ox + (i % 3) + 0.1, y = oy + ((i / 3) | 0) + 0.1, app = PHYS[f[k * 9 + i]];
      r += `<rect x="${x}" y="${y}" width=".8" height=".8" rx=".1" fill="${COL[app]}"/>` + (app !== 'U' ? lab(x + 0.4, y + 0.42, app, 0.42) : '');
    }
  });
  return `<svg viewBox="-0.1 -0.1 12.2 9.2" class="net" role="img" aria-label="Scramble layout">${r}</svg>`;
}
// Gyro motion: show the orientation ~60 ms in the past, interpolated between real readings,
// with light smoothing. Measured on real recordings this moves about 3x more evenly than chasing each reading.
const GYRO_DELAY = 60;
function bufferedQ(now) {
  const b = G.buf, tt = now - GYRO_DELAY;
  if (!b.length) return G.q;
  for (let i = b.length - 1; i > 0; i--) if (b[i - 1].t <= tt) { const a = b[i - 1], c = b[i]; return c.t <= tt ? c.q : Q.nlerp(a.q, c.q, (tt - a.t) / Math.max(1, c.t - a.t)); }
  return b[0].q;
}
// Steadier view. Measured on real recordings: face turns jolt the cube's motion sensor, so the orientation it
// reports swings 20-30 degrees during a burst of turns and settles back once turning stops. And the sensor has
// no compass, so small heading errors pile up over a session. Two fixes:
// 1. Hold: while turns are coming in, keep the view at the orientation from just before them, unless the cube
//    clearly rotates (past HOLD_MAX), which is a real rotation and is followed at once.
// 2. Straighten: when the cube is held still and within STRAIGHT_MAX of a square pose (a face to the front,
//    as cubers hold it), ease the reference so the view sits exactly square. Small errors no longer pile up.
const HOLD_MS = 350, HOLD_MAX = 40, STRAIGHT_MAX = 20, STILL_MS = 500, STILL_DEG = 5;
const qAng = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z))) * 180 / Math.PI;
const SQUARE = (() => { const ups = [Q.id(), Q.axis([1, 0, 0], 90), Q.axis([1, 0, 0], 180), Q.axis([1, 0, 0], -90), Q.axis([0, 0, 1], 90), Q.axis([0, 0, 1], -90)];
  const out = []; for (const u of ups) for (let k = 0; k < 4; k++) out.push(Q.mul(u, Q.axis([0, 1, 0], 90 * k))); return out; })();
function straightOn() { try { return localStorage.getItem('cfop-lab-straight') !== '0'; } catch (e) { return true; } }
function gyroOnTurn(now) { if (!G.hold && G.q) G.hold = bufferedQ(now); G.holdT = now; kickGyro(); }
function gyroLoop(now) {
  G.raf = 0;
  const dt = G.tFrame ? Math.min(100, now - G.tFrame) : 16; G.tFrame = now;
  let q = bufferedQ(now);
  if (G.hold) {
    if (now - G.holdT > HOLD_MS || (q && qAng(G.hold, q) > HOLD_MAX)) G.hold = null;   // turning stopped, or a real rotation
    else q = G.hold;
  }
  if (q && G.q0 && !G.hold && straightOn() && now - (G.stillT || 0) > STILL_MS && now - (G.holdT || 0) > HOLD_MS + 300) {
    const T = Q.mul(Q.conj(G.q0), q); let best = null, bd = 1e9;
    for (const A of SQUARE) { const d = qAng(T, A); if (d < bd) { bd = d; best = A; } }
    if (bd > 0.2 && bd < STRAIGHT_MAX) {
      const q0 = Q.nlerp(G.q0, Q.mul(q, Q.conj(best)), 1 - Math.exp(-dt / 350));
      G.straightened = (G.straightened || 0) + qAng(G.q0, q0); G.q0 = q0;
    }
  }
  const target = q && G.q0 ? Q.mul(Q.conj(G.q0), q) : Q.id();
  G.shown = Q.nlerp(G.shown, target, 1 - Math.exp(-dt / 25));
  drawCubes(now);
  const settled = Math.abs(G.shown.w * target.w + G.shown.x * target.x + G.shown.y * target.y + G.shown.z * target.z) > 0.999995;
  if (now - G.tLast < 400 || !settled || animBusy() || G.hold) G.raf = requestAnimationFrame(gyroLoop); else G.tFrame = 0;
}
const kickGyro = () => { if (!G.raf) G.raf = requestAnimationFrame(gyroLoop); };
function resetView() {
  if (!G.q) return;
  try { if (G.q0) { const T = Q.mul(Q.conj(G.q0), G.q); let bd = 1e9; for (const A of SQUARE) bd = Math.min(bd, qAng(T, A));
    SmartCube.log(`view reset: was ${bd.toFixed(1)}° off square · straightened ${(G.straightened || 0).toFixed(1)}° since last reset · straighten ${straightOn() ? 'on' : 'off'}`); } } catch (e) {}
  G.q0 = G.q; G.hold = null; G.straightened = 0; kickGyro();
}
SmartCube.on('gyro', g => {
  const now = performance.now();
  const prevQ = G.q; G.q = fromGyro(g); G.tLast = now;
  // "Still" allows the small wobble of a cube held in the hand: up to STILL_DEG from where it settled
  if (!G.stillQ || qAng(G.stillQ, G.q) > STILL_DEG) { G.stillT = now; G.stillQ = G.q; }
  G.buf.push({ t: now, q: G.q }); if (G.buf.length > 24) G.buf.shift();
  if (!G.live) { G.live = true; if (!G.q0) G.q0 = G.q; smUpdate(); }
  if (typeof TM !== 'undefined' && TM.rot && TM.phase === 'running') Rot.feed(TM.rot, G.q, now);
  if (typeof CM !== 'undefined' && CM && CM.rot && (CM.phase === 'ready' || CM.phase === 'running')) Rot.feed(CM.rot, G.q, now);
  Drills.gyro(now);
  kickGyro();
});
