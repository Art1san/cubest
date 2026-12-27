// ---------- AI coach for a solve: Claude (built in when the page runs as a Claude artifact, or your own
// Anthropic API key) or Gemini (your own Google AI key). Keys stay in this browser; calls go straight to the provider.
const AI_DEFAULT = { provider: 'claude', keys: { claude: '', gemini: '' }, model: { claude: 'claude-sonnet-5-5', gemini: 'gemini-3.6-flash' } };
let AIS = (() => { try { const v = JSON.parse(localStorage.getItem('cfop-lab-ai') || 'null'); return v ? { ...AI_DEFAULT, ...v, keys: { ...AI_DEFAULT.keys, ...v.keys }, model: { ...AI_DEFAULT.model, ...v.model } } : JSON.parse(JSON.stringify(AI_DEFAULT)); } catch (e) { return JSON.parse(JSON.stringify(AI_DEFAULT)); } })();
const aiSave = () => historyStore.preference('cfop-lab-ai', JSON.stringify(AIS));
const AI = { busy: false, err: '', open: false, builtIn: undefined };
// built-in Claude (only inside the claude.ai artifact); resolves null elsewhere
let aiBuiltInP = null;
function aiBuiltIn() {
  if (!aiBuiltInP) aiBuiltInP = (window.claude && typeof window.claude.use === 'function' ? window.claude.use('sample').catch(() => null) : Promise.resolve(null))
    .then(s => { AI.builtIn = s; aiRefresh(); return s; });
  return aiBuiltInP;
}
const PROV = { claude: 'Claude', gemini: 'Gemini' };
const aiReady = () => !!(AI.builtIn && AIS.provider === 'claude') || !!AIS.keys[AIS.provider];

// ---- what the coach is told
function aiData(s) {
  const R = reconstruct(s); if (!R || !R.ok) return null;
  const group = s.guided ? sessionGroups().guided : sessionGroups().solo, peers = group.solves;
  const A = R.a, i = peers.indexOf(s), sec = ms => ms == null ? null : Math.round(ms) / 1000;
  let used = {}; try { used = algUseFromSolve(s); } catch (e) {}
  const algInfo = u => !u ? null : { case: u.c && u.c.id, alg_used: u.det ? (u.det.alg || u.det.user) : null, listed: !!(u.det && u.det.alg), my_alg: u.c ? myAlg(u.c) : null };
  const prev = peers.slice(Math.max(0, i - 12), i);
  return {
    time_s: sec(solveTime(s)), penalty: s.pen || null, scramble: s.scr, cross_colour: CNAME[R.crossColour],
    turns: R.steps.reduce((a, x) => a + x.turns, 0), rotations: s.rot ? s.rot.length : 'not recorded (no gyro)',
    steps: R.steps.map(x => ({ step: x.name, case: x.f2lCase ? (x.f2lCase === 'advanced' ? 'advanced pair' : 'F2L ' + x.f2lCase.n) : x.name === 'OLL' ? A.ollCase : x.name === 'PLL' ? A.pllCase : null,
      recognition_s: sec(x.recog), execution_s: sec(x.exec), total_s: sec(x.time), turns: x.turns, tps: x.time ? +(x.turns / (x.time / 1000)).toFixed(2) : null,
      rotations: x.rots ? x.rots.map(r => r.a) : undefined, moves: x.notation.join(' ') })),
    two_look: { oll: A.twoLookOLL, pll: A.twoLookPLL }, oll_alg: algInfo(used.oll), pll_alg: algInfo(used.pll),
    session: { mode: s.guided ? 'guided' : 'solo', solves: peers.length, best_s: sec(group.best), ao5_s: sec(avgOf(peers.slice(0, i + 1), 5)), ao12_s: sec(avgOf(peers.slice(0, i + 1), 12)),
      avg_previous_12: prev.length ? { cross: sec(stageAvg(prev, 'cross')), f2l: sec(stageAvg(prev, 'f2l')), oll: sec(stageAvg(prev, 'oll')), pll: sec(stageAvg(prev, 'pll')) } : null },
  };
}
function aiPrompt(s) {
  const d = aiData(s); if (!d) return null;
  return `You are an experienced speedcubing coach reviewing one CFOP solve recorded on a smart cube. The solver is colourblind (protanopia), so never rely on colour names alone when describing pieces; use positions (front-right slot, back-left, etc.).

Data (times in seconds; "recognition" is the pause before a step's first turn; moves are written with the cross on the bottom; rotations are cube rotations from the gyro, not written in the moves):
${JSON.stringify(d, null, 1)}

Give specific, honest coaching for THIS solve, compared with the solver's own recent averages where given. Look at: where the most time went relative to their averages; recognition pauses (look-ahead) vs execution; F2L pair efficiency (about 7-9 turns per pair is typical, 12+ suggests an inefficient insert), slot order and rotations; cross move count (8 or fewer is the goal); whether OLL/PLL were 1-look or 2-look and whether the alg used was their chosen one. Name concrete moves or pairs from the reconstruction when useful. Don't pad, don't praise generically.

Reply with ONLY a JSON object, no markdown fence:
{"headline": "one sentence verdict", "biggest_loss": {"stage": "Cross|F2L|OLL|PLL", "seconds": number, "why": "one or two sentences"}, "observations": ["3 to 5 short specific points"], "drills": ["2 or 3 concrete things to practise next"]}`;
}

