// ---------- Live smart cube panel on the OLL / PLL tabs ----------
CV_HOME.al = () => HOME;
const visibleIn = (kind, c) => { const f = filt[kind]; return (f.g === 'All' || c.group === f.g) && (f.s < 0 || getS(c.id) === f.s); };
function liveF2L() { try { const d = F2L.detect(SM.st); return d && d.case; } catch (e) { return null; } }
function algLiveInner(kind) {
  if (kind === 'f2l' && SM.conn === 'connected') {
    const c = liveF2L(), d = SM.last || Detect.detect(SM.st);
    let big, sub;
    if (c) { big = 'F2L ' + c.n; sub = `<code>${fmtAlg(myAlg(c))}</code>` + (visibleIn('f2l', c) ? ` <button class="linkbtn" data-jump="${esc(c.id)}">Show card</button>` : `<span class="hint"> Its card is hidden by your filters. <button class="linkbtn" data-showall="f2l">Show all cases</button></span>`); }
    else if (d.stage === 'oll' || d.stage === 'pll') { big = 'F2L done'; sub = `You're on ${d.stage.toUpperCase()}. <a href="#${d.stage}">Open the ${d.stage.toUpperCase()} tab</a>`; }
    else if (d.stage === 'solved') { big = 'Solved'; sub = 'Scramble and solve the cross plus three pairs. The last pair\'s case shows here.'; }
    else { big = 'Solving F2L'; sub = 'The case shows here when only one slot is left.'; }
    return `<div class="al-cube">${cubeSlot('al')}</div><div class="al-info"><span class="eyebrow">Your cube</span><b class="al-big">${esc(big)}</b><div class="sub">${sub}</div></div>`;
  }
  if (SM.conn !== 'connected') return `<div class="al-off"><span class="dot"></span><p>Connect your smart cube to see it here, with the matching case lit up. <a href="#smart">Connect</a></p></div>`;
  const d = SM.last || Detect.detect(SM.st);
  let big = '', sub = '';
  if (d.stage === kind && d.case) {
    const c = d.case, name = kind === 'pll' ? c.id + ' perm' : 'OLL ' + c.n + (c.nick ? ' · ' + c.nick : '');
    big = name;
    sub = `<code>${fmtAlg(c.alg)}</code>` + (visibleIn(kind, c) ? ` <button class="linkbtn" data-jump="${esc(c.id)}">Show card</button>`
      : `<span class="hint"> Its card is hidden by your filters. <button class="linkbtn" data-showall="${kind}">Show all cases</button></span>`);
  } else if (d.stage === 'oll' || d.stage === 'pll') {
    const other = d.stage, c = d.case;
    big = c ? (other === 'pll' ? c.id + ' perm' : 'OLL ' + c.n) : 'Unknown case';
    sub = `You're on ${other.toUpperCase()}. <a href="#${other}">Open the ${other.toUpperCase()} tab</a>`;
  } else if (d.stage === 'solved') { big = 'Solved'; sub = `Scramble and solve the first two layers. The ${kind.toUpperCase()} case shows here.`; }
  else if (d.stage === 'auf') { big = 'One turn away'; sub = 'Just an adjustment of the top layer left.'; }
  else { big = 'Solving F2L'; sub = `The ${kind.toUpperCase()} case shows here once the first two layers are done.`; }
  return `<div class="al-cube">${cubeSlot('al')}</div><div class="al-info"><span class="eyebrow">Your cube</span><b class="al-big">${esc(big)}</b><div class="sub">${sub}</div></div>`;
}
function algLiveHTML(kind) { let inner = ''; try { inner = algLiveInner(kind); } catch (e) { /* smart cube code not loaded yet on first paint */ } return `<div id="alg-live" class="alglive">${inner}</div>`; }
let lastHit = null;
function highlight(kind, allowScroll) {
  const d = SM.conn === 'connected' ? SM.last : null;
  const id = kind === 'f2l' ? (SM.conn === 'connected' && liveF2L() ? liveF2L().id : null) : d && d.stage === kind && d.case ? d.case.id : null;
  document.querySelectorAll('.card.hit').forEach(c => { if (c.dataset.case !== id) c.classList.remove('hit'); });
  if (!id) { lastHit = null; return; }
  const card = document.querySelector(`.card[data-case="${CSS.escape(id)}"]`);
  if (card) {
    card.classList.add('hit');
    if (allowScroll && lastHit !== id) {
      const r = card.getBoundingClientRect(), panel = document.getElementById('alg-live'), top = panel ? panel.getBoundingClientRect().bottom : 0;
      if (r.top < top + 8 || r.bottom > innerHeight) card.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    }
  }
  lastHit = id;
}
function algUpdate() {
  const v = $('#main').dataset.v; if (v !== 'pll' && v !== 'oll' && v !== 'f2l') return;
  const el = document.getElementById('alg-live'); if (el) el.innerHTML = algLiveInner(v);
  highlight(v, true);
}
// keep the highlight after the list re-renders (filters, status taps, tab switches)
const _rr = rerender; rerender = function () { _rr(); const v = $('#main').dataset.v; if (v === 'pll' || v === 'oll' || v === 'f2l') highlight(v, false); };
const _route = route; route = function () { _route(); const v = $('#main').dataset.v; lastHit = null; if (v === 'pll' || v === 'oll' || v === 'f2l') highlight(v, true); };
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.jump) { const card = document.querySelector(`.card[data-case="${CSS.escape(t.dataset.jump)}"]`); if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  if (t.dataset.showall) { filt[t.dataset.showall] = { g: 'All', s: -1 }; rerender(); algUpdate(); }
});
// sticky offset = header height
function setHdr() { const h = document.querySelector('header'); if (h) document.documentElement.style.setProperty('--hdr', h.offsetHeight + 'px'); }
window.addEventListener('resize', setHdr); setHdr();
if (location.hash === '#pll' || location.hash === '#oll' || !location.hash) route();
