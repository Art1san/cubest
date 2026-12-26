// The daily queue belongs to a session. A case's spaced reviews and drill
// history follow the learner across sessions, like case progress and times.
const Practice = (() => {
  const key = 'cfop-lab-practice', length = 10, dayMS = 86400000;
  const cases = [...PLL, ...OLL, ...F2LC], ids = new Set(cases.map(c => c.id));
  const modes = ['recall', 'timed', 'plan', 'look', 'steady', 'plus'];
  const limit = id => id === 'Cross' ? 150 : 50;
  // Count calendar days, so changing between standard and daylight time
  // never moves a review to another day.
  function dateOf(at = Date.now()) {
    const d = new Date(at);
    return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0, 10);
  }
  const dayNumber = day => Date.parse(day) / dayMS;
  const known = id => id === 'Cross' || ids.has(id);
  const integer = (n, min, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= min && n <= max;
  const object = v => v && typeof v === 'object' && !Array.isArray(v);
  function outcome(x) {
    return object(x) && known(x.id) && modes.includes(x.mode) && typeof x.ok === 'boolean' &&
      integer(x.at, 0, 253402214399999) && (x.ms === null || integer(x.ms, 0)) &&
      (x.slot === null || integer(x.slot, 0, 3)) && (x.depth === null || integer(x.depth, 1, 8)) &&
      (x.turns === null || integer(x.turns, 0));
  }
  function valid(data) {
    if (!object(data) || !object(data.attempts) || !Array.isArray(data.plans)) return false;
    for (const [id, list] of Object.entries(data.attempts)) {
      if (!known(id) || !Array.isArray(list) || list.length > limit(id) ||
          !list.every((x, i) => outcome(x) && x.id === id && (!i || x.at >= list[i-1].at))) return false;
    }
    return data.plans.every(p => object(p) && typeof p.session === 'string' && p.session &&
      typeof p.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.day) && Number.isFinite(dayNumber(p.day)) &&
      Array.isArray(p.queue) && p.queue.length === length && p.queue.every(q => object(q) && known(q.id) &&
        (q.mode === 'timed' || (q.id !== 'Cross' && q.mode === 'recall')) &&
        typeof q.reason === 'string' && q.reason.length <= 160 && !/[<>]/.test(q.reason)) &&
      Array.isArray(p.done) && p.done.length <= length && p.done.every((x,i) =>
        outcome(x) && p.queue[i].id === x.id && p.queue[i].mode === x.mode));
  }
  const saved = ls(key, null);
  const state = valid(saved) ? saved : { attempts: {}, plans: [] };
  const records = id => state.attempts[id] || [];
  const today = () => state.plans.find(p => p.day === dateOf() && p.session === SESS.cur);
  const progress = () => today()?.done.length || 0;
  function prune() {
    const date = dateOf();
    state.plans = state.plans.filter(p => p.day === date && (!historyStore.ready || SESS.list.some(s => s.id === p.session)));
  }
  function exportData() { prune(); return state; }
  function save() { lsSet(key, exportData()); }

  // Repeating a card several times today still counts as one successful
  // study day. A miss resets its interval and makes it immediately due.
  function review(list, now) {
    const last = list.at(-1);
    if (!last) return { label: 'New', due: false };
    if (!last.ok) return { label: 'Review now', due: true };
    const days = new Set();
    for (let i = list.length - 1; i >= 0 && list[i].ok && days.size < 5; i--) days.add(dateOf(list[i].at));
    const gap = [1, 3, 7, 14, 30][days.size - 1];
    const left = dayNumber(dateOf(last.at)) + gap - now;
    return { label: left <= 0 ? 'Due today' : left === 1 ? 'Tomorrow' : 'In ' + left + ' days', due: left <= 0 };
  }
  function summary(id, mode, slot = null, depth = null) {
    const list = records(id).filter(x => x.mode === mode && (slot == null || x.slot === slot) &&
      (depth == null || x.depth === depth));
    const right = list.filter(x => x.ok), times = right.map(x => x.ms).filter(Number.isFinite);
    return { n: list.length, right: right.length, best: times.length ? Math.min(...times) : null,
      recent: Trends.median(times.slice(-5)), previous: Trends.median(times.slice(-10, -5)),
      due: review(list, dayNumber(dateOf())).label };
  }
  function depth() {
    const list = records('Cross').filter(x => x.depth && x.mode !== 'plus');
    const current = list.at(-1)?.depth || 3;
    const same = list.filter(x => x.depth === current).slice(-4);
    const change = same.length >= 3 && same.every(x => x.ok) ? 1 :
      same.length >= 2 && same.slice(-2).every(x => !x.ok) ? -1 : 0;
    return Math.min(7, Math.max(2, current + change));
  }

  // sessionGroups invalidates its cached group on every solve/history edit.
  // Only reconstruct pairs in the most recent 100 Solo entries, once per group.
  let cached;
  function signals() {
    const { solo } = sessionGroups();
    if (cached?.solo === solo) return cached;
    const sample = { solves: solo.solves.slice(-100), indices: solo.indices.slice(-100) };
    const { rows, stageStats } = Trends.build(sample, 100), observations = [];
    for (const row of rows) Trends.collect(row, observations);
    const weak = new Map(Trends.rank(observations).weak.map(w => [w.id, w]));
    const focus = stageStats.filter(t => t.gap >= 100).sort((a,b) => b.gap - a.gap)[0]?.key;
    return cached = { solo, weak, focus };
  }
  // A clean insertion does not clear a missed recognition card, or vice
  // versa. When both are due, revisit the missed track first.
  function nextReview(history, now) {
    const recall = history.filter(x => x.mode === 'recall');
    const turns = history.filter(x => x.mode !== 'recall');
    const track = list => {
      const last = list.at(-1), { due } = review(list, now);
      return { last, due, priority: !last ? 0 : !last.ok ? 3 : due ? 2 : 1 };
    };
    const a = track(recall), b = track(turns);
    if (a.priority === b.priority && b.last && b.last.at < a.last.at) return b;
    return b.priority > a.priority ? b : a;
  }
  function priorities(pool) {
    const { weak, focus } = signals(), now = dayNumber(dateOf());
    return pool.map(c => {
      const id = c.id, kind = kindOf(c), w = weak.get(id);
      const { last, due } = nextReview(records(id), now);
      let mode = 'recall', score, reason;
      if (last && !last.ok) {
        mode = last.mode === 'recall' ? 'recall' : 'timed';
        score = 400; reason = 'Try a case you missed.';
      } else if (w && (!last || due)) {
        mode = w.reason === 'Recognition' ? 'recall' : 'timed';
        score = 300 + Math.min(80, w.gap / 100);
        reason = mode === 'recall' ? 'Longer recognition pauses in Solo solves.' :
          w.reason === 'Execution' ? 'Slower execution in Solo solves.' : 'Slower than similar cases in Solo solves.';
      } else if (due) {
        mode = last.mode === 'recall' ? 'recall' : 'timed';
        score = 250; reason = 'Due for spaced review.';
      } else if (last) {
        score = 20; reason = 'Keep a familiar case fresh.';
      } else if (getS(id) === 1) {
        score = 180; reason = 'Revisit a case you’re learning.';
      } else if (getS(id) === 2) {
        score = 70; reason = 'Check a case you’ve learned.';
      } else {
        score = 100; reason = 'Build recognition with a new case.';
      }
      if (focus === kind) score += 12;
      if (c.twoLook || (kind === 'f2l' && c.n <= 6)) score += 5;
      return { c, id, kind, mode, score, reason, at: last?.at || 0 };
    });
  }
  function pick(pool, previous) {
    const choices = pool.length < 2 ? pool : pool.filter(c => c.id !== previous?.id);
    if (choices.length < 2) return choices[0];
    // Add variety within a priority band but never bury a recent mistake.
    const ranked = priorities(choices);
    for (const x of ranked) x.score += Math.random() * 25;
    return ranked.sort((a,b) => b.score - a.score)[0].c;
  }

  function create(day) {
    const ranked = priorities(cases), dailySeed = dayNumber(day);
    // Rotate ties by date so an untouched starter plan changes each day.
    ranked.forEach((x, i) => x.tie = ((i * 37 + dailySeed * 13) % cases.length));
    ranked.sort((a,b) => b.score - a.score || a.at - b.at || a.tie - b.tie);
    const core = [ranked[0]];
    for (const kind of ['f2l', 'oll', 'pll']) {
      if (!core.some(x => x.kind === kind)) core.push(ranked.find(x => x.kind === kind));
    }
    for (const x of ranked) {
      if (core.length === 6) break;
      if (!core.includes(x)) core.push(x);
    }
    const cross = { id:'Cross', mode:'timed', reason: signals().focus === 'cross' ?
      'Your cross has the largest time gap.' : 'Plan your cross before turning.' };
    // First review, then a second pass at the two priority cases with
    // unrelated tasks in between. The learner never sees the case name here.
    const repeat = x => ({ id:x.id, mode:'timed', reason:'Apply the case you reviewed earlier.' });
    const queue = [core[0], core[1], cross, core[2], core[3], repeat(core[0]), core[4],
      { ...cross, reason:'Look for a shorter cross solution.' }, core[5], repeat(core[1])]
      .map(({id, mode, reason}) => ({id, mode, reason}));
    return { day, session: SESS.cur, queue, done: [] };
  }
  function plan() {
    const current = today();
    return current || create(dateOf());
  }
  function record(id, {mode, ok, ms = null, slot = null, depth = null, turns = null}, daily = false) {
    const p = daily ? plan() : null, expected = p?.queue[p.done.length];
    if (daily && (!expected || expected.id !== id || expected.mode !== mode)) return null;
    const list = records(id);
    const at = Math.max(Date.now(), (list.at(-1)?.at ?? -1) + 1);
    const row = {id, mode, ok, ms: ms == null ? null : Math.round(ms), slot, depth, turns, at};
    if (!outcome(row)) return null;
    state.attempts[id] = list.concat(row).slice(-limit(id));
    if (p) {
      if (!p.done.length) state.plans.push(p);
      p.done.push(row);
      // A missed case can return once within this ten-item plan. Avoid
      // immediately repeating it, or displacing today's cross practice.
      if (!ok && id !== 'Cross' && p.done.filter(x => x.id === id).length === 1) {
        const repeat = p.queue.findIndex((q,j) => j >= p.done.length && q.id === id);
        const i = repeat >= 0 ? repeat : p.queue.findIndex((q,j) => j >= p.done.length + 2 && q.id !== 'Cross');
        if (i >= 0) p.queue[i] = {id, mode, reason:'Try that missed case again.'};
      }
    }
    save();
    return row;
  }

  // Full backups carry dated outcomes, separately from the older arrays
  // of raw durations. Restore the most advanced plan for each session.
  function merge(data) {
    for (const [id, list] of Object.entries(data.attempts)) {
      const byTime = new Map();
      for (const row of [...list, ...records(id)]) byTime.set(row.at, row);
      state.attempts[id] = [...byTime.values()].sort((a,b) => a.at - b.at).slice(-limit(id));
    }
    prune();
    for (const p of data.plans) {
      if (p.day !== dateOf() || !p.done.length) continue;
      const index = state.plans.findIndex(x => x.session === p.session);
      if (index < 0) state.plans.push(p);
      else if (p.done.length > state.plans[index].done.length) state.plans[index] = p;
    }
    save();
  }
  return { plan, progress, record, pick, summary, depth, exportData, valid, merge };
})();