// ---- providers
async function aiCall(prompt) {
  const p = AIS.provider;
  if (p === 'claude' && AI.builtIn && !AIS.keys.claude) { const r = await AI.builtIn(prompt, { modelTier: 'default' }); return { text: r.text, by: 'Claude' }; }
  const key = AIS.keys[p]; if (!key) throw new Error(`Add your ${PROV[p]} API key in AI settings first.`);
  if (p === 'claude') {
    const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: AIS.model.claude || AI_DEFAULT.model.claude, max_tokens: 4000, messages: [{ role: 'user', content: prompt }] }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((j.error && j.error.message) || 'Claude API error ' + res.status);
    return { text: (j.content || []).filter(c => c.type === 'text').map(c => c.text).join(''), by: 'Claude (' + (j.model || AIS.model.claude) + ')', cut: j.stop_reason === 'max_tokens' };
  }
  const model = AIS.model.gemini || AI_DEFAULT.model.gemini;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 16384 } }) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((j.error && j.error.message) || 'Gemini API error ' + res.status);
  const c = j.candidates && j.candidates[0];
  return { text: c && c.content ? (c.content.parts || []).filter(x => !x.thought).map(x => x.text || '').join('') : '', by: 'Gemini (' + model + ')', cut: !!c && c.finishReason === 'MAX_TOKENS' };
}
function aiParse(text) {
  const t = (text || '').replace(/^[^{]*/, '').replace(/```\s*$/, '').trim(); if (!t) return null;
  const good = o => o && typeof o === 'object' && (o.headline || o.observations || o.priorities) ? o : null;
  try { return good(JSON.parse(t.slice(0, t.lastIndexOf('}') + 1))); } catch (e) {}
  // a reply cut off part-way: keep everything up to the last complete item and close the brackets
  const closersAt = end => { const st = []; let str = false, esc2 = false;
    for (let i = 0; i < end; i++) { const ch = t[i]; if (str) { if (esc2) esc2 = false; else if (ch === '\\') esc2 = true; else if (ch === '"') str = false; continue; }
      if (ch === '"') str = true; else if (ch === '{') st.push('}'); else if (ch === '[') st.push(']'); else if (ch === '}' || ch === ']') st.pop(); }
    return str ? null : st.reverse().join(''); };
  for (let i = t.length, tries = 0; i > 0 && tries < 400; i--) {
    if (t[i] !== ',' && t[i] !== '}' && t[i] !== ']' && i !== t.length) continue; tries++;
    const cut = t[i] === '}' || t[i] === ']' ? i + 1 : i, cl = closersAt(cut); if (cl == null) continue;
    try { const o = good(JSON.parse(t.slice(0, cut) + cl)); if (o) { o._partial = true; return o; } } catch (e) {}
  }
  return null;
}
function aiErrMsg(e) {
  const msg = e && (e.code === 'not_granted' ? 'Claude access was declined for this page.' : e.code === 'rate_limited' ? 'Too many requests. Try again in a minute.' : e.message) || 'Something went wrong.';
  return /Failed to fetch|NetworkError/i.test(msg) ? `Couldn't reach ${PROV[AIS.provider]}. Check your connection, or this page may not be allowed to call it.` : msg;
}
async function aiRun(T) {
  const s = T.obj, prompt = T.prompt(s); if (!prompt || AI.busy) return;
  AI.busy = true; AI.err = ''; aiRefresh();
  try {
    if (AIS.provider === 'claude' && !AIS.keys.claude) await aiBuiltIn();
    const r = await aiCall(prompt), out = aiParse(r.text);
    if (!out && r.cut) throw new Error(`${PROV[AIS.provider]} ran out of room before finishing its answer. Try Regenerate.`);
    s.ai = out ? { out, by: r.by, at: Date.now() } : { raw: (r.text || '').slice(0, 4000), by: r.by, at: Date.now() };
    if (T.kind === 'session') { s.ai.n = T.count; s.ai.mode = T.mode; }
    saveSolves(T.kind === 'session' ? null : s);
  } catch (e) {
    AI.err = aiErrMsg(e);
  }
  AI.busy = false; aiRefresh();
}

// ---- UI inside the solve analysis
function aiResultHTML(a) {
  if (a.raw) { const o = aiParse(a.raw); if (!o) return `<div class="ai-out"><p class="ai-raw">${esc(a.raw)}</p></div>`; a = { ...a, out: o }; }
  const o = a.out, L = o.biggest_loss, partial = o._partial ? `<p class="hint">The reply was cut off, so this may be missing its last points. Regenerate for the full version.</p>` : '';
  const list = (h, xs, cls = '') => (xs || []).length ? `<h4>${h}</h4><ul class="${cls}">${xs.map(x => `<li>${typeof x === 'object' && x ? `<b>${esc(String(x.area || x.case || ''))}</b>${x.area || x.case ? ': ' : ''}${esc(String(x.detail || x.why || ''))}` : esc(String(x))}</li>`).join('')}</ul>` : '';
  if (o.priorities || o.weaknesses) return `<div class="ai-out"><p class="ai-head">${esc(o.headline || '')}</p>${o.trend ? `<p class="ai-trend">${esc(o.trend)}</p>` : ''}
    ${list('Strengths', o.strengths)}${list('Where the time goes', o.weaknesses)}${list('Cases to drill', o.cases_to_drill)}${list('Priorities, in order', o.priorities, 'ai-drills')}${partial}</div>`;
  return `<div class="ai-out"><p class="ai-head">${esc(o.headline || '')}</p>
    ${L && L.why ? `<div class="ai-loss"><span class="eyebrow">Biggest loss${L.stage ? ' · ' + esc(L.stage) : ''}${L.seconds != null ? ` · <span class="nocase">about ${esc(String(L.seconds))} s</span>` : ''}</span><p>${esc(L.why)}</p></div>` : ''}
    ${(o.observations || []).length ? `<h4>What happened</h4><ul>${o.observations.map(x => `<li>${esc(String(x))}</li>`).join('')}</ul>` : ''}
    ${(o.drills || []).length ? `<h4>Practise next</h4><ul class="ai-drills">${o.drills.map(x => `<li>${esc(String(x))}</li>`).join('')}</ul>` : ''}${partial}</div>`;
}
function aiSettingsHTML() {
  const p = AIS.provider;
  return `<form class="ai-set" data-aiform>
    <div class="ai-prov" role="radiogroup" aria-label="AI provider">${['claude', 'gemini'].map(k => `<label class="chip ${p === k ? 'on' : ''}"><input type="radio" name="aiprov" value="${k}" ${p === k ? 'checked' : ''}>${PROV[k]}</label>`).join('')}</div>
    <label class="ai-f"><span>${PROV[p]} API key${p === 'claude' && AI.builtIn ? ' (optional here: built-in Claude works without one)' : ''}</span><input type="password" id="ai-key" autocomplete="off" spellcheck="false" placeholder="${p === 'claude' ? 'sk-ant-…' : 'AIza…'}" value="${esc(AIS.keys[p] || '')}"></label>
    <label class="tog ai-autotog"><input type="checkbox" id="ai-auto" ${AIS.auto ? 'checked' : ''}> Analyse every solve automatically (shows on the result screen; one request per solve)</label>
    <label class="ai-f"><span>Model</span><input id="ai-model" autocomplete="off" spellcheck="false" value="${esc(AIS.model[p] || '')}"></label>
    <div class="row"><button class="primary small" type="submit">Save</button>${AIS.keys[p] ? `<button class="ghost small" type="button" data-ai="forget">Remove key</button>` : ''}<button class="ghost small" type="button" data-ai="settings">Close</button></div>
    <p class="hint">Your key is kept only in this browser and sent only to ${p === 'claude' ? 'Anthropic' : 'Google'}. Get one at ${p === 'claude' ? 'console.anthropic.com' : 'aistudio.google.com'}. Each analysis is one small request on your account.</p>
  </form>`;
}
function aiBoxHTML(T) {
  const s = T.obj;
  if (AI.builtIn === undefined) aiBuiltIn();
  const ready = aiReady(), who = AIS.provider === 'claude' && AI.builtIn && !AIS.keys.claude ? 'Claude' : PROV[AIS.provider];
  const head = `<div class="ai-bar">${s.ai ? '' : `<button class="ai-btn ${AI.busy ? 'busy' : ''}" data-ai="run" ${AI.busy || !ready ? 'disabled' : ''}><span class="ai-spark" aria-hidden="true">✦</span>${AI.busy ? 'Analysing…' : 'AI analyse'}</button>`}
      ${s.ai && !AI.busy ? `<button class="ai-btn small" data-ai="run" ${ready ? '' : 'disabled'}><span class="ai-spark" aria-hidden="true">✦</span>Regenerate</button>` : s.ai ? '<button class="ai-btn small busy" disabled><span class="ai-spark" aria-hidden="true">✦</span>Analysing…</button>' : ''}
      <button class="ghost small" data-ai="copy" title="Copy the ${T.kind} data and instructions, to paste into any AI chat">Copy for AI chat</button>
      <button class="ghost small" data-ai="settings" aria-expanded="${AI.open}">AI settings</button>
      <span class="hint ai-who">${ready ? 'Using ' + who : `Add a ${PROV[AIS.provider]} key in AI settings, or use Copy for AI chat`}</span></div>`;
  return head + (AI.open ? aiSettingsHTML() : '') + (AI.err ? `<p class="ai-err" role="alert">${esc(AI.err)}</p>` : '')
    + (T.kind === 'session' && s.ai && !s.ai.mode && sessionGroups().guided.solves.length
      ? '<p class="hint">This older analysis may include both Solo and Guided solves. Regenerate for Solo results only.</p>' : '')
    + (s.ai ? aiResultHTML(s.ai) + `<p class="hint ai-by">By ${esc(s.ai.by)} · ${new Date(s.ai.at).toLocaleString()}${s.ai.n != null ? ` · based on ${esc(s.ai.n)} solves${T.count > s.ai.n ? ` (${T.count - s.ai.n} new since, Regenerate to include them)` : ''}` : ''}. AI can be wrong; check it against ${T.kind === 'session' ? 'your solves' : 'the reconstruction'}.</p>` : '');
}
// what the AI box is about right now: the open session analysis, else the open solve
function aiTarget() {
  if (SA) {
    const group = selectedGroup(), session = curSess();
    const obj = group.guided ? (session.guidedAnalysis ??= {}) : session;
    return { kind: 'session', obj, mode: group.guided ? 'guided' : 'solo', count: group.solves.length, prompt: aiSessionPrompt };
  }
  if (SV != null && SOLVES[SV]) return { kind: 'solve', obj: SOLVES[SV], prompt: aiPrompt };
  return null;
}
function aiRefresh() { const el = document.getElementById('ai-box'), T = aiTarget(); if (el && T) el.innerHTML = aiBoxHTML(T); }

document.addEventListener('click', e => {
  const t = e.target.closest('[data-ai]'), T = aiTarget(); if (!t || !T) return;
  const s = T.obj, a = t.dataset.ai;
  if (a === 'run') { aiRun(T); return; }
  if (a === 'settings') { AI.open = !AI.open; aiRefresh(); if (AI.open) { const k = document.getElementById('ai-key'); if (k) k.focus(); } return; }
  if (a === 'forget') { AIS.keys[AIS.provider] = ''; aiSave(); aiRefresh(); toast('Key removed'); return; }
  if (a === 'copy') { const p = T.prompt(s); if (!p) return; try { navigator.clipboard.writeText(p).then(() => toast('Copied. Paste it into Claude or Gemini'), () => toast("Couldn't copy")); } catch (err) {} }
});
document.addEventListener('change', e => {
  if (e.target.name === 'aiprov') { AIS.provider = e.target.value; aiSave(); aiRefresh(); }
  if (e.target.id === 'ai-auto' || e.target.id === 'tm-aiauto') {
    AIS.auto = e.target.checked; aiSave();
    if (AIS.auto) aiBuiltIn().then(() => { if (!aiReady()) toast(`Add a ${PROV[AIS.provider]} key first: open any solve's Analysis, then AI settings`); });
    document.querySelectorAll('#ai-auto, #tm-aiauto').forEach(c => { c.checked = AIS.auto; });
  }
});
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-aiform]'); if (!f) return; e.preventDefault();
  const p = AIS.provider; AIS.keys[p] = (document.getElementById('ai-key').value || '').trim(); AIS.model[p] = (document.getElementById('ai-model').value || '').trim() || AI_DEFAULT.model[p];
  aiSave(); AI.open = false; AI.err = ''; aiRefresh(); toast('Saved');
});

