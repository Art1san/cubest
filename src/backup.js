// ---------- Export and import sessions
function saveFile(name, text, mime) {
  const blob = new Blob([text], { type: mime });
  // inside Claude the page may not download directly; use the downloads capability when it's there
  const viaClaude = window.claude && typeof window.claude.use === 'function'
    ? window.claude.use('downloads').then(d => d ? d.save({ filename: name, data: blob }).then(() => true) : false).catch(() => false) : Promise.resolve(false);
  viaClaude.then(ok => {
    if (ok) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });
}
const fileSafe = s => String(s).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'session';
const isoDay = () => new Date().toISOString().slice(0, 10);
function sessionCSV(sess) {
  const q = v => { const t = v == null ? '' : String(v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const sec = ms => ms == null ? '' : (ms / 1000).toFixed(2);
  const rows = [['No.', 'Time', 'Penalty', 'Result', 'Date', 'Scramble', 'Cross', 'F2L', 'OLL', 'PLL', 'OLL case', 'PLL case', 'Turns', 'TPS', 'Rotations', 'Timed by', 'Mode']];
  sess.solves.forEach((s, i) => {
    const res = solveTime(s), a = s.a || {}, turns = s.mv ? s.mv.split(' ').filter(Boolean).length : '';
    rows.push([i + 1, sec(s.t), s.pen === 'DNF' ? 'DNF' : s.pen ? '+2' : '', isFinite(res) ? sec(res) : 'DNF', new Date(s.d).toLocaleString(), s.scr || '',
      sec(a.cross), sec(a.f2l), sec(a.oll), sec(a.pll), a.ollCase || '', a.pllCase || '', turns, turns && s.t ? (turns / (s.t / 1000)).toFixed(2) : '',
      s.rot ? s.rot.length : '', s.manual ? 'hand' : s.cube || 'smart cube', s.guided ? 'Guided' : 'Solo']);
  });
  return rows.map(r => r.map(q).join(',')).join('\r\n');
}
function exportSessions(kind) {
  if (kind === 'csv') { const s = curSess(); if (!s.solves.length) { toast('This session has no solves yet'); return; } saveFile(`cubest-${fileSafe(s.name)}-${isoDay()}.csv`, '﻿' + sessionCSV(s), 'text/csv'); return; }
  // An explicit list keeps API credentials and remembered Bluetooth addresses local.
  const data = { app: 'Cubest', kind: 'sessions', version: 1, exported: new Date().toISOString(), sessions: kind === 'one' ? [curSess()] : SESS.list };
  if (kind !== 'one') {
    data.version = 2; data.kind = 'backup'; data.current = SESS.cur;
    data.training = { progress: store, algorithms: MYALG, custom: CUSTOM, algorithmTimes: ALGT, practice: TIMES,
      drills: Practice.exportData() };
    data.settings = {
      theme: THEME, layout: caseLayout, cb: +CB, hands: +Walkthrough.hands, 'hand-opacity': Walkthrough.opacity,
      wake: +WAKE.on, straight: +straightOn(), anim: ANIM.mode,
      insp: +TM.inspection, guide: +GD.on, 'guide-ll': GD.ll2 ? 2 : 1
    };
  }
  saveFile(kind === 'one' ? `cubest-${fileSafe(curSess().name)}-${isoDay()}.json` : `cubest-backup-${isoDay()}.json`, JSON.stringify(data), 'application/json');
}

function parseBackup(text) {
  const valid = ok => { if (!ok) throw new Error('Invalid Cubest backup'); };
  const object = x => x && typeof x === 'object' && !Array.isArray(x);
  const duration = n => Number.isFinite(n) && n >= 0;
  const times = a => Array.isArray(a) && a.every(duration);
  const analysis = a => a == null || (object(a) && (typeof a.raw === 'string' && a.raw.length ||
    (object(a.out) && ['drills', 'observations', 'priorities', 'strengths', 'weaknesses', 'cases_to_drill'].every(k =>
      a.out[k] == null || Array.isArray(a.out[k])))));
  const data = JSON.parse(text, (key, v) => {
    valid(!['__proto__', 'prototype', 'constructor'].includes(key));
    return v;
  });
  valid(data && data.app === 'Cubest' && [1, 2].includes(data.version ?? 1) && Array.isArray(data.sessions) && data.sessions.length);
  for (const session of data.sessions) {
    valid(session && typeof session.id === 'string' && session.id && typeof session.name === 'string' && Array.isArray(session.solves));
    valid(analysis(session.ai) && analysis(session.guidedAnalysis?.ai));
    for (const s of session.solves) {
      valid(s && duration(s.t) && Number.isFinite(s.d) && [undefined, null, 0, 2000, 'DNF'].includes(s.pen));
      valid((s.scr == null || typeof s.scr === 'string') && (s.mv == null || typeof s.mv === 'string'));
      valid((s.ts == null || times(s.ts)) && (s.rot == null || Array.isArray(s.rot)) && (s.guided == null || typeof s.guided === 'boolean'));
      valid(analysis(s.ai) && (!s.rot || s.rot.every(r => object(r) && Number.isFinite(r.t) && typeof r.a === 'string')));
      if (s.a != null) {
        valid(object(s.a) && (s.a.pairTimes == null || Array.isArray(s.a.pairTimes)));
        valid(['cross', 'f2l', 'oll', 'pll', 'htm'].every(k => s.a[k] == null || Number.isFinite(s.a[k])));
      }
    }
  }
  if (data.version !== 2) return { sessions: data.sessions };
  const t = data.training, settings = data.settings;
  valid(object(t) && object(settings));
  const cases = (values, test) => valid(object(values) && Object.entries(values).every(([id, v]) => findCase(id) && test(v)));
  const algorithm = a => typeof a === 'string' && a.length && Cube.parse(a).length > 0;
  cases(t.progress, v => [0, 1, 2].includes(v));
  cases(t.algorithms, algorithm);
  cases(t.custom, list => Array.isArray(list) && list.every(algorithm));
  cases(t.practice, times);
  valid(t.drills === undefined || Practice.valid(t.drills));
  cases(t.algorithmTimes, options => object(options) && Object.values(options).every(times));
  valid(['auto', 'dark', 'light'].includes(settings.theme) && ['smooth', 'fast', 'off'].includes(settings.anim));
  valid(settings.layout == null || ['list', 'grid'].includes(settings.layout));
  valid(settings.hands == null || [0, 1].includes(settings.hands));
  valid(settings['hand-opacity'] == null || Walkthrough.validOpacity(settings['hand-opacity']));
  valid(['cb', 'wake', 'straight', 'insp', 'guide'].every(k => [0, 1].includes(settings[k])) && [1, 2].includes(settings['guide-ll']));
  return data;
}

// Practice records contain durations, without dates. Match repeats by occurrence
// count so equal times survive and importing the same file twice is idempotent.
function mergeTimes(local = [], incoming) {
  const missing = incoming.slice();
  for (const t of local) {
    const i = missing.indexOf(t);
    if (i >= 0) missing.splice(i, 1);
  }
  return missing.concat(local).slice(-50);
}
function restoreTraining(t, settings) {
  if (t.drills) Practice.merge(t.drills);
  for (const [id, v] of Object.entries(t.progress)) store[id] = Math.max(getS(id), v);
  for (const [id, v] of Object.entries(t.custom)) CUSTOM[id] = [...new Set([...(CUSTOM[id] || []), ...v])];
  for (const [id, v] of Object.entries(t.algorithms)) MYALG[id] ??= v;
  for (const [id, v] of Object.entries(t.practice)) TIMES[id] = mergeTimes(TIMES[id], v);
  for (const [id, opts] of Object.entries(t.algorithmTimes)) {
    const dest = ALGT[id] ??= {};
    for (const [k, v] of Object.entries(opts)) dest[k] = mergeTimes(dest[k], v);
  }
  for (const [key, value] of Object.entries({ v1: store, myalg: MYALG, customalgs: CUSTOM, algtimes: ALGT, times: TIMES })) {
    lsSet('cfop-lab-' + key, value);
  }
  // Keep explicit choices on this device, including accessibility preferences.
  for (const key of ['theme', 'layout', 'cb', 'hands', 'hand-opacity', 'wake', 'straight', 'anim', 'insp', 'guide', 'guide-ll']) {
    if (settings[key] == null) continue;
    const storageKey = 'cfop-lab-' + key;
    try { if (localStorage.getItem(storageKey) != null) continue; } catch (e) {}
    historyStore.preference(storageKey, String(settings[key]));
    if (key === 'theme') THEME = settings.theme;
    if (key === 'layout') caseLayout = settings.layout;
    if (key === 'cb') CB = !!settings.cb;
    if (key === 'hands') Walkthrough.hands = !!settings.hands;
    if (key === 'hand-opacity') Walkthrough.opacity = settings['hand-opacity'];
    if (key === 'wake') WAKE.on = !!settings.wake;
    if (key === 'anim') ANIM.mode = settings.anim;
    if (key === 'insp') TM.inspection = !!settings.insp;
    if (key === 'guide') GD.on = !!settings.guide;
    if (key === 'guide-ll') GD.ll2 = settings['guide-ll'] === 2;
  }
  document.documentElement.classList.toggle('cb', CB);
  syncCB(); applyTheme(); wakeBtnSync(); wakeSync(); straightBtnSync();
  tr.cur = null;
}

// Merge into matching session IDs. Never clear the destination to restore a file.
async function importSessions(text) {
  if (!historyStore.ready || focusPhase()) { toast('Wait until the timer is idle to import'); return; }
  let data;
  try { data = parseBackup(text); } catch (e) { toast('Invalid or unsupported Cubest backup. Nothing changed.'); return; }
  const fresh = SESS.list.length === 1 && curSess().id === 's1' && curSess().name === 'Default session' && !SOLVES.length && !curSess().ai && !curSess().guidedAnalysis?.ai;
  if (fresh && data.version === 2) SESS.list = [];
  let addedS = 0, addedT = 0;
  for (const s of data.sessions) {
    let mine = SESS.list.find(x => x.id === s.id);
    if (!mine) {
      mine = { id: s.id, name: s.name || 'Imported session', solves: [] };
      SESS.list.push(mine); addedS++;
    }
    if (s.ai && !mine.ai) mine.ai = s.ai;
    if (s.guidedAnalysis?.ai && !mine.guidedAnalysis?.ai) mine.guidedAnalysis = { ai: s.guidedAnalysis.ai };
    const key = x => [x.d, x.t, !!x.guided].join(':');
    const have = new Set(mine.solves.map(key));
    for (const x of s.solves) {
      if (have.has(key(x))) continue;
      mine.solves.push(x); have.add(key(x)); addedT++;
    }
    mine.solves.sort((a, b) => a.d - b.d);
  }
  if (fresh && data.version === 2) SESS.cur = (SESS.list.find(s => s.id === data.current) || SESS.list[0]).id;
  SOLVES = curSess().solves; TM.last = SOLVES.at(-1) || null; TM.showResult = false;
  TM.celebrate = null; TM.clearArm = false; TM.page = 0; TM.statsGuided = false;
  if (data.training) restoreTraining(data.training, data.settings);
  const saved = saveSolves();
  rerender();
  if (await saved) {
    const summary = addedS || addedT ? `Imported ${addedT} solve${addedT === 1 ? '' : 's'}${addedS ? ' in ' + addedS + ' new session' + (addedS === 1 ? '' : 's') : ''}` : 'No new solves';
    toast(summary + (data.training ? ' · Training data merged' : ''));
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-exp]'); if (!b) return;
  if (!historyStore.ready) { toast('Loading solve history…'); return; }
  const k = b.dataset.exp;
  if (k === 'import') { const f = document.getElementById('imp-file'); f.value = ''; f.click(); return; }
  closePops(); exportSessions(k);
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'imp-file' || !e.target.files[0]) return;
  closePops();
  let text;
  try { text = await e.target.files[0].text(); } catch (err) { toast('Could not read this backup'); return; }
  await importSessions(text);
});

