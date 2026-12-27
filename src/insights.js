// Insights shares the active session and Solo/Guided selector with the timer.
const Insights = (() => {
  const windows = Trends.windows;
  const labels = { time: 'Solve time', ...Object.fromEntries(windows.map(n => ['ao' + n, 'ao' + n])),
    ...Trends.stages, rec: 'Recognition', exec: 'Execution', moves: 'Turns', tps: 'TPS', rotations: 'Rotations' };
  const format = (k, t) => t == null ? '–' : k === 'tps' ? t.toFixed(2) : k === 'moves' || k === 'rotations' ? String(t) : fmtS(t);
  const stamp = s => new Date(s.d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  let limit = 100, metric = 'time', data, recordFilter = 'time', recordPage = 0;
  const option = (key, value, name) => `<option value="${esc(key)}" ${key === value ? 'selected' : ''}>${esc(name)}</option>`;
  const heading = text => `<h2>${text}</h2>`;
  const open = (idx, label) => `<button class="in-link" data-open="${idx}">${label}</button>`;
  function top(group) {
    const { solo, guided } = sessionGroups();
    const mode = (g, label) => `<button data-in-mode="${g.guided}" class="seg ${g === group ? 'on' : ''}" aria-pressed="${g === group}" ${g.solves.length ? '' : 'disabled'}>${label} (${g.solves.length})</button>`;
    return `<section class="intro in-intro"><div class="page-name"><h1>Insights</h1>${helpMenu([['insights', 'Reading Insights'], ['analysis', 'Review a solve']])}</div>
      <div class="in-tools">${guided.solves.length ? `<div class="segs" role="group" aria-label="Solve mode">${mode(solo, 'Solo')}${mode(guided, 'Guided')}</div>` : ''}
      <select aria-label="Session" id="in-session">${SESS.list.map(s => option(s.id, SESS.cur, s.name)).join('')}</select>
      ${group.solves.length ? `<select id="in-period" aria-label="Trend range">${[25, 100, 250, 0].map(n => option(n, limit, n ? 'Last ' + n : 'All solves')).join('')}</select>` : ''}</div></section>`;
  }
  function empty() {
    return `<section class="in-box in-empty">
      <div class="in-illustration" aria-hidden="true">${cube3D(Cube.apply(Cube.solved(), "R U R' U' F2"), HOME)}</div>
      <div><span class="dr-kicker">No solves in this session</span>${heading('Track your progress')}
      <p>Time a solve to start your chart. Connect a smart cube to review pauses, replay turns and spot cases to practise.</p>
      <div class="in-tools"><a class="primary" href="#timer">${uiIcon('timer')} Open timer</a><button class="ghost" data-example>${uiIcon('play')} Try a 3D replay</button></div></div></section>`;
  }

  function averages() {
    const { rows, best } = data, row = rows.at(-1);
    const total = selectedGroup().solves.length, next = windows.find(n => n > total);
    return `<div class="in-box in-avg">${heading('Session averages')}
      <table><thead><tr><th>Metric</th><th>Current</th><th>Best</th></tr></thead>
      <tbody>${['time', ...windows.map(n => 'ao' + n)].map(k => `<tr><th scope="row">${k === 'time' ? 'Single' : k}</th>
        <td>${fmtS(row[k])}</td><td>${best[k] ? open(best[k].idx, fmtS(best[k][k])) : '–'}</td></tr>`).join('')}</tbody></table>
      <p>${next ? `${next-total} more ${next-total === 1 ? 'solve' : 'solves'} to reach ao${next}. ` : ''}Select a best time to review it.</p></div>`;
  }
  function chartShell() {
    return `<section class="in-box in-chart"><div class="in-head">${heading('Progress')}
      <select id="in-metric" aria-label="Chart metric">${Object.entries(labels).map(([k, name]) => option(k, metric, name)).join('')}</select></div>
      <div id="in-plot">${plot()}</div></section>`;
  }
  // Chart coordinates are independent of screen width. Keep labels and markers
  // in CSS pixels, so their text and shapes stay readable on smaller screens.
  const x = i => data.rows.length === 1 ? 50 : 100 * i / (data.rows.length - 1);
  function plot() {
    const { rows, mean, count } = data;
    const second = metric === 'time' ? 'ao12' : metric === 'rec' ? 'exec' : null;
    const keys = second && rows.some(r => Number.isFinite(r[second])) ? [metric, second] : [metric];
    let low = Infinity, high = -Infinity, last = -1;
    rows.forEach((r, i) => keys.forEach(k => {
      if (!Number.isFinite(r[k])) return;
      low = Math.min(low, r[k]); high = Math.max(high, r[k]);
      if (metric === k) last = i;
    }));
    const n = rows.length;
    const failures = n - count;
    const info = `<p class="in-summary">${n} ${n === 1 ? 'solve' : 'solves'} · Mean <b>${fmtS(mean)}</b>${failures ? ` · ${failures} DNF` : ''}</p>`;
    if (last < 0 && metric.startsWith('ao') && rows.some(r => r[metric] === Infinity)) {
      return info + '<p class="in-nodata">Every available average in this range is a DNF.</p>' + open(rows.at(-1).idx, 'Review latest solve ›');
    }
    if (last < 0 && metric !== 'time') {
      const missing = metric.startsWith('ao') ? 'This average needs ' + metric.slice(2) + ' solves and enough valid times.' :
        metric === 'rotations' ? 'Record a solve with a cube that reports gyro data.' : 'This metric needs a smart-cube recording.';
      return info + `<p class="in-nodata">${missing}</p>`;
    }
    if (low === Infinity) return info + '<p class="in-nodata">No completed solve times in this range.</p>' + open(rows.at(-1).idx, 'Review latest solve ›');
    if (low === high) { low = Math.max(0, low - (low * .1 || 1)); high += high * .1 || 1; }
    const y = v => 100 - (v - low) * 100 / (high - low);
    const path = k => {
      let d = '', start = true, prev;
      const dots = [];
      rows.forEach((row, i) => {
        const v = row[k];
        if (!Number.isFinite(v)) { start = true; prev = null; return; }
        const a = x(i), b = y(v);
        if (n < 60 || (start && !Number.isFinite(rows[i + 1]?.[k]))) dots.push(`<i class="in-dot ${k === metric ? '' : 'second'}" style="left:${a}%;top:${b}%"></i>`);
        // Collapse subpixel runs of identical values in long histories.
        if (prev !== v || rows[i + 1]?.[k] !== v) d += (start ? 'M' : 'L') + (a * 10).toFixed(2) + ' ' + (b * 2).toFixed(2);
        start = false; prev = v;
      });
      return `<svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" vector-effect="non-scaling-stroke" fill="none" class="${k === metric ? 'in-line' : 'in-dash'}"/></svg>${dots.join('')}`;
    };
    const axis = Array.from({ length: 5 }, (_, i) => {
      const v = high - (high - low) * i / 4;
      const axisText = ['moves', 'rotations', 'tps'].includes(metric) ? +v.toFixed(2) : fmtS(v);
      return `<div class="in-gridline" style="top:${25*i}%"><span>${axisText}</span></div>`;
    }).join('');
    const start = metric.startsWith('ao') || metric === 'time' ? n - 1 : last;
    const missed = metric === 'time' && failures ? rows.map((r, i) =>
      r.time === Infinity ? `<i class="in-miss" aria-hidden="true" style="left:${x(i)}%">×</i>` : '').join('') : '';
    const caption = metric === 'time' ? info : `<p class="in-summary">${rows.filter(r => Number.isFinite(r[metric])).length} of ${n} solves · Median ${format(metric, Trends.median(rows.map(r => r[metric])))}</p>`;
    return `${caption}<div class="in-legend"><span>${labels[metric]}</span>${keys.length > 1 ? '<span>' + labels[second] + '</span>' : ''}${missed ? '<span class="miss-key">× DNF</span>' : ''}</div>
      <div class="in-graph" data-low="${low}" data-high="${high}">
        ${axis}${keys.map(path).join('')}${missed}<i class="in-cursor"></i><i class="in-point" hidden></i>
        <input type="range" aria-label="Review solve on chart" id="in-cursor" min="0" max="${n-1}" value="${start}">
        <div class="in-axis"><span>#${rows[0].idx+1}</span>${n > 1 ? `<span>#${rows.at(-1).idx+1}</span>` : ''}</div>
      </div><div class="in-selection"><div id="in-detail">${pointText(start)}</div>
        <div class="in-shift"><button data-shift="-1" aria-label="Previous solve on chart">${uiIcon('back')}</button>
          <button data-shift="1" aria-label="Next solve on chart">${uiIcon('next')}</button></div></div>`;
  }
  function pointText(i) {
    const r = data.rows[i];
    return `<span>#${r.idx+1} · ${stamp(r.s)}</span><b>${format(metric, r[metric])}${metric === 'time' && r.s.pen === 2000 ? '+' : ''}</b>
      ${open(r.idx, 'Review solve ›')}`;
  }
  function cursor() {
    const el = $('#in-cursor');
    if (!el) return;
    const i = +el.value, row = data.rows[i], v = row[metric];
    const graph = el.parentNode, { low, high } = graph.dataset;
    graph.querySelector('.in-cursor').style.left = x(i) + '%';
    const mark = graph.querySelector('.in-point');
    mark.hidden = !Number.isFinite(v);
    if (!mark.hidden) {
      mark.style.left = x(i) + '%';
      mark.style.top = (100 - (v - low) * 100 / (high - low)) + '%';
    }
    $('#in-detail').innerHTML = pointText(i);
    graph.querySelector('.in-cursor').classList.toggle('miss', v === Infinity);
    $('[data-shift="-1"]').disabled = i === 0;
    $('[data-shift="1"]').disabled = i === data.rows.length - 1;
    el.setAttribute('aria-valuetext', `Solve ${row.idx+1}, ${labels[metric]} ${format(metric, v)}`);
  }

  function stages() {
    const available = data.stageStats.filter(a => a.n);
    const max = Math.max(...available.map(a => a.mid), 1);
    const focus = available.filter(a => a.gap >= 100).sort((a,b) => b.gap - a.gap)[0];
    const tips = {
      cross: 'Plan the entire cross during inspection.',
      f2l: 'Track the next pair while inserting the current one.',
      oll: 'Identify the pattern before starting the algorithm.',
      pll: 'Try identifying the case from two sides.'
    };
    const note = focus ? `<b>${focus.name} has the largest gap.</b> ${tips[focus.key]}
        <a href="#train/${focus.key}">Practise ${focus.name} ${uiIcon('next')}</a>` :
      available.some(a => a.target != null) ? 'Your stage times are consistent within 0.10s of your faster benchmark.' : 'Five timed attempts per stage unlock a comparison.';
    return `<section class="in-box">${heading('Stage breakdown')}
      <p>Compare your typical time with your fastest quarter of solves. Select a stage to see its trend.</p>
      <div class="stage-labels"><span>Stage</span><span>Median</span><span>Gap</span></div>
      <div class="in-stages">${available.map(a => `<button data-in-stage="${a.key}" data-cfop="${a.key}" title="Show ${a.name} trend">
        <span>${a.name} <small>×${a.n}</small></span><i><i style="width:${a.mid / max * 100}%"></i></i>
        <b>${fmtS(a.mid)}</b><span>${a.gap == null ? '–' : fmtS(a.gap)}</span></button>`).join('')}</div>
      <p class="in-tip">${note}</p></section>`;
  }
  function caseList({ weak, improved }) {
    const link = id => `<button class="in-link" data-case-open="${esc(id)}">${esc(caseName(findCase(id)))} ›</button>`;
    return `${weak.length ? `<p>Slower than your other cases in the same stage. Select a case to practise.</p>
      ${weak.slice(0, 3).map(c => `<div class="in-case"><div>${link(c.id)}<p>${c.reason} · ${c.n} attempts · ${fmtS(c.mid)} vs ${fmtS(c.ref)}</p></div>
        <button class="ghost small" data-review="${c.sample.idx}" data-stage="${c.sample.step}" aria-label="Review ${esc(c.id)} in solve ${c.sample.idx+1}">+${fmtS(c.gap)} ›</button></div>`).join('')}` :
      '<p>No recurring slow cases detected. Comparisons need three attempts at one case and three attempts at other cases in that stage.</p>'}
      ${improved.length ? `<h3>Most improved</h3>${improved.slice(0, 3).map(c => `<div class="in-case"><div>${link(c.id)}<p>${c.n} attempts · ${fmtS(c.from)} → ${fmtS(c.to)}</p></div><b>−${fmtS(c.gap)}</b></div>`).join('')}` : ''}`;
  }
  // Let the chart paint before identifying F2L cases in older recordings.
  function fillCases(snapshot) {
    const box = $('#in-cases');
    if (!box || snapshot !== data) return;
    let i = 0;
    const cases = [];
    function batch() {
      if (!box.isConnected || snapshot !== data) return;
      const end = performance.now() + 9;
      while (i < snapshot.rows.length && performance.now() < end) Trends.collect(snapshot.rows[i++], cases);
      if (i < snapshot.rows.length) setTimeout(batch, 0);
      else box.innerHTML = caseList(Trends.rank(cases));
    }
    batch();
  }
  function records() {
    const filtered = data.records.filter(r => r.key === recordFilter);
    recordPage = Math.min(recordPage, Math.max(0, Math.ceil(filtered.length / 5) - 1));
    return `<div class="in-head">${heading('Personal best history')}
      <select aria-label="Personal best metric" id="in-record-metric">${['time', ...windows.map(n => 'ao' + n)].map(k => option(k, recordFilter, k === 'time' ? 'Single' : k)).join('')}</select></div>
      ${filtered.length ? filtered.slice(recordPage * 5, recordPage * 5 + 5).map(({row, key}) => `<div class="in-record"><span>${stamp(row.s)}</span><span>Solve #${row.idx+1}</span>${open(row.idx, fmtS(row[key]) + ' ›')}</div>`).join('') :
        '<p>No valid result yet for this metric.</p>'}
      ${filtered.length > 5 ? `<div class="history-pages"><button class="ghost small" data-in-page="-1" ${!recordPage?'disabled':''}>Newer</button><span>${recordPage+1} / ${Math.ceil(filtered.length/5)}</span><button class="ghost small" data-in-page="1" ${(recordPage+1)*5 >= filtered.length?'disabled':''}>Older</button></div>` : ''}`;
  }
  function render() {
    if (!historyStore.ready) return '<p role="status">Loading solve history…</p>';
    const group = selectedGroup(), head = top(group);
    if (!group.solves.length) { data = null; return head + empty(); }
    const snapshot = data = Trends.build(group, limit);
    setTimeout(() => { if (snapshot === data) { cursor(); fillCases(snapshot); } }, 0);
    const hasStages = data.stageStats.some(a => a.n);
    const last = data.rows.findLast(r => !r.s.manual && r.s.mv && r.s.scr);
    return `${head}<div class="in-layout">
      ${chartShell()}${averages()}
      ${hasStages ? stages() + `<section class="in-box"><div class="in-head">${heading('Cases to review')}${last ? open(last.idx, 'Latest replay ›') : ''}</div><div id="in-cases"><p role="status">Checking recurring cases…</p></div><a href="#train/daily" class="in-link">Daily practice ›</a></section>` :
      `<section class="in-box in-wide in-head"><div>${heading('3D replay and stage analysis')}<p>Record a smart-cube solve to see individual turns and cases here.</p></div><button class="ghost" data-example>Try a 3D replay</button></section>`}
      ${group.guided ? '' : `<section class="in-box in-wide" id="in-records">${records()}</section>`}
    </div>`;
  }
  function updatePlot() {
    $('#in-metric').value = metric;
    $('#in-plot').innerHTML = plot();
    cursor();
  }
  function refresh() {
    if ($('#main').dataset.v === 'insights') rerender();
  }
  document.addEventListener('input', e => { if (e.target.id === 'in-cursor') cursor(); });
  document.addEventListener('change', e => {
    const { id, value } = e.target;
    if (id === 'in-metric') { metric = value; updatePlot(); }
    if (id === 'in-record-metric') {
      recordFilter = value; recordPage = 0; $('#in-records').innerHTML = records(); $('#in-record-metric').focus();
    }
    if (id === 'in-period' || id === 'in-session') {
      if (id === 'in-session') { switchSession(value); metric = recordFilter = 'time'; recordPage = 0; }
      else limit = +value;
      refresh(); document.getElementById(id)?.focus({ preventScroll: true });
    }
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.shift) {
      const picker = $('#in-cursor');
      picker.value = +picker.value + Number(d.shift);
      cursor();
      if (b.disabled) picker.focus({preventScroll:true});
    }
    if (d.inMode != null) {
      TM.statsGuided = d.inMode === 'true'; TM.page = 0; recordPage = 0; metric = 'time'; refresh();
      document.querySelector('[data-in-mode="' + d.inMode + '"]')?.focus({ preventScroll: true });
    }
    if (d.inStage) { metric = d.inStage; updatePlot(); $('#in-metric').focus(); $('.in-chart').scrollIntoView({ block: 'center' }); }
    if (d.inPage) { recordPage += +d.inPage; $('#in-records').innerHTML = records(); }
    if (d.review != null) { openSolve(+d.review); Replay.jump(+d.stage); }
    if (d.example != null) Replay.example();
  });
  views.insights = render;
  return { refresh };
})();
