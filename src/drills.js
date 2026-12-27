// Trainer hub. Practice is separate from timer results and personal bests.
// All sequences shown here use the stated cross-down frame. SM.st stays in
// hardware coordinates, including when the user chooses a non-white cross.
const Drills = (() => {
  const modes = { daily:'Daily', pll:'PLL', oll:'OLL', f2l:'F2L', cross:'Cross' };
  const config = {
    f2l: { mode:'recall', slot:'any', pick:'adaptive' },
    cross: { mode:'timed', depth:'auto', bottom:'U' }
  };
  const tasks = {
    recall:'Recognition', timed:'Timed', look:'Two-pair lookahead', steady:'No rotations',
    plan:'Inspection only', plus:'Cross + 1'
  };
  const rnd = n => Math.floor(Math.random()*n);
  const label = f => CNAME[PHYS[f]];
  const cap = str => str.charAt(0).toUpperCase() + str.slice(1);
  const category = id => id === 'Cross' ? 'Cross' : kindOf(findCase(id)).toUpperCase();
  const action = (key,text,cls='ghost') => {
    const icon = { flip:'flip', view:'reset', next:'next', start:'timerStart', daily:'play', repeat:'reset' }[key];
    return `<button type="button" class="${cls}" data-dr="${key}">${icon ? uiIcon(icon) : ''}${text}</button>`;
  };
  const opt = (value, name, current) => `<option value="${esc(value)}" ${String(value) === String(current) ? 'selected' : ''}>${esc(name)}</option>`;
  const select = (title,key,list) => `<label>${title}<select data-dr-select="${key}">${list.map(([k,t]) => opt(k,t,config[tr.mode][key])).join('')}</select></label>`;
  let current = null, previous = null, observer = null, clockFrame = 0;
  const isHere = () => $('#main').dataset.v === 'train';
  const owns = () => !!current && isHere() && !CM && current.mode !== 'recall' && current.mode !== 'plan' && !current.manual;
  function clean() {
    cancelAnimationFrame(clockFrame);
    observer?.disconnect();
    clearTimeout(current?.wait);
    current = null;
  }
  function enter(mode) {
    clean();
    tr.mode = Object.hasOwn(modes,mode) ? mode : 'pll';
    tr.cur = null;
  }
  window.addEventListener('hashchange', () => {
    if (!isHere()) { clean(); tr.cur = null; }
  });

  function header() {
    const classic = ['pll','oll'].includes(tr.mode);
    const acc = tr.total ? Math.round(tr.right / tr.total * 100) : 0;
    const score = `<div class="stats" aria-label="Recognition results"><div><b>${tr.right}/${tr.total}</b><span>correct</span></div><div><b>${tr.total ? acc + '%' : '—'}</b><span>accuracy</span></div><div><b>${tr.streak}</b><span>streak</span></div></div>`;
    return `<section class="intro train-intro"><div class="page-name"><h1>Trainer</h1>${helpMenu([['trainer','How to practise'],['schedule','Daily practice'],['pairs','F2L drills'],['crossdrill','Cross training']])}</div>
      ${classic ? score : tr.mode === 'daily' && !current ? '' : `<div class="dr-progress">Today <b>${Practice.progress()} / 10</b><progress value="${Practice.progress()}" max="10" aria-label="Daily drills completed"></progress></div>`}</section>
      <div class="dr-nav"><div class="segs dr-modes" role="group" aria-label="Training mode">${Object.entries(modes).map(([key,name]) =>
        `<button class="seg ${tr.mode === key ? 'on' : ''}" data-trm="${key}" aria-pressed="${tr.mode === key}">${key === 'daily' ? uiIcon('train') : ''}${name}</button>`).join('')}</div>
      </div>`;
  }
  function options() {
    if (tr.mode === 'daily') return '';
    const cross = tr.mode === 'cross';
    const mode = select('Exercise','mode',(cross ? ['timed','plan','plus'] : ['recall','timed','steady','look']).map(k => [k,({look:'Lookahead',steady:'Fixed grip',plan:'Inspection',recall:'Recognise'})[k] || tasks[k]]));
    const slots = [['any','Any slot'],...SLOT_NAMES.map((name,i) => [i,cap(name)])];
    const groups = [...new Set(F2LC.map(c => c.group))].map(g=>[g,({'Disconnected Pairs':'Apart', 'Connected Pairs':'Joined', 'Free Pairs':'Free pairs', 'Corner In Slot':'Corner in', 'Edge In Slot':'Edge in', 'Pieces In Slot':'Both in'})[g] || g]);
    return `<div class="dr-options">${mode}${cross ?
      select('Optimal cross','depth',[['auto',`Auto · ${Practice.depth()}`], ...Array.from({length:8},(_,i) => [i+1,(i+1) + (i ? ' moves' : ' move')])]) +
      select('Cross colour','bottom',[...'UDFBLR'].map(f=>[f,cap(label(f))])) :
      select('Slot','slot',slots) + select('Cases','pick',[['adaptive','Adaptive'],['all','All 41 cases'],...groups,...F2LC.map(c=>[c.id,c.id])])}</div>`;
  }
  function overview() {
    const plan = Practice.plan(), n = plan.done.length, total = plan.queue.length, finished = n === total;
    const right = plan.done.filter(x=>x.ok).length;
    const title = finished ? 'Daily practice complete' : n ? 'Continue where you left off' : 'Today’s practice';
    const next = plan.queue[n];
    const groups = ['PLL','OLL','F2L','Cross'];
    const evidence = n ? `${right} of ${n} correct.${n > right ? ' Missed cases will come back for review.' : ''}` :
      sessionGroups().solo.solves.length ? 'Ten short drills based on your Solo solves, recent misses and cases due for review.' :
      'Ten short drills to practise recognition, pair insertions and the cross. Your results guide future reviews.';
    const queue = plan.queue.map((q,i) => {
      const done = plan.done[i];
      return `<div data-cfop="${category(q.id).toLowerCase()}" class="dr-row ${i === n ? 'dr-up' : ''}"><span>${done ? done.ok ? '✓' : '×' : i+1}</span>
        <div><b>${done ? esc(q.id === 'Cross' ? 'Cross' : caseName(findCase(q.id))) : category(q.id)} · ${tasks[q.mode]}</b>
        ${done || i === n ? `<p>${done ? (done.ok ? 'Correct' : 'Missed') + (done.ms != null ? ' · ' + fmtS(done.ms) + 's' : '') : esc(q.reason)}</p>` : ''}</div>
        ${done && q.id !== 'Cross' ? `<button class="in-link" data-case-open="${esc(q.id)}">Review</button>` : i === n ? '<small>Up next</small>' : ''}</div>`;
    }).join('');
    return `<div class="day-overview"><section class="dr-today dr-box">
      <div><span class="dr-kicker">${esc(curSess().name)} · ${n} of ${total}</span>
        <h2>${title}</h2><p>${evidence}</p>
        <div class="dr-actions">${finished ? '<a class="primary" href="#insights">View Insights</a>' : action('daily', n ? 'Resume practice' : 'Start practice','primary')}
        ${finished ? '<button class="ghost" data-trm="f2l">More drills</button>' : `<span>Next · ${category(next.id)} ${tasks[next.mode].toLowerCase()}</span>`}</div>
      </div>
      <div class="dr-steps" aria-label="${n} of ${total} drills complete">${plan.queue.map((q, i) =>
        `<span data-cfop="${category(q.id).toLowerCase()}" class="${i < n ? 'complete' : i === n ? 'current' : ''}">${i < n ? '✓' : i + 1}</span>`).join('')}</div>
    </section>
    <section class="dr-box dr-plan"><div class="in-head"><h3>${finished ? 'Your results' : 'Practice plan'}</h3><span>${groups.map(g => plan.queue.filter(q => category(q.id) === g).length + ' ' + g).join(' · ')}</span></div>${queue}</section></div>`;
  }
  function lastLayer(c) {
    // Use the preferred algorithm only if it represents this case.
    let alg = myAlg(c);
    const matches = a => {
      try { return Detect.detect(Cube.caseOf(a)).case?.id === c.id; } catch { return false; }
    };
    if (!matches(alg)) alg = c.alg;
    const solution = faceOnly(alg);
    const setup = Cube.invert(solution);
    const target = Cube.apply(Cube.solved(), setup.replace(/[URFDLB]/g,f => PHYS[f]));
    return { c, setup, solution, follow:'', frame:solverFrame('U'), bottom:'U', target };
  }
  function begin(repeat = false) {
    const last = current;
    clean();
    const daily = tr.mode === 'daily', plan = daily ? Practice.plan() : null;
    const step = plan?.done.length, q = plan?.queue[step];
    if (daily && !q) return;
    const cross = daily ? q.id === 'Cross' : tr.mode === 'cross';
    const cfg = config[cross ? 'cross' : 'f2l'];
    const mode = daily ? q.mode : cfg.mode;
    const d = current = { daily, step, q, day:plan?.day, session:SESS.cur, cross, mode, phase:'loading',
      view:HOME, clock:0, moves:[], split:null, gap:null, observed:false, ms:null, turns:null };
    function ready(puzzle) {
      if (current !== d) return;
      Object.assign(d,puzzle);
      d.puzzle = puzzle;
      d.id = cross ? 'Cross' : d.c.id;
      d.kind = cross ? 'cross' : kindOf(d.c);
      d.targetKey = Detect.toFacelets(d.target);
      d.phase = mode === 'recall' ? 'question' : mode === 'plan' ? 'plan' : 'setup';
      d.shown = performance.now();
      if (d.phase === 'setup') align(d);
    }
    if (repeat && last?.puzzle && (!daily || last.step === step)) { ready(last.puzzle); return; }
    if (cross) {
      const depth = daily || cfg.depth === 'auto' ? Practice.depth() : +cfg.depth;
      Promise.resolve().then(() => CrossDrill.create(depth,daily ? 'U' : cfg.bottom,mode === 'plus')).then(puzzle => {
        if (current !== d) return;
        ready(puzzle); refresh();
      }).catch(() => { if (current === d) { d.phase = 'error'; refresh(); } });
      return;
    }
    const c = daily ? findCase(q.id) : choosePair(cfg.pick);
    if (kindOf(c) !== 'f2l') { ready(lastLayer(c)); return; }
    const slot = daily ? 0 : cfg.slot === 'any' ? rnd(4) : +cfg.slot;
    previous = c;
    ready(PairDrill.create(c,slot,mode === 'look'));
  }
  function choosePair(key) {
    if (key === 'adaptive') return Practice.pick(F2LC,previous);
    const matches = F2LC.filter(c => key === 'all' || key === c.group || key === c.id);
    const choices = matches.length <= 1 ? matches : matches.filter(c=> c !== previous);
    return choices[rnd(choices.length)];
  }
  function refresh() { if (isHere()) rerender(); }
  const mapMove = (d,m) => d.frame.map[m[0]] + m.slice(1);
  function align(d) {
    d.connected = SM.conn === 'connected' && SM.synced && !SM.sync;
    d.tracker = null;
    d.phase = 'setup';
    if (!d.connected) return;
    const at = Detect.toFacelets(SM.st);
    if (at === d.targetKey) { d.phase = 'ready'; return; }
    if (Detect.isSolved(SM.st)) { d.tracker = makeTracker(d.setup); return; }
    // Find a direct setup from the current position. Solve T^-1 C to
    // obtain C^-1 T, then verify the resulting facelets before displaying.
    try {
      const toSolved = min2phase.solve(at).trim();
      const raw = Object.fromEntries(Object.entries(d.frame.map).map(([a,b])=>[b,a]));
      const setup = d.setup.replace(/[URFDLB]/g, f => raw[f]);
      const relative = Cube.apply(Cube.solved(),Cube.invert(setup) + ' ' + Cube.invert(toSolved));
      const fix = min2phase.solve(Detect.toFacelets(relative)).trim();
      if (Detect.toFacelets(Cube.apply(Cube.clone(SM.st),fix)) === d.targetKey) {
        d.tracker = makeTracker(fix.replace(/[URFDLB]/g,f=>d.frame.map[f]).replace(/\s+/g,' '));
      }
    } catch { /* The user can still start from solved. */ }
  }

  // A virtual drill never mutates the live cube. Even after a wrong setup,
  // only an exact match can arm automatic timing.
  function sync() {
    const d = current;
    if (!d || !isHere() || !d.target || d.manual || d.mode === 'plan' || d.mode === 'recall') return;
    const online = SM.conn === 'connected' && SM.synced && !SM.sync;
    if (online !== d.connected) {
      if (d.phase === 'running') { begin(true); refresh(); toast('Connection changed. Attempt discarded.'); return; }
      if (['setup','ready'].includes(d.phase)) { align(d); refresh(); }
    } else if (online && d.phase === 'setup' && !d.tracker && Detect.isSolved(SM.st)) {
      align(d); refresh();
    }
  }
  function resync() {
    if (owns() && current.target && ['setup','ready','running'].includes(current.phase)) {
      begin(true); refresh();
    }
  }
  const splitMode = d => d.mode === 'look' || d.mode === 'plus';
  function start(d, manual, now) {
    d.manual = manual;
    d.t0 = now; d.phase = 'running'; d.moves = []; d.split = null; d.gap = null;
    d.rot = !manual && G.q && now - G.tLast < 2000 ? Rot.start(G.q,now) : null;
    window.scrollTo(0,0);
    refresh();
  }
  function gyro(now) {
    if (current?.phase === 'running' && current.rot && G.q) Rot.feed(current.rot,G.q,now);
  }
  function progress(d) {
    if (d.cross) {
      const st = Cube.apply(Cube.clone(SM.st),d.frame.r);
      const first = Analyze.crossDone(st);
      return { first, done:first && (!d.plus || Analyze.slotsDone(st) > 0) };
    }
    if (d.kind === 'f2l') return PairDrill.progress(d,SM.st);
    return {done:d.kind === 'oll' ? finishedFor('oll',SM.st,'D') : Detect.isSolved(SM.st)};
  }
  function turn(m, now) {
    const d = current;
    if (!d?.target || !owns() || !d.connected) return;
    const move = mapMove(d,m);
    if (d.phase === 'setup') {
      if (d.tracker) trackSeq(d.tracker,move);
      if (Detect.toFacelets(SM.st) === d.targetKey) { d.phase = 'ready'; refresh(); }
      else if (d.tracker) {
        if (!d.tracker.pending.length || Detect.isSolved(SM.st)) { align(d); refresh(); }
        else if ($('#dr-setup')) $('#dr-setup').innerHTML = trackerHTML(d.tracker, frameColours(d.frame.map));
      }
      return;
    }
    if (d.phase === 'ready') start(d,false,now);
    if (d.phase !== 'running') return;
    d.moves.push(move);
    if (d.rot) Rot.tick(d.rot,now);
    const state = progress(d);
    if (d.split != null && d.gap == null) d.gap = Math.round(now - d.t0 - d.split);
    if (splitMode(d) && state.first && d.split == null) d.split = Math.round(now - d.t0);
    if (state.done) { finish(d, now); return; }
    clearTimeout(d.wait);
    const note = $('#dr-hint');
    if (note) note.textContent = '';
    if (state.hint) d.wait = setTimeout(() => {
      if (current === d && d.phase === 'running' && note) note.textContent = state.hint;
    }, 700);
    if ($('#dr-split')) $('#dr-split').textContent = splitText(d);
    draw(d);
  }
  function finish(d,now) {
    clearTimeout(d.wait);
    d.ms = Math.max(0,Math.round(now - d.t0));
    d.phase = 'review';
    if (!d.manual) {
      // The cube sends quarter turns. Count two alike as a half turn,
      // but keep backtracking in the total so wasted turns are visible.
      d.turns = 0;
      for (let i = 0; i < d.moves.length; i++) {
        d.turns++;
        if (d.moves[i] === d.moves[i+1] && !d.moves[i].endsWith('2')) i++;
      }
      d.final = Cube.clone(SM.st);
      if (d.mode !== 'steady' || d.rot) { grade(d, !d.rot || d.mode !== 'steady' || !d.rot.list.length); return; }
    }
    refresh();
  }
  function grade(d,ok) {
    if (!d || d.saved) return;
    if (d.daily) {
      const p = Practice.plan();
      if (p.day !== d.day || p.session !== d.session || p.done.length !== d.step) {
        clean(); refresh(); toast('Your daily plan changed. Open the current drill again.'); return;
      }
    }
    const saved = Practice.record(d.id,{mode:d.mode,ok,ms:d.ms,slot:d.slot ?? null,depth:d.depth ?? null,turns:d.turns},d.daily);
    if (!saved) { clean(); refresh(); toast('The plan changed. Try the current drill again.'); return; }
    d.saved = saved; d.phase = 'result';
    refresh(); $('[data-dr=next]')?.focus({preventScroll:true});
  }
  function reveal(d) {
    if (d.mode === 'recall') d.ms = Math.max(0,Math.round(performance.now()-d.shown));
    d.phase = 'review'; refresh(); $('[data-dr=yes]')?.focus({preventScroll:true});
  }
  function answer(d,text) {
    const check = CrossDrill.check(d,text);
    if (!check.valid) { $('#dr-error').textContent = check.message; return; }
    d.answer = text; d.final = check.state; d.turns = check.turns;
    d.comment = check.message; grade(d,check.solved);
  }
  function splitText(d) {
    if (d.split == null) return '';
    const first = (d.cross ? 'Cross ' : 'Pair 1 ') + fmtS(d.split);
    const second = d.ms == null ? '' : (d.cross ? ' · Pair 1 ' : ' · Pair 2 ') + fmtS(d.ms - d.split);
    return first + second + (d.gap == null ? '' : ' · Transition ' + fmtS(d.gap));
  }
  function draw(d) {
    const canvas = $('#dr-cube');
    if (!canvas || d !== current || !d.target) return;
    const raw = d.showStart ? d.target : d.phase === 'running' && !d.manual ? SM.st : d.final || d.target;
    paint(canvas, Cube.apply(Cube.clone(raw),d.frame.r), d.view,null);
  }
  document.addEventListener('cubest-theme', () => { if (current?.target) draw(current); });
  function mount(d) {
    const cv = $('#dr-cube');
    if (current !== d || !cv) return;
    observer?.disconnect();
    observer = new ResizeObserver(() => draw(d)); observer.observe(cv);
    draw(d);
    bindOrbit(cv, d, draw);
    cancelAnimationFrame(clockFrame);
    const time = $('#dr-time');
    if (!time) return;
    const tick = now => {
      if (d !== current || !time.isConnected) return;
      const elapsed = Math.max(0,now-d.t0);
      const inspecting = d.phase === 'inspect';
      time.textContent = inspecting ? Math.max(0, Math.ceil(15-elapsed/1000)) + 's' : fmtS(elapsed);
      if (inspecting && elapsed >= 15000) { d.phase = 'plan'; d.hidden = true; refresh(); return; }
      clockFrame = requestAnimationFrame(tick);
    };
    tick(performance.now());
  }
  function stage(d) {
    const front = Cube.at(d.frame.st, FACE_N.F, FACE_N.F).c;
    const final = d.final && !d.showStart;
    const view = final ? 'Your finish' : d.phase === 'running' && !d.manual ? 'Live cube' : 'Setup';
    const hide = d.hidden && d.phase === 'plan';
    const pose = cap(label(d.bottom)) + ' down · ' + label(front) + ' front';
    return `<div class="dr-stage dr-box">
      <div class="in-head"><span>${hide ? 'Time to recall' : view + ' · drag to rotate'}</span>
        ${hide ? '' : `<div>${action('flip','Flip','in-link')}${action('view','Reset','in-link')}</div>`}</div>
      <div class="dr-canvas">
        <canvas id="dr-cube" tabindex="0" role="img" aria-label="${view}. Drag or use arrow keys to rotate." ${hide?'hidden':''}></canvas>
        ${hide ? '<b>Enter your plan from memory</b>' : ''}
      </div>
      <div class="dr-pov">${pose}${CB ? '' : ' · ● green stickers'}</div>
      ${d.final ? action('position',final ? 'Show starting position' : 'Show your finish','in-link') : ''}
    </div>`;
  }
  function directions(d) {
    if (d.cross) return d.mode === 'plan' ? 'Plan the cross, then enter your turns.' :
      d.plus ? 'Plan the cross and spot the first pair. Finish with one pair inserted.' : 'Match all four cross edges to their side centres.';
    if (d.mode === 'recall') return d.kind === 'f2l' ? 'Find the pair and plan its insertion.' : 'Name the case before revealing the answer.';
    if (d.kind === 'oll') return 'Orient the top layer with the first two layers intact.';
    if (d.kind === 'pll') return 'Solve the last layer, including the final adjustment.';
    if (d.mode === 'steady') return 'Insert the pair without rotating the whole cube. Keep your starting grip.';
    if (d.mode === 'look') return `Track the ${SLOT_NAMES[d.nextSlot]} pair while you insert the ${SLOT_NAMES[d.slot]} pair. Finish both.`;
    return 'Insert the pair while keeping your cross and the other three slots solved.';
  }
  function heading(d) {
    const name = d.cross ? cap(label(d.bottom)) + ' cross' + (d.plus ? ' + 1' : '') :
      d.kind === 'f2l' ? cap(SLOT_NAMES[d.slot]) + ' pair' : d.kind.toUpperCase() + (d.mode === 'recall' ? ' recognition' : ' execution');
    const note = d.cross ? ' · ' + d.depth + (d.depth === 1 ? ' move' : ' moves') + ' optimal' : '';
    return `<span class="dr-kicker">${d.daily ? 'Drill ' + (d.step+1) + ' of 10 · ' : ''}${tasks[d.mode]}${note}</span><h2>${name}</h2>`;
  }
  function timings(d) {
    const stats = Practice.summary(d.id,d.mode,d.slot ?? null,d.depth ?? null);
    const change = stats.previous == null || stats.recent == null ? '' :
      `<p>Median ${fmtS(stats.previous)} → ${fmtS(stats.recent)} · ${stats.recent < stats.previous ? 'faster' : stats.recent > stats.previous ? 'slower' : 'unchanged'}</p>`;
    return `<div class="dr-record"><span>${stats.right}/${stats.n} correct</span>
      ${stats.best != null ? `<span>Best ${fmtS(stats.best)}</span>` : ''}
      ${d.cross ? '' : `<span>Review · ${esc(stats.due)}</span>`}${change}</div>`;
  }

  function result(d) {
    const graded = d.saved;
    const name = d.cross ? 'Cross solution' : caseName(d.c);
    const status = graded ? (graded.ok ? '✓ Correct' : '× Review again') : d.mode === 'recall' ? 'Answer' : 'Check your attempt';
    const letters = frameColours(d.frame.map);
    const used = d.answer || d.moves.join(' ');
    const next = d.daily ? d.step === 9 ? 'See results' : 'Next drill' : d.cross ? 'New cross' : 'Next pair';
    const steady = d.mode === 'steady';
    const question = steady ? 'Did you finish without rotating the cube?' : d.mode === 'recall' ? 'Did you recognise it?' : 'Did you finish the exercise?';
    const score = d.turns == null ? '' : `<p>${d.turns} ${d.turns === 1 ? 'turn' : 'turns'}${d.cross && !d.plus && !d.comment ? ' · ' + d.depth + ' optimal' : ''}
      ${d.rot ? ' · ' + d.rot.list.length + (d.rot.list.length === 1 ? ' rotation' : ' rotations') : ''}</p>`;
    return `<div class="in-head"><b class="dr-verdict ${graded ? graded.ok ? 'dr-ok':'dr-miss' : ''}" role="status">${status}</b>
      ${d.ms != null ? `<b class="dr-elapsed">${fmtS(d.ms)}</b>` : ''}</div>
      <h2>${esc(name)}</h2>
      ${d.comment ? `<p>${esc(d.comment)}</p>` : ''}
      ${d.rot?.list.length && steady ? '<p>The gyro recorded a whole-cube rotation. Try the fixed-grip solution below.</p>' : ''}
      ${score}${d.split != null ? `<p>${splitText(d)}</p>` : ''}
      ${used ? `<p>Your moves</p><code>${moveText(used, letters)}</code>` : ''}
      <div class="dr-solution"><p>${d.cross ? 'Optimal cross' : d.kind === 'f2l' ? 'Without rotations' : 'Face turns'}</p><code>${moveText(d.solution, letters)}</code>
        ${d.follow ? `<p>${d.nextCase ? esc(caseName(d.nextCase)) + ' · ' + SLOT_NAMES[d.nextSlot] : 'One possible pair'}</p><code>${moveText(d.follow, letters)}</code>` : ''}</div>
      ${graded ? timings(d) : `<p>${question}</p>`}
      <div class="dr-actions">${graded ? action('next',next,'primary') + (d.daily ? '' : action('repeat','Repeat')) :
        action('yes','✓ Got it','primary') + action('no','× Missed')}
        ${!d.cross ? `<button class="in-link" data-case-open="${esc(d.id)}">Case details</button>` : ''}</div>`;
  }
  function body(d) {
    if (['result','review'].includes(d.phase)) return result(d);
    if (d.phase === 'running') return `${heading(d)}<div class="dr-clock" id="dr-time">0.00</div>
      <p id="dr-split">${splitText(d)}</p><p id="dr-hint" role="status"></p>
      <p>${d.manual ? 'Tap Stop or press Space when you finish.' : 'Timing automatically. Finish the exercise to stop.'}</p>
      <div class="dr-actions">${d.manual ? action('stop','Stop','primary') + (splitMode(d) && d.split == null ? action('split', d.cross ? 'Cross done' : 'Pair 1 done') : '') : ''}${action('repeat','Cancel')}</div>`;
    if (d.phase === 'inspect') return `${heading(d)}<div class="dr-clock" id="dr-time">15s</div>
      <p>Memorise your turns. The cube will be hidden when time runs out.</p>${action('hide','Enter plan now','primary')}`;
    const skip = d.daily ? '' : action('next',d.cross ? 'New scramble' : 'Next pair','ghost');
    let controls;
    if (d.phase === 'question') controls = `<div class="dr-actions">${action('reveal','Reveal answer','primary')}${skip}</div>`;
    else if (d.phase === 'plan') controls = `<form id="dr-plan"><label for="dr-input">Your moves</label>
        <input id="dr-input" value="${esc(d.draft || '')}" maxlength="180" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" placeholder="R U2 F′" required>
        <p id="dr-error" role="status"></p>
        <div class="dr-actions"><button type="submit" class="primary">Check plan</button>${d.hidden ? action('show','Show cube') : action('inspect','15s inspection')}</div>
        </form><div class="dr-actions">${action('solution','Show solution','in-link')}${action('next','New scramble','in-link')}</div>`;
    else {
      const setup = d.phase === 'ready' ? '' : `<div class="dr-solution"><p>${d.tracker ? 'Setup from your cube' : 'Setup from solved'}</p>
        <div id="dr-setup">${d.tracker ? trackerHTML(d.tracker, frameColours(d.frame.map)) : `<code>${moveText(d.setup, frameColours(d.frame.map))}</code>`}</div></div>`;
      const tip = d.phase === 'ready' ? 'Ready · turn to start' : d.connected ?
        d.tracker ? 'Follow the setup. Timing starts on your first turn after setup.' : 'Return your cube to solved for automatic timing.' :
        'Start from the position shown.';
      controls = `${setup}<p role="status" class="dr-instruction">${tip}</p>
        <div class="dr-actions">${action('start',d.connected ? 'Start manually' : 'Start timer',d.connected?'ghost':'primary')}${skip}
        ${action('solution','Show solution','in-link')}</div>`;
    }
    return `${heading(d)}<p class="dr-directions">${directions(d)}</p>${controls}`;
  }
  function render() {
    if (!historyStore.ready) return header() + '<p role="status">Loading practice history…</p>';
    if (current && current.session !== SESS.cur) clean();
    if (!current && tr.mode === 'daily') return header() + overview();
    if (!current) begin();
    const d = current;
    const focused = ['running','inspect'].includes(d.phase);
    const head = focused ? '' : header() + options() + (d.daily ? `<div class="dr-context"><span>${esc(d.q.reason)}</span>${action('overview','Back to plan','in-link')}</div>` : '');
    if (d.phase === 'error') return head + '<div class="dr-box">Unable to prepare this drill. ' + action('next','Try again') + '</div>';
    if (!d.target) return head + '<div class="dr-box dr-loading" role="status">Preparing a scramble…</div>';
    queueMicrotask(() => mount(d));
    return head + `<section class="dr-exercise ${focused ? 'active-drill' : ''}" data-phase="${d.phase}">${stage(d)}
      <div class="dr-box dr-task">${body(d)}</div></section>`;
  }
  document.addEventListener('change', e => {
    const key = e.target.dataset.drSelect;
    if (!key || !isHere()) return;
    config[tr.mode][key] = e.target.value;
    begin(); refresh();
    $(`[data-dr-select="${key}"]`)?.focus({preventScroll:true});
  });
  document.addEventListener('input', e => {
    if (e.target.id !== 'dr-input' || current?.phase !== 'plan') return;
    current.draft = e.target.value;
    $('#dr-error').textContent = '';
  });
  document.addEventListener('submit', e => {
    if (e.target.id !== 'dr-plan') return;
    e.preventDefault();
    if (current?.phase === 'plan') answer(current,$('#dr-input').value.trim().toUpperCase());
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-dr]');
    if (!b) return;
    const a = b.dataset.dr, d = current;
    if (!isHere()) return;
    if (a === 'overview') { clean(); refresh(); return; }
    if (a === 'daily' || a === 'next' || a === 'repeat') {
      begin(a === 'repeat'); refresh(); window.scrollTo(0,0); return;
    }
    if (!d?.target) return;
    if (a === 'view') { d.view = HOME; draw(d); }
    if (a === 'flip') { d.view = Q.mul(d.view,Q.axis(AXES[1],180)); draw(d); }
    if (a === 'position') { d.showStart = !d.showStart; refresh(); }
    if (a === 'reveal' || a === 'solution') reveal(d);
    if (a === 'start') start(d,true,performance.now());
    if (a === 'stop') finish(d,performance.now());
    if (a === 'split') { d.split = Math.round(performance.now()-d.t0); refresh(); }
    if (a === 'yes' || a === 'no') grade(d,a === 'yes');
    if (a === 'inspect') { d.t0 = performance.now(); d.phase = 'inspect'; refresh(); }
    if (a === 'hide' || a === 'show') { d.phase = 'plan'; d.hidden = a === 'hide'; refresh(); $('#dr-input')?.focus(); }
  });
  document.addEventListener('keydown',e=>{
    const d = current;
    if (!d || !isHere() || e.repeat || typing(e) || document.querySelector('.backdrop:not([hidden]), .pop:not([hidden])')) return;
    if (e.key === 'Escape' && ['running','inspect'].includes(d.phase)) { begin(true); refresh(); return; }
    if (e.code !== 'Space' || e.target.closest('button,a,summary')) return;
    if (d.phase === 'setup' && !d.connected) { e.preventDefault(); start(d,true,performance.now()); }
    else if (d.phase === 'running' && d.manual) { e.preventDefault(); finish(d,performance.now()); }
  });
  return { render, header, enter, owns, sync, resync, turn, gyro };
})();
