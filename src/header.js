// ---------- Top-bar cube button and settings menu ----------
const BT_ICON = uiIcon('bluetooth');
const shortCube = n => /^WCU_MY/.test(n) ? 'WeiLong AI' : /TornadoV4/i.test(n) ? 'Tornado V4' : /^QY-QYSC/.test(n) ? 'QiYi' : /^GANi4/i.test(n) ? 'GAN i4' : /^GAN/.test(n) ? 'GAN' : n;
function updatePill() {
  const b = document.getElementById('cubepill'); if (!b) return;
  if (SM.conn === 'connected') b.innerHTML = `<span class="dot connected"></span><span class="pname">${esc(shortCube(SM.name))}</span>${SM.battery != null ? `<span class="pbat">${SM.battery}%</span>` : ''}`;
  else if (SM.conn === 'connecting') b.innerHTML = `<span class="dot connecting"></span><span>Connecting…</span>`;
  else b.innerHTML = `${BT_ICON}<span>Connect<span class="long"> cube</span></span>`;
  b.classList.toggle('paired', SM.conn === 'connected');
  b.setAttribute('aria-label', SM.conn === 'connected' ? 'Connected to ' + SM.name : SM.conn === 'connecting' ? 'Connecting' : 'Connect cube');
  const pop = document.getElementById('cubepop'); if (pop && !pop.hidden) pop.innerHTML = cubePopHTML();
  if (SM.conn !== 'connected' && pop && !pop.hidden) closePops();
}
function cubePopHTML() {
  return `<div class="cubehead"><span class="dot connected"></span><div><b>${esc(SM.name)}</b><br><span>${SM.battery != null ? 'Battery ' + SM.battery + '%' : 'Connected'}</span></div></div>
    <div class="popbtns"><button class="ghost small" data-sm="solved">Mark as solved</button>${G.live ? '<button class="ghost small" data-sm="view">Reset view</button>' : ''}<button class="ghost small" data-sm="disconnect">Disconnect</button></div>
    ${SM.mac ? `<p class="addr">Address <code>${esc(SM.mac)}</code><button class="linkbtn" data-sm="forgetmac" title="Forget this address and enter a new one next time">Change</button></p>` : ''}
    <p class="pop-h">Turn animation</p>${animControl()}
    <a href="#smart">Open Smart cube</a>`;
}
function syncThemeSegs() {
  document.querySelectorAll('[data-theme-set]').forEach(b => {
    const active = b.dataset.themeSet === THEME;
    b.classList.toggle('on', active);
    b.setAttribute('aria-pressed', active);
  });
}
function closePops(restore = false) {
  const opener = document.querySelector('.hdr-tools [aria-expanded=true]');
  document.querySelectorAll('.pop').forEach(p => p.hidden = true);
  opener?.setAttribute('aria-expanded','false');
  if (restore) opener?.focus({preventScroll:true});
}
function togglePop(id, btn) {
  const pop = document.getElementById(id), open = pop.hidden; closePops();
  if (open) { if (id === 'cubepop') pop.innerHTML = cubePopHTML(); if (id === 'setpop') syncThemeSegs(); pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); }
}
document.addEventListener('click', e => {
  const pill = e.target.closest('[data-cubepill]');
  if (pill) {
    if (SM.needMac || (SM.conn !== 'connected' && !SmartCube.supported())) { location.hash = '#smart'; return; }
    if (SM.conn === 'connected') togglePop('cubepop', pill); else if (SM.conn !== 'connecting') doConnect();
    return;
  }
  const sb = e.target.closest('[data-setbtn]');
  if (sb) { if (sb.id === 'setbtn') togglePop('setpop', sb); else closePops(true); return; }
  const ts = e.target.closest('[data-theme-set]');
  if (ts) { THEME = ts.dataset.themeSet; historyStore.preference('cfop-lab-theme', THEME); applyTheme(); syncThemeSegs(); return; }
  // actions in the cube menu close it; clicks outside any menu close menus
  if (e.target.closest('#cubepop [data-sm], #cubepop a')) { setTimeout(closePops, 0); return; }
  if (!e.target.closest('.pop')) closePops();
});
document.addEventListener('focusin', e => { if (!e.target.closest('.popwrap')) closePops(); });
updatePill();

// ---- keep the screen awake while a cube is connected (phones dim mid-solve otherwise)
const WAKE = { on: (() => { try { return localStorage.getItem('cfop-lab-wake') !== '0'; } catch (e) { return true; } })(), lock: null, busy: false };
async function wakeSync() {
  const want = WAKE.on && SM.conn === 'connected' && document.visibilityState === 'visible';
  if (WAKE.busy) return; WAKE.busy = true;
  try {
    if (want && !WAKE.lock && navigator.wakeLock) { WAKE.lock = await navigator.wakeLock.request('screen'); WAKE.lock.addEventListener('release', () => { WAKE.lock = null; }); }
    else if (!want && WAKE.lock) { const l = WAKE.lock; WAKE.lock = null; await l.release(); }
  } catch (e) {}
  WAKE.busy = false;
}
function wakeBtnSync() {
  const b = document.getElementById('waketoggle');
  if (!b) return;
  b.setAttribute('aria-pressed', WAKE.on && !!navigator.wakeLock);
  b.textContent = WAKE.on ? 'On' : 'Off';
  if (!navigator.wakeLock) { b.disabled = true; b.textContent = 'Unavailable'; b.title = "This browser can't keep the screen awake"; }
}
document.addEventListener('visibilitychange', wakeSync);
setInterval(wakeSync, 2000);
document.addEventListener('click', e => { if (!e.target.closest('[data-wake]')) return; WAKE.on = !WAKE.on; historyStore.preference('cfop-lab-wake', WAKE.on ? '1' : '0'); wakeBtnSync(); wakeSync(); });
wakeBtnSync();

// ---- install as an app (Chrome / Edge on Android, Windows, Mac). The browser decides when it's allowed.
let INSTALL = null;
const installSync = () => { const w = document.getElementById('installwrap'); if (w) w.hidden = !INSTALL; };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL = e; installSync(); });
addEventListener('appinstalled', () => { INSTALL = null; installSync(); try { toast('Cubest installed. Open it from your home screen or app list'); } catch (e) {} });
document.addEventListener('click', async e => {
  if (!e.target.closest('[data-install]') || !INSTALL) return;
  const ev = INSTALL; INSTALL = null; installSync(); try { closePops(); } catch (err) {}
  ev.prompt(); try { await ev.userChoice; } catch (err) {}
});

// record app errors in the Bluetooth log, so a freeze on a device we can't test on can be traced
addEventListener('error', e => { try { SmartCube.log(`APP ERROR: ${e.message} @ ${(e.filename || '').split('/').pop()}:${e.lineno}:${e.colno}`); } catch (err) {} });
addEventListener('unhandledrejection', e => { try { const r = e.reason; SmartCube.log(`APP ERROR (promise): ${r && (r.stack || r.message) || r}`.slice(0, 400)); } catch (err) {} });

// 3D view: straighten when held still (see gyro3d.js)
function straightBtnSync() { const b = document.getElementById('straighttoggle'); if (!b) return; const on = straightOn(); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = on ? 'On' : 'Off'; }
straightBtnSync();
document.addEventListener('click', e => { if (!e.target.closest('[data-straight]')) return; historyStore.preference('cfop-lab-straight', straightOn() ? '0' : '1'); straightBtnSync(); });
