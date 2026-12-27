// Inline symbols stay available offline. Controls supply their own accessible labels.
const glyphs = {
  back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  play: '<path d="M7 4v16l13-8z" fill="currentColor"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  step: '<path d="m7 6 6 6-6 6M17 6v12"/>',
  reset: '<path d="M4 10a8 8 0 1 1 .6 6M4 4v6h6"/>',
  loop: '<path d="M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4"/>',
  hands: '<path d="M7 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v8-5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7c-2.8 0-4.2-1.2-5.5-3L3 13a1.7 1.7 0 0 1 2.7-2l1.3 1.5"/>',
  pll: '<path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4 4-4-4 4-4"/>',
  oll: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  f2l: '<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  train: '<circle cx="11" cy="13" r="9"/><circle cx="11" cy="13" r="5"/><path d="m11 13 9-9m-4 4V4l4-3v4h3l-3 3z"/>',
  smart: '<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10"/>',
  timer: '<circle cx="12" cy="14" r="8"/><path d="M9 2h6m-3 0v4m6 2 2-2m-8 8 3-4"/>',
  insights: '<path d="M4 4v16h16M8 15l4-5 3 2 5-7"/><path d="M16 5h4v4"/>',
  help: '<circle cx="12" cy="12" r="9.25"/><path d="M9.4 9a2.6 2.6 0 1 1 4.1 2.1Q12 12 12 13.5M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/>',
  circle: '<circle cx="12" cy="12" r="8.5"/>',
  half: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 0 0 17Z" fill="currentColor"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  copy: '<rect x="8.7" y="8.7" width="12" height="12" rx="2.5"/><path d="M15 5.8v-.5a2 2 0 0 0-2-2H5.3a2 2 0 0 0-2 2V13a2 2 0 0 0 2 2H6"/>',
  tick: '<path d="m5 12 4.5 4.5L19 7"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  list: '<path d="M8.5 5.5H21M8.5 12H21m-12.5 6.5H21M3 5.5h.5M3 12h.5M3 18.5h.5"/>',
  filter: '<path d="M3 6h18M6 12h12M9 18h6"/>',
  down: '<path d="m6.5 9 5.5 5.5L17.5 9"/>',
  gear: '<path d="m9 4 .6-2h4.8l.6 2 2.1 1.3 2.1-.4 2.4 4.2-1.5 1.6v2.6l1.5 1.6-2.4 4.2-2.1-.4-2.1 1.3-.6 2H9.6L9 20l-2.1-1.3-2.1.4-2.4-4.2 1.5-1.6v-2.6L2.4 9.1l2.4-4.2 2.1.4z"/><circle cx="12" cy="12" r="3.5"/>'
};
function uiIcon(name) {
  return `<svg class="ui-icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`;
}
for (const tab of document.querySelectorAll('.tabs a')) tab.insertAdjacentHTML('afterbegin', uiIcon(tab.dataset.v));
document.getElementById('setbtn').innerHTML = uiIcon('gear');
function helpMenu(topics) {
  return `<details class="topic-help"><summary aria-label="Tips and help" title="Tips and help">${uiIcon('info')}</summary>
    <div>${topics.map(([id, label]) => helpLink(id, label)).join('')}</div></details>`;
}
function collapseTopics(restoreFocus) {
  const el = document.querySelector('.topic-help[open]');
  if (el) {
    el.open = false;
    if (restoreFocus) el.querySelector('summary').focus();
  }
}
document.addEventListener('click', e => { if (!e.target.closest('.topic-help summary')) collapseTopics(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') collapseTopics(true); });
document.addEventListener('focusin', e => { if (!e.target.closest('.topic-help')) collapseTopics(false); });
