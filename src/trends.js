// Local statistics. Work on a single mode in session order. Keep original solve
// indices for review and never reclassify a solve when there is too little data.
const Trends = (() => {
  const stages = { cross: 'Cross', f2l: 'F2L', oll: 'OLL', pll: 'PLL' };
  const windows = [5, 12, 50, 100];
  const valid = n => Number.isFinite(n) && n >= 0;
  const median = a => quantile(a, .5);
  function quantile(values, q) {
    const sorted = values.filter(valid).sort((a, b) => a - b);
    if (!sorted.length) return null;
    const i = q * (sorted.length - 1), lo = Math.floor(i);
    return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo);
  }

  // Same trim and DNF rules as avgOf, without resorting every window.
  function rolling(times, n) {
    const sorted = [], cut = Math.max(1, Math.ceil(n * .05));
    return times.map((t, i) => {
      if (i >= n) sorted.splice(sorted.indexOf(times[i - n]), 1);
      let l = 0, r = sorted.length;
      while (l < r) {
        const mid = (l + r) >> 1;
        if (t > sorted[mid]) l = mid + 1; else r = mid;
      }
      sorted.splice(l, 0, t);
      if (sorted.length < n) return null;
      let sum = 0;
      for (let j = cut; j < n - cut; j++) sum += sorted[j];
      return sum / (n - 2 * cut);
    });
  }

  // Indices count completed turns. ts[0] is the first turn, at time zero.
  function splits(s) {
    const a = s.a, i = a?.idx, ts = s.ts;
    if (!Array.isArray(ts) || !ts.length || !Array.isArray(i?.pairs) ||
        i.end !== ts.length || !ts.every((t, j) => valid(t) && (!j || t >= ts[j - 1]))) return [];
    const bounds = [0, i.cross, ...i.pairs, i.oll, i.end];
    if (i.pairs.length !== 4 || i.pairs[3] !== i.f2l || !bounds.every((x, j) =>
        Number.isInteger(x) && (!j || x >= bounds[j - 1]))) return [];
    const time = j => j ? ts[j - 1] : 0;
    return bounds.slice(1).map((end, k) => {
      const start = bounds[k], t = time(end) - time(start);
      const rec = k && end > start ? time(start + 1) - time(start) : 0;
      return { start, end, t, rec, exec: t - rec };
    });
  }
  function pairCases(states, a) {
    return a.idx.pairs.map((end, k) => {
      const start = k ? a.idx.pairs[k - 1] : a.idx.cross;
      if (start >= end) return null;
      try { return F2L.caseForPair(states[start], states[end], a.bottom)?.id || null; }
      catch { return null; }
    });
  }
  // Older solves already include boundary indices. Only replay the prefix once,
  // keeping the five boundary positions, without changing the stored recording.
  const pairsCache = new WeakMap();
  function pairsFor(s) {
    if (Array.isArray(s.a?.pairCases)) return s.a.pairCases;
    if (pairsCache.has(s)) return pairsCache.get(s);
    let ids = [];
    try {
      const a = s.a, i = a.idx, moves = s.mv.trim().split(/\s+/);
      if (moves.length === i.end && i.end === s.ts.length && i.f2l <= i.end) {
        const st = Cube.apply(Cube.solved(), s.scr), states = {};
        let prev = 0;
        for (const end of [i.cross, ...i.pairs]) {
          Cube.apply(st, moves.slice(prev, end).join(' '));
          states[end] = Cube.clone(st);
          prev = end;
        }
        ids = pairCases(states, a);
      }
    } catch { /* Partial recording. */ }
    pairsCache.set(s, ids);
    return ids;
  }
  function detail(row) {
    const { s } = row, a = s.a;
    if (s.manual || !Number.isFinite(row.time)) return;
    for (const k of Object.keys(stages)) {
      if (valid(a?.[k]) && a[k + 'Case'] !== 'skip') row[k] = a[k];
    }
    if (valid(a?.htm) && a.htm > 0) {
      row.moves = a.htm;
      if (s.t) row.tps = a.htm * 1000 / s.t;
    }
    if (Array.isArray(s.rot)) row.rotations = s.rot.length;
    else if (valid(s.rs?.total)) row.rotations = s.rs.total;
    row.parts = splits(s);
    if (row.parts.length) {
      row.rec = row.parts.reduce((sum, p) => sum + p.rec, 0);
      row.exec = row.parts.reduce((sum, p) => sum + p.exec, 0);
    }
  }
  function build(group, limit) {
    const all = group.solves.map((s, i) => ({ s, idx: group.indices[i], time: solveTime(s) }));
    const times = all.map(r => r.time);
    for (const n of windows) rolling(times, n).forEach((v, i) => all[i]['ao' + n] = v);
    const best = {}, records = [];
    for (const row of all) for (const key of ['time', ...windows.map(n => 'ao' + n)]) {
      const t = row[key];
      if (Number.isFinite(t) && (!best[key] || t < best[key][key])) {
        best[key] = row;
        if (!group.guided) records.push({ row, key });
      }
    }
    const rows = limit ? all.slice(-limit) : all;
    rows.forEach(detail);
    const timesShown = rows.map(r => r.time).filter(Number.isFinite);
    const stageStats = Object.entries(stages).map(([key, name]) => {
      const values = rows.map(r => r[key]).filter(x => valid(x) && x > 0);
      const mid = median(values), target = values.length >= 5 ? quantile(values, .25) : null;
      return { key, name, n: values.length, mid, target, gap: target == null ? null : mid - target };
    });
    return { rows, best, records: records.reverse(), stageStats, count: timesShown.length,
      mean: timesShown.length ? timesShown.reduce((x, y) => x + y, 0) / timesShown.length : null };
  }

  // A recurring case is compared only with other cases in its own stage.
  // Use medians to avoid turning one long interruption into a training prompt.
  function rank(cases) {
    const byId = new Map();
    for (const c of cases) {
      if (!byId.has(c.id)) byId.set(c.id, []);
      byId.get(c.id).push(c);
    }
    const weak = [], improved = [];
    const typical = (v, key) => median(v.map(x => x[key]));
    for (const [id, items] of byId) {
      const n = items.length;
      if (n < 3) continue;
      const kind = items[0].kind;
      const other = cases.filter(c => c.kind === kind && c.id !== id);
      const mid = typical(items, 't'), ref = typical(other, 't');
      if (other.length >= 3 && mid - ref >= Math.max(250, .1 * ref)) {
        let reason = 'Stage time';
        if ([items, other].every(group => group.filter(x => valid(x.rec)).length >= 3)) {
          const pause = typical(items, 'rec') - typical(other, 'rec');
          const turns = typical(items, 'exec') - typical(other, 'exec');
          reason = pause > turns ? 'Recognition' : 'Execution';
        }
        const sample = items.reduce((a, b) => Math.abs(a.t - mid) < Math.abs(b.t - mid) ? a : b);
        weak.push({ id, n, kind, mid, ref, reason, sample, gap: mid - ref });
      }
      if (n >= 6) {
        const half = Math.floor(n / 2);
        const from = typical(items.slice(0, half), 't'), to = typical(items.slice(-half), 't');
        if (from - to >= 100) improved.push({ id, n, from, to, gap: from - to });
      }
    }
    for (const list of [weak, improved]) list.sort((a, b) => b.gap - a.gap);
    return { weak, improved };
  }
  function collect(row, out) {
    const { s, parts, idx } = row;
    if (!parts || !s.a) return;
    function add(kind, id, k, time) {
      if (!id || id === 'skip' || !findCase(id) || !valid(time) || time === 0) return;
      out.push({ kind, id, t: time, rec: parts[k]?.rec, exec: parts[k]?.exec, idx, step: k });
    }
    add('OLL', s.a.ollCase, 5, row.oll);
    add('PLL', s.a.pllCase, 6, row.pll);
    if (parts.length || Array.isArray(s.a.pairCases)) {
      pairsFor(s).slice(0, 4).forEach((id, j) => add('F2L', id, j + 1, parts[j + 1]?.t ?? s.a.pairTimes?.[j]));
    }
  }
  return { build, collect, rank, pairCases, stages, windows, median, rolling };
})();
