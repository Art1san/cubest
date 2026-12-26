// Standalone player. Only the practice panel listens to physical moves.
// The recorded state is always indexed in the cube's fixed hardware frame.
const Replay = (() => {
  let active = null;
  function available(s, r) {
    return !s.manual && r?.ok && !!r.states && r.moves.length > 0 &&
      r.moves.every(m => /^[URFDLB]['2]?$/.test(m)) && Detect.isSolved(r.states.at(-1));
  }
  function timed(s, r) {
    return s.ts?.length === r.moves.length && s.ts.every((t, i) =>
      Number.isFinite(t) && t >= 0 && (!i || t >= s.ts[i-1])) && s.ts.at(-1) > 0;
  }
  const symbols = {
    start: 'M5 5v14M19 5 9 12l10 7Z', back: 'M15 5l-7 7 7 7',
    next: 'M9 5l7 7-7 7', play: 'M7 4v16l12-8Z', pause: 'M8 5v14M16 5v14',
    reset: 'M4 5v6h6M4 11a8 8 0 1 1 2 7'
  };
  const icon = k => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[k]}"/></svg>`;
  const control = (k, title) => `<button data-rp="${k}" title="${title}" aria-label="${title}">${icon(k)}</button>`;
  const stepName = st => st.name.replace('Slot ', 'Pair ');
  const position = r => `${CNAME[r.crossColour]} down · ${CNAME[PHYS[Cube.at(r.frame.st, FACE_N.F, FACE_N.F).c]]} front`;
  function markup(s, r) {
    if (!available(s, r)) return !s.manual && s.mv ? '<p>3D replay needs a complete recording that ends solved.</p>' : '';
    const n = r.moves.length;
    return `<section class="rp" aria-label="3D solve replay">
      <div class="rp-stage">
        <canvas aria-label="3D cube. Drag to rotate or use the arrow keys." role="img" tabindex="0"></canvas>
        ${control('reset', 'Reset cube view')}
        <p>${position(r)}${CB ? '' : ' · ● green stickers'}</p>
      </div>
      <div class="rp-desk">
        <div class="in-head"><h3>3D replay</h3><span class="rp-time"></span></div>
        <div class="rp-steps" role="group" aria-label="Jump to stage">${r.steps.map((st, i) =>
          `<button data-rp-step="${i}" ${st.from === st.to ? 'disabled' : ''}>${stepName(st)}</button>`).join('')}</div>
        <div class="rp-track" aria-label="Recorded turns">${r.moves.map((m, i) => {
          const name = r.frame.map[m[0]] + m.slice(1);
          return `<button data-rp-move="${i+1}" aria-label="Move ${i+1}, ${name}">${name}</button>`;
        }).join('')}</div>
        <input aria-label="Replay position" type="range" min="0" max="${n}" value="0">
        <div class="rp-controls">${control('start','Rewind')}${control('back','Previous move')}${control('play','Play')}${control('next','Next move')}
          <select aria-label="Playback speed">${[.25,.5,1,2].map(v => `<option ${v === 1 ? 'selected' : ''} value="${v}">${v}×</option>`).join('')}</select>
          <span class="rp-count"></span>
        </div>
        ${timed(s,r) ? '' : '<p>Even playback speed. Turn timestamps are incomplete.</p>'}
        <div class="rp-tools"><button class="in-link" data-rp="compare">Compare with Guide</button><button class="in-link" data-rp="retry">Retry stage</button></div>
      </div>
      <div class="rp-extra" hidden></div>
    </section>`;
  }
  function events(s, r) {
    const out = [];
    if (!timed(s, r)) return out;
    s.ts.forEach((t, i) => {
      if (i && t - s.ts[i-1] >= 600) out.push({ i, t: s.ts[i-1], label: 'Pause ' + fmtS(t - s.ts[i-1]) + 's' });
    });
    const rotations = (s.rot || []).filter(v => v.t >= 0 && v.t <= s.ts.at(-1));
    rotations.forEach((v, j) => {
      const i = s.ts.findIndex(t => t >= v.t);
      // The sensor records an axis, not the direction. Flag a possible
      // regrip when the cube rotated twice without an intervening turn.
      const again = j > 0 && v.a === rotations[j-1].a && (i === 0 || s.ts[i-1] < rotations[j-1].t);
      out.push({ i, t: v.t, label: (again ? 'Check regrip ' : 'Rotation ') + v.a });
    });
    return out.sort((a,b) => a.t - b.t);
  }
  const stepAt = (r, i) => {
    const k = r.steps.findIndex(st => i < st.to);
    return k < 0 ? r.steps.findLastIndex(st => st.from < st.to) : k;
  };
  function mount(parent, s, r) {
    const box = parent.querySelector('.rp');
    if (!box) return;
    const precise = timed(s, r), n = r.moves.length;
    const times = precise ? [0, ...s.ts] : Array.from({length: n+1}, (_, i) => i * 350);
    const p = active = { s, r, box, times, precise, n, i: 0, clock: 0, playing: false, k: 0,
      view: HOME, cv: box.querySelector('canvas'), slider: box.querySelector('input'),
      track: box.querySelector('.rp-track'), extra: box.querySelector('.rp-extra'), version: 0,
      steps: [...box.querySelectorAll('[data-rp-step]')], marks: events(s, r), frames: new Map() };
    if (p.marks.length) {
      box.querySelector('.rp-tools').insertAdjacentHTML('beforeend', `<button class="in-link" data-rp="events">Pauses &amp; rotations (${p.marks.length})</button>`);
    }
    p.slider.oninput = () => seek(p, +p.slider.value);
    box.querySelector('select').onchange = () => { p.last = performance.now(); };
    box.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.rpStep != null) return jump(+d.rpStep);
      if (d.rpMove != null) return seek(p, +d.rpMove);
      if (d.rpMark != null) {
        const m = p.marks[+d.rpMark];
        seek(p, m.i, m.t);
        return;
      }
      switch (d.rp) {
        case 'play': return toggle(p);
        case 'back': return seek(p, p.i - 1);
        case 'next': return seek(p, p.i + 1);
        case 'start': return seek(p, 0);
        case 'reset': p.view = HOME; return draw(p);
        case 'compare': return compare(p);
        case 'events': return showEvents(p);
        case 'retry': return retry(p);
        case 'dismiss': return dismiss(p);
        case 'manual': return manual(p);
      }
    };
    function orbit(x, y) {
      p.view = Q.mul(Q.axis(AXES[0], y), Q.mul(Q.axis(AXES[1], x), p.view));
      draw(p);
    }
    let drag;
    p.cv.onpointerdown = e => { p.cv.setPointerCapture(e.pointerId); drag = [e.clientX, e.clientY]; };
    p.cv.onlostpointercapture = () => { drag = null; };
    p.cv.onpointermove = e => {
      if (drag) { orbit((e.clientX - drag[0]) * .65, (e.clientY - drag[1]) * .65); drag = [e.clientX, e.clientY]; }
    };
    p.cv.onkeydown = e => {
      const delta = {ArrowUp:[0,-15],ArrowDown:[0,15],ArrowLeft:[-15,0],ArrowRight:[15,0]}[e.key];
      if (delta) { e.preventDefault(); orbit(...delta); }
    };
    p.observer = new ResizeObserver(() => { if (active === p) draw(p); });
    p.observer.observe(p.cv);
    update(p);
  }
  function draw(p) {
    const { r, i, times } = p;
    if (!p.frames.has(i)) p.frames.set(i, Cube.apply(Cube.clone(r.states[i]), r.frame.r));
    let anim;
    if (i < p.n && ANIM.mode !== 'off') {
      const dur = Math.min(ANIM_MS[ANIM.mode] || 90, times[i+1] - times[i]);
      const left = times[i+1] - p.clock;
      if (left > 0 && left < dur) {
        const m = r.moves[i], [axis, side] = FACE_AX[r.frame.map[m[0]]];
        const radians = side * (m.endsWith("'") ? 1 : m.endsWith('2') ? -2 : -1) * Math.PI / 2;
        const t = 1 - left / dur;
        anim = { axis, ang: { [side]: radians * t*t*(3 - 2*t) } };
      }
    }
    paint(p.cv, p.frames.get(i), p.view, anim, true);
  }
  function update(p) {
    const { box, track, i, n } = p;
    const next = stepAt(p.r, i);
    if (next !== p.k && p.panel === 'compare') dismiss(p);
    p.k = next;
    p.slider.value = i;
    p.steps.forEach((b, k) => b.setAttribute('aria-pressed', String(k === p.k)));
    box.querySelector('.rp-count').textContent = i + ' / ' + n;
    box.querySelector('[data-rp=start]').disabled = box.querySelector('[data-rp=back]').disabled = !i;
    box.querySelector('[data-rp=next]').disabled = i === n;
    const chip = track.children[Math.max(0, i-1)];
    track.querySelector('[aria-current]')?.removeAttribute('aria-current');
    if (i) chip.setAttribute('aria-current', 'step');
    track.scrollLeft = chip.offsetLeft + chip.offsetWidth / 2 - track.clientWidth / 2;
    const status = i === 0 ? 'Scrambled' : i === n ? 'Solved' : chip.textContent;
    p.slider.setAttribute('aria-valuetext', `${status}, ${i} of ${n}, ${stepName(p.r.steps[p.k])}`);
    p.cv.setAttribute('aria-label', `${status}, ${i} of ${n}. Drag or use arrow keys to rotate.`);
    clock(p); draw(p);
  }
  function clock(p) {
    p.box.querySelector('.rp-time').textContent = p.precise ? fmtS(p.clock) + ' / ' + fmtS(p.times.at(-1)) : 'Even timing';
  }
  function playState(p, on) {
    p.playing = on;
    cancelAnimationFrame(p.raf);
    const btn = p.box.querySelector('[data-rp=play]');
    btn.innerHTML = icon(on ? 'pause' : 'play');
    btn.title = on ? 'Pause' : 'Play';
    btn.setAttribute('aria-label', btn.title);
  }
  function seek(p, i, time) {
    if (p.practice) dismiss(p);
    playState(p, false);
    p.i = Math.max(0, Math.min(p.n, i));
    p.clock = time ?? p.times[p.i];
    update(p);
  }
  function jump(k) {
    const p = active, st = p?.r.steps[k];
    if (st && st.to > st.from) seek(p, st.from);
  }
  function toggle(p) {
    if (p.playing) return playState(p, false);
    if (p.practice) dismiss(p);
    if (p.i === p.n) seek(p, 0);
    playState(p, true);
    p.last = performance.now();
    const speed = p.box.querySelector('select');
    function frame(now) {
      if (active !== p || !p.playing) return;
      p.clock = Math.min(p.times[p.n], p.clock + Math.max(0, now - p.last) * +speed.value);
      p.last = now;
      const prev = p.i;
      while (p.i < p.n && p.times[p.i + 1] <= p.clock) p.i++;
      if (p.i !== prev) update(p);
      else { clock(p); if (p.times[p.i+1] - p.clock < 100) draw(p); }
      if (p.i === p.n) playState(p, false);
      else p.raf = requestAnimationFrame(frame);
    }
    p.raf = requestAnimationFrame(frame);
  }

  function dismiss(p) {
    if (p.practice && p.practice.moved && $('#main').dataset.v === 'timer') {
      startScramble(false);
      timerUpdate();
    }
    p.practice = null; p.panel = null; p.version++;
    p.extra.hidden = true; p.extra.innerHTML = '';
  }
  function panel(p, kind, title, content) {
    playState(p, false);
    dismiss(p);
    p.panel = kind;
    p.extra.hidden = false;
    p.extra.innerHTML = `<div class="in-head"><h4>${title}</h4><button class="in-link" data-rp="dismiss">Close</button></div>${content}`;
  }
  function showEvents(p) {
    panel(p, 'events', 'Pauses & rotations', `<p>Gaps of 0.60s or more and recorded gyro events. Select one to jump to it.</p>
      <div class="rp-marks">${p.marks.map((m,i) => `<button class="ghost small" data-rp-mark="${i}">${fmtS(m.t)} · ${esc(m.label)}</button>`).join('')}</div>`);
  }
  async function compare(p) {
    const st = p.r.steps[p.k];
    seek(p, st.from);
    panel(p, 'compare', stepName(st) + ' · from the same position',
      `<p>Your solution · ${st.turns} turns</p><code>${esc(st.notation.join(' '))}</code><div role="status">Finding the next step…</div>`);
    const v = p.version, result = p.extra.querySelector('[role=status]');
    try {
      // Guide expects z2 away from its planning frame. Adapt to this solve's
      // cross colour and use a fixed hold without touching live Guide settings.
      const start = Cube.apply(Cube.clone(p.frames.get(st.from)), 'z2');
      let plan = await Guide.plan(start);
      if (active !== p || v !== p.version) return;
      if (plan.stage === 'll') plan = guideLL(start, 0);
      if (!plan.moves?.length) throw new Error('No next step');
      const name = plan.slot ? 'next pair, ' + plan.slot : plan.what || plan.stage.toUpperCase();
      result.innerHTML = `<p>Guide · ${esc(name)} · ${plan.moves.length} turns</p><code>${esc(plan.moves.join(' '))}</code>
        <p>Both lines use face turns. The Guide can choose a different pair or a shorter substep.</p>`;
    } catch {
      if (active === p && p.version === v) result.textContent = 'No Guide suggestion for this position.';
    }
  }

  // Stage retries are independent practice. A different solution is valid if
  // it completes the same goal while keeping the previously solved slots.
  function goal(p, k) {
    const bottom = p.r.a.bottom;
    if (k === 0) return st => Analyze.crossDone(Analyze.bottomOn(st, bottom));
    if (p.r.steps[k].slot) {
      const before = Analyze.bottomOn(p.r.states[p.r.steps[k].from], bottom);
      const was = Analyze.solvedSlots(before);
      return st => {
        const o = Analyze.bottomOn(st, bottom), filled = Analyze.solvedSlots(o);
        return Analyze.crossDone(o) && filled.length > was.length && was.every(key => filled.includes(key));
      };
    }
    if (p.r.steps[k].name === 'OLL') return st => {
      const o = Analyze.bottomOn(st, bottom);
      return Cube.f2lSolved(o) && Cube.topLayer(o).U.flat().every(s => s.c === Cube.at(o, FACE_N.U, FACE_N.U).c);
    };
    return st => Detect.isSolved(st);
  }
  function retry(p) {
    const k = p.k, step = p.r.steps[k];
    seek(p, step.from);
    const target = Detect.toFacelets(p.r.states[step.from]);
    let setup = Cube.invert(p.r.moves.slice(step.from).join(' '));
    try {
      const short = Cube.invert(min2phase.solve(target).trim());
      if (short.length < setup.length && Detect.toFacelets(Cube.apply(Cube.solved(), short)) === target) setup = short;
    } catch { /* The inverse of the remaining recorded turns is exact too. */ }
    const task = step.slot ? 'Insert one more pair and keep the previous pairs.' :
      k === 0 ? 'Complete the ' + CNAME[p.r.crossColour] + ' cross.' :
      step.name === 'OLL' ? 'Orient the last layer.' : 'Finish the solve.';
    panel(p, 'retry', 'Retry ' + stepName(step), `<p>Start solved, white on top and green in front. Apply this setup, then hold the cube as shown above.</p>
      <code class="rp-setup">${esc(setup)}</code><p>${task} Practice stays out of your session.</p>
      <div class="in-head"><b role="status"></b><button class="ghost small" data-rp="manual">Start manually</button></div>`);
    const ready = SM.conn === 'connected' && !SM.sync && Detect.toFacelets(SM.st) === target;
    p.practice = { target, test: goal(p, k), phase: ready ? 'ready' : 'setup', moved: false };
    status(p, ready ? 'Ready · turn to begin' : SM.conn === 'connected' ? 'Waiting for setup' : 'Ready when you are');
  }
  function status(p, label) { p.extra.querySelector('[role=status]').textContent = label; }
  function finish(p, now) {
    const trial = p.practice;
    trial.phase = 'done';
    const recorded = p.r.steps[p.k].exec;
    status(p, 'Retry ' + fmtS(now - trial.t0) + (p.precise ? ' · Recorded execution ' + fmtS(recorded) : ''));
    const b = p.extra.querySelector('[data-rp=manual]');
    b.hidden = false; b.textContent = 'Try again';
  }
  function manual(p) {
    const trial = p.practice;
    if (trial.phase === 'done') return retry(p);
    if (trial.phase === 'manual') return finish(p, performance.now());
    trial.t0 = performance.now(); trial.phase = 'manual';
    p.extra.querySelector('[data-rp=manual]').textContent = 'Stop';
    status(p, 'Timing…');
  }
  // A retry can only consume turns when the physical cube is in sync.
  function turn(now) {
    const p = active, trial = p.practice;
    if (!trial) return;
    trial.moved = true;
    if (trial.phase === 'setup') {
      if (Detect.toFacelets(SM.st) === trial.target) {
        trial.phase = 'ready'; status(p, 'Ready · turn to begin');
      }
      return;
    }
    if (trial.phase === 'ready') {
      trial.phase = 'running'; trial.t0 = now;
      p.extra.querySelector('[data-rp=manual]').hidden = true;
      status(p, 'Timing…');
    }
    if (trial.phase === 'running' && trial.test(SM.st)) finish(p, now);
  }
  function stop() {
    if (!active) return;
    playState(active, false);
    active.observer.disconnect();
    dismiss(active);
    active = null;
  }
  function example() {
    // Synthetic stages and timings for exploring the player without hardware.
    // This object never enters the sessions array or the AI pipeline.
    const solution = "F2 D L R' B2 R U R' L' U L R' U' R L U' L' R U R' U R U2 R' U " + PLL.find(c => c.id === 'T').alg;
    const moves = faceOnly(solution).split(' ').flatMap(m => {
      const f = PHYS[m[0]];
      return m.endsWith('2') ? [f, f] : [f + m.slice(1)];
    });
    let t = 0;
    const ts = moves.map((m, i) => t += !i ? 0 : [6, 12, 18, 26].includes(i) ? 940 : 155 + (i * 67 % 115));
    const s = { mv: moves.join(' '), ts, t, scr: Cube.invert(moves.join(' ')) };
    const r = reconstruct(s, true);
    stop();
    let el = $('#sv-modal');
    if (!el) { el = document.createElement('div'); el.id = 'sv-modal'; el.className = 'backdrop'; document.body.appendChild(el); }
    el.innerHTML = `<div class="modal sv" role="dialog" aria-modal="true" aria-labelledby="sv-h">
      <div class="sv-head"><div><h2 id="sv-h">Example replay</h2><p>Simulated solve · excluded from history</p></div>
        <button class="modalx static" data-sv="close" aria-label="Close">×</button></div>${markup(s,r)}</div>`;
    el.hidden = false; el.scrollTop = 0;
    mount(el, s, r);
    el.querySelector('[data-rp=play]')?.focus();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-replay-step]');
    if (!b || !active) return;
    jump(+b.dataset.replayStep);
    active.box.scrollIntoView({block:'center'}); active.box.querySelector('[data-rp=play]').focus({preventScroll:true});
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && active?.playing) playState(active, false);
  });
  return { mount, markup, example, available, stop, jump, turn, practising: () => !!active?.practice, active: () => !!active };
})();