// ---------- Session analysis: numbers across the session's solves, plus an AI coach
let SA = false;
function sessionData() {
  const group = selectedGroup(), S = group.solves, recent = S.slice(-50), sec = ms => ms == null || !isFinite(ms) ? null : Math.round(ms) / 1000, mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const R = recent.map(s => { try { const r = reconstruct(s); return r && r.ok ? r : null; } catch (e) { return null; } });
  const ok = R.map((r, i) => r && { r, s: recent[i] }).filter(Boolean);
  const stage = name => ok.map(({ r }) => r.steps.filter(x => name === 'F2L' ? x.name.startsWith('Slot') : x.name === name)).filter(x => x.length);
  const agg = name => { const L = stage(name); if (!L.length) return null; const sum = (st, k) => st.reduce((a, x) => a + (x[k] || 0), 0);
    return { avg_s: sec(mean(L.map(st => sum(st, 'time')))), recognition_s: sec(mean(L.map(st => sum(st, 'recog')))), execution_s: sec(mean(L.map(st => sum(st, 'exec')))), turns: +mean(L.map(st => sum(st, 'turns'))).toFixed(1),
      rotations: L.some(st => st[0].rots) ? +mean(L.filter(st => st[0].rots).map(st => st.reduce((a, x) => a + x.rots.length, 0))).toFixed(1) : undefined }; };
  // last-layer and F2L cases: how often and how long
  const cases = {};
  for (const { r } of ok) for (const x of r.steps) {
    const id = x.f2lCase ? (x.f2lCase === 'advanced' ? null : 'F2L ' + x.f2lCase.n) : x.name === 'OLL' ? r.a.ollCase : x.name === 'PLL' ? r.a.pllCase : null;
    if (!id || id === 'skip') continue; const c = (cases[id] ??= { n: 0, t: 0, rec: 0 }); c.n++; c.t += x.time; c.rec += x.recog || 0;
  }
  const caseList = Object.entries(cases).map(([id, c]) => ({ case: id, seen: c.n, avg_s: sec(c.t / c.n), avg_recognition_s: sec(c.rec / c.n) })).sort((a, b) => b.avg_s - a.avg_s);
  const times = S.map(solveTime), fin = times.filter(isFinite), half = Math.floor(fin.length / 2);
  const pairTurns = ok.flatMap(({ r }) => r.steps.filter(x => x.name.startsWith('Slot')).map(x => x.turns));
  const crossTurns = ok.map(({ r }) => r.steps[0].turns);
  return {
    session: curSess().name, mode: group.guided ? 'guided' : 'solo', solves: S.length, dnfs: times.length - fin.length, analysed_solves: ok.length,
    mean_s: sec(mean(fin)), best_s: sec(group.best), worst_s: sec(fin.length ? fin.reduce((a, b) => Math.max(a, b), 0) : null),
    ao5_now_s: sec(avgOf(S, 5)), ao12_now_s: sec(avgOf(S, 12)), best_ao5_s: sec(group.ao5), best_ao12_s: sec(group.ao12),
    trend: fin.length >= 6 ? { first_half_mean_s: sec(mean(fin.slice(0, half))), second_half_mean_s: sec(mean(fin.slice(half))) } : null,
    times_s: recent.map(s => s.pen === 'DNF' ? 'DNF' : sec(solveTime(s))),
    stages: { cross: agg('Cross'), f2l: agg('F2L'), oll: agg('OLL'), pll: agg('PLL') },
    cross_turns_avg: crossTurns.length ? +mean(crossTurns).toFixed(1) : null, f2l_turns_per_pair_avg: pairTurns.length ? +mean(pairTurns).toFixed(1) : null,
    two_look_rate: ok.length ? { oll: +(ok.filter(({ r }) => r.a.twoLookOLL).length / ok.length).toFixed(2), pll: +(ok.filter(({ r }) => r.a.twoLookPLL).length / ok.length).toFixed(2) } : null,
    cross_colours: ok.reduce((m, { r }) => (m[CNAME[r.crossColour]] = (m[CNAME[r.crossColour]] || 0) + 1, m), {}),
    slowest_cases: caseList.slice(0, 10), rotations_recorded: ok.some(({ s }) => s.rot),
  };
}
function aiSessionPrompt() {
  const d = sessionData(); if (!d.solves) return null;
  return `You are an experienced speedcubing coach reviewing a whole practice session of CFOP solves recorded on a smart cube (up to the last 50 solves are broken down). The solver is colourblind (protanopia), so describe pieces by position, not colour alone.

Data (times in seconds; "recognition" is the pause before a step's first turn; F2L numbers are totals across the four pairs; "slowest_cases" includes recognition):
${JSON.stringify(d, null, 1)}

Diagnose this solver's level and their biggest bottlenecks across the session, not single solves. Consider: which stage is furthest from a balanced split for their level; look-ahead (F2L recognition share) vs turning speed; F2L efficiency (about 7-9 turns per pair is typical) and rotations; cross efficiency (8 or fewer turns); 2-look usage and which full OLL/PLL algs would pay off first; specific slow cases; consistency (spread of times, DNFs) and the trend through the session. Be specific and honest, refer to numbers, and don't pad.

Reply with ONLY a JSON object, no markdown fence:
{"headline": "one sentence verdict on the session", "trend": "one sentence on how the session went over time", "strengths": ["1 to 3 short points"], "weaknesses": [{"area": "short label", "detail": "one or two sentences with numbers"}], "cases_to_drill": [{"case": "case name", "why": "short reason"}], "priorities": ["3 concrete practice priorities, most important first"]}`;
}
function sessionStatsHTML() {
  const d = sessionData(), st = d.stages, cell = (k, v) => `<div><span>${k}</span><b>${v == null ? '–' : v}</b></div>`, f = v => v == null ? '–' : v.toFixed(2);
  const rows = ['cross', 'f2l', 'oll', 'pll'].filter(k => st[k]);
  return `<div class="sv-stats">${cell('Solves', d.solves)}${cell('Mean', f(d.mean_s))}${cell('Best', f(d.best_s))}${cell('Best ao5', f(d.best_ao5_s))}${cell('Best ao12', f(d.best_ao12_s))}</div>
    ${rows.length ? `<div class="sv-tablewrap"><table class="sv-table"><thead><tr><th></th>${rows.map(k => `<th scope="col">${k === 'f2l' ? 'F2L' : k.toUpperCase()}</th>`).join('')}</tr></thead><tbody>
      <tr><th scope="row">Average</th>${rows.map(k => `<td>${f(st[k].avg_s)}</td>`).join('')}</tr>
      <tr><th scope="row">Recognition</th>${rows.map(k => `<td>${k === 'cross' ? '–' : f(st[k].recognition_s)}</td>`).join('')}</tr>
      <tr><th scope="row">Execution</th>${rows.map(k => `<td>${f(st[k].execution_s)}</td>`).join('')}</tr>
      <tr><th scope="row">Turns</th>${rows.map(k => `<td>${st[k].turns}</td>`).join('')}</tr>
      ${d.rotations_recorded ? `<tr><th scope="row">Rotations</th>${rows.map(k => `<td>${st[k].rotations ?? '–'}</td>`).join('')}</tr>` : ''}
    </tbody></table></div><p class="hint">${d.analysed_solves === 1 ? 'One full recording' : `Last ${d.analysed_solves} full recordings`}${d.f2l_turns_per_pair_avg ? ` · ${d.f2l_turns_per_pair_avg} turns per F2L pair` : ''}${d.cross_turns_avg ? ` · ${d.cross_turns_avg} cross turns` : ''}.</p>` : `<p class="hint">Stage breakdowns need solves timed on the smart cube.</p>`}`;
}
function openSessionAI() {
  SA = true; AI.err = '';
  let el = document.getElementById('sa-modal');
  if (!el) { el = document.createElement('div'); el.id = 'sa-modal'; el.className = 'backdrop'; document.body.appendChild(el); }
  const group = selectedGroup(), count = group.solves.length;
  el.innerHTML = `<div class="modal sv" role="dialog" aria-modal="true" aria-labelledby="sa-h"><div class="sv-head"><div><h2 id="sa-h">Session analysis</h2><p class="muted">${esc(curSess().name)} · ${group.guided ? 'Guided' : 'Solo'} · ${count} solve${count === 1 ? '' : 's'}</p></div>
      <div class="row"><button class="modalx static" data-sa="close" aria-label="Close">×</button></div></div>
    ${sessionStatsHTML()}<h3 class="sv-h3">AI coach</h3><div id="ai-box" aria-live="polite">${aiBoxHTML(aiTarget())}</div></div>`;
  Dialogs.show(el, closeSessionAI);
  el.querySelector('[data-sa=close]').focus();
}
function closeSessionAI() { SA = false; Dialogs.hide($('#sa-modal')); }
document.addEventListener('click', e => {
  if (e.target.id === 'sa-modal') { closeSessionAI(); return; }
  const t = e.target.closest('[data-sa]'); if (!t) return;
  if (t.dataset.sa === 'open') { if (!SOLVES.length) { toast('No solves in this session yet'); return; } openSessionAI(); }
  if (t.dataset.sa === 'close') closeSessionAI();
});
window.addEventListener('hashchange', () => { if (SA) closeSessionAI(); });

