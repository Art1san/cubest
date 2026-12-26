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
  const cards = groupedCases(F2LC.filter(c => matchesCase(c, f)), F2L_GROUP_TIPS, c => isoSVG(c.st, f2lColor));
  return `${caseHeader('f2l', F2LC, groups)}${cards || empty()}
    <h2 class="gh f2l-guide">Fingertricks guide</h2>
    <p class="gtip">Turning without regrips and looking ahead without pausing matter more than learning new cases.</p>
    ${f2lGuideHTML()}`;
}
