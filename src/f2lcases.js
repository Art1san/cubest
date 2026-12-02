// ---------- F2L tab: 41 cases (front-right slot) with case pages, plus the fingertricks guide ----------
const F2LC = F2L_DATA.map(d => {
  const st = Cube.caseOf(d.algs[0]), c = { id: 'F2L ' + d.n, n: d.n, group: d.group, alg: d.algs[0], st, key: F2L.key(st) };
  F2L.add(c); ALG_OPTIONS[c.id] = d.algs;
  SETUP[c.id] = d.algs.map(a => Cube.invert(faceOnly(a))).sort((x, y) => x.split(' ').length - y.split(' ').length)[0];
  return c;
});
// fingertrick notes from the original showcase, attached to the matching cases
F2L_CASES.forEach(fc => { const c = F2L.BYKEY[F2L.key(Cube.caseOf(fc.alg))]; if (c) c.ft = fc.ft; });
filt.f2l = { g: 'All', s: -1 };
const F2L_GROUP_TIPS = {
  'Free Pairs': 'Corner and edge both in the top layer, already lined up to pair with a simple trigger.',
  'Disconnected Pairs': 'Corner and edge both in the top layer but split apart; set them up into a pair first.',
  'Connected Pairs': 'Corner and edge in the top layer and touching, but joined the wrong way to insert directly.',
  'Corner In Slot': 'The corner is already in the slot and the edge is in the top layer.',
  'Edge In Slot': 'The edge is already in the slot and the corner is in the top layer.',
  'Pieces In Slot': 'Both pieces are in the slot but solved wrongly, or the edge is flipped.',
};
function renderF2LCases() {
  const groups = [...new Set(F2LC.map(c => c.group))], f = filt.f2l;
  const list = F2LC.filter(c => (f.g === 'All' || c.group === f.g) && (f.s < 0 || getS(c.id) === f.s));
  const byG = {}; list.forEach(c => (byG[c.group] ??= []).push(c));
  return `<section class="intro"><div><h1>F2L <span class="count">41 cases</span></h1>
    <p class="helprow">${helpLink('f2l', 'How the F2L cases work')}${helpLink('casepage', 'Practising a case')}</p></div>${progress(F2LC)}</section>
    ${algLiveHTML('f2l')}
    ${chips('f2l', groups)}
    ${Object.entries(byG).map(([g, cs]) => `<h2 class="gh">${esc(g)} <span>${cs.length}</span></h2><p class="gtip">${esc(F2L_GROUP_TIPS[g] || '')}</p>
      <div class="grid">${cs.map(c => `<article class="card" data-case="${esc(c.id)}">
        <div class="cardhead"><h3><button class="title-btn" data-case-open="${esc(c.id)}">F2L ${c.n}</button></h3>${statusBtn(c.id)}</div>
        <div class="cardbody"><button class="dia-btn" data-case-open="${esc(c.id)}" aria-label="Open F2L ${c.n}">${isoSVG(c.st, f2lColor)}</button>
          <div class="txt"><div class="alg"><code>${fmtAlg(myAlg(c))}</code>${copyBtn(myAlg(c))}</div>${altLine(c)}${c.ft ? `<p class="tip"><b>Fingertricks:</b> ${esc(c.ft)}</p>` : ''}</div></div>
      </article>`).join('')}</div>`).join('') || empty()}
    <h2 class="gh f2l-guide">Fingertricks guide</h2>
    <p class="gtip">Turning without regrips and looking ahead without pausing matter more than learning new cases.</p>
    ${f2lGuideHTML()}`;
}
if (location.hash === '#f2l') route();