// hoisted, so the timer can ask before this file has run (first paint)
function aiAutoOn() { try { return !!AIS.auto; } catch (e) { return false; } }
// ---------- Automatic analysis after each solve, shown on the result screen
const AUTO = { pending: null, err: '', errFor: null };
// An async reply can arrive during the next hold or even the next solve.
// Leave the timer, scramble, and any in-progress gestures intact.
function paintAutoAnalysis(s) {
  const panel = document.querySelector('.tm-result .tm-coach');
  if (panel && TM.showResult && TM.last === s) panel.innerHTML = aiAutoOn() || s.ai ? aiMiniHTML(s) : '';
}
async function aiAuto(s) {
  if (!AIS.auto || !s || s.ai) return;
  if (AIS.provider === 'claude' && !AIS.keys.claude) await aiBuiltIn();
  if (!aiReady()) { AUTO.err = `Auto analysis is on, but there's no ${PROV[AIS.provider]} key yet. Add one in AI settings (in any solve's Analysis).`; AUTO.errFor = s; paintAutoAnalysis(s); return; }
  const prompt = aiPrompt(s); if (!prompt) return;
  AUTO.pending = s; AUTO.err = ''; paintAutoAnalysis(s);
  try {
    const r = await aiCall(prompt), out = aiParse(r.text);
    if (!out && r.cut) throw new Error(`${PROV[AIS.provider]} ran out of room before finishing. Open Analysis and Regenerate.`);
    s.ai = out ? { out, by: r.by, at: Date.now() } : { raw: (r.text || '').slice(0, 4000), by: r.by, at: Date.now() };
    saveSolves(s);
  } catch (e) { AUTO.err = aiErrMsg(e); AUTO.errFor = s; }
  if (AUTO.pending === s) AUTO.pending = null;
  paintAutoAnalysis(s); aiRefresh();
}
function aiMiniHTML(s) {
  try { AUTO; } catch (e) { return ''; }
  const i = SOLVES.indexOf(s), spark = '<span class="ai-spark" aria-hidden="true">✦</span>';
  if (AUTO.pending === s) return `<div class="ai-mini busy" role="status">${spark}<p>AI is analysing this solve…</p></div>`;
  if (s.ai) {
    const o = s.ai.out || aiParse(s.ai.raw);
    if (!o) return `<div class="ai-mini">${spark}<p>AI analysis ready.</p><button class="linkbtn" data-open="${i}">Open</button></div>`;
    const L = o.biggest_loss, d = (o.drills || [])[0];
    return `<div class="ai-mini">${spark}<div class="ai-mini-b"><b>${esc(o.headline || '')}</b>${L && L.why ? `<p>${esc(L.why)}</p>` : ''}${d ? `<p class="ai-mini-d"><span>Practise:</span> ${esc(String(d))}</p>` : ''}</div>
      <button class="linkbtn" data-open="${i}">Full analysis</button></div>`;
  }
  if (AUTO.err && AUTO.errFor === s) return `<p class="hint ai-mini-err">${spark} ${esc(AUTO.err)}</p>`;
  return '';
}
