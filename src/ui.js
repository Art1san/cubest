// Inline symbols stay available offline. Controls supply their own accessible labels.
const glyphs = {
  hands: '<path d="M7 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v8-5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7c-2.8 0-4.2-1.2-5.5-3L3 13a1.7 1.7 0 0 1 2.7-2l1.3 1.5"/>',
  loop: '<path d="M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4"/>',
  library: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/><path d="m17.5 2.5 4 4-4 4-4-4z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  next: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  compare: '<path d="M4 20V9m8 11V4m8 16v-7"/>',
  shuffle: '<path d="M3 6h3c5 0 7 12 12 12h3l-3-3m0 6 3-3M3 18h3q2.4 0 4-3m4-6q2-3 4-3h3l-3-3m0 6 3-3"/>',
  play: '<path d="M7 4v16l13-8z" fill="currentColor"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  step: '<path d="m7 6 6 6-6 6M17 6v12"/>',
  reset: '<path d="M4 10a8 8 0 1 1 .6 6M4 4v6h6"/>',
  flip: '<path d="M12 3v3m0 4v4m0 4v3M8 5 2 17h6zm8 0 6 12h-6z"/>',
  timerStart: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z" fill="currentColor"/>',
  bluetooth: '<path d="m6 6 12 12-6 4V2l6 4L6 18"/>',
  book: '<path d="M12 6c-2-2-7-3-10-2v15c3-1 8 0 10 2 2-2 7-3 10-2V4c-3-1-8 0-10 2zm0 0v15"/>',
  backup: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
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
  return `<svg class="ui-icon" data-icon="${name}" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`;
}
for (const tab of document.querySelectorAll('.tabs a')) tab.insertAdjacentHTML('afterbegin', uiIcon(tab.dataset.v));
document.getElementById('setbtn').innerHTML = uiIcon('gear');
document.getElementById('helpbtn').innerHTML = uiIcon('help');
document.querySelector('.pop-title button').innerHTML = uiIcon('x');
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
document.addEventListener('focusin', e => { if (!e.target.closest('.topic-help')) collapseTopics(false); });

// A sync prompt can interrupt another dialog. Keep the page and the dialog
// underneath inert until the topmost prompt closes, then restore focus.
const Dialogs = (() => {
  const stack = [];
  function sync() {
    const top = stack.at(-1);
    for (const el of document.querySelectorAll('body > main, body > header, .skip-link')) el.inert = !!top;
    stack.forEach((entry, i) => {
      entry.el.inert = entry !== top;
      entry.el.style.zIndex = 50 + i;
    });
  }
  function show(el, escape) {
    if (!stack.some(d => d.el === el)) {
      const source = document.activeElement;
      stack.push({ el, source, escape });
      sync();
    }
    el.hidden = false;
    el.scrollTop = 0;
  }
  function hide(el, restore = true) {
    if (!el) return;
    const i = stack.findIndex(d => d.el === el), top = i === stack.length - 1;
    const entry = i >= 0 ? stack.splice(i, 1)[0] : null;
    el.hidden = true;
    el.inert = false;
    el.replaceChildren();
    sync();
    if (!top || !entry || !restore) return;
    let target = entry.source;
    if (!target?.isConnected && target?.dataset.open != null) {
      target = document.querySelector(`[data-open="${CSS.escape(target.dataset.open)}"]`);
    }
    if (!target?.isConnected && stack.length) target = stack.at(-1).el.querySelector('button');
    target?.focus({preventScroll:true});
  }
  function key(e) {
    if (e.isComposing || e.defaultPrevented) return;
    const top = stack.at(-1);
    if (e.key === 'Escape') {
      if (document.querySelector('.topic-help[open]')) collapseTopics(true);
      else if (top) top.escape();
      else if (document.querySelector('.pop:not([hidden])')) closePops(true);
      else return;
      e.preventDefault(); e.stopPropagation();
    }
    if (!top || e.key !== 'Tab') return;
    const selector = 'button, a[href], input, select, textarea, summary, [tabindex]';
    const items = [...top.el.querySelectorAll(selector)].filter(b => !b.disabled && b.tabIndex >= 0 && b.getClientRects().length);
    const first = items[0], last = items.at(-1);
    if (!items.includes(document.activeElement) || document.activeElement === (e.shiftKey ? first : last)) {
      e.preventDefault();
      (e.shiftKey ? last : first)?.focus();
    }
  }
  document.addEventListener('keydown', key, true);
  return {show, hide};
})();
