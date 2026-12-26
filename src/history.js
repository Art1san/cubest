// Session metadata and solve recordings commit together. Appending a solve or editing
// a penalty writes just that recording. A reorder/removal rebuilds the index atomically.
const emptyHistory = () => ({ cur: 's1', list: [{ id: 's1', name: 'Default session', solves: [] }] });
let SESS = emptyHistory();
const curSess = () => SESS.list.find(s => s.id === SESS.cur) || SESS.list[0];
let SOLVES = curSess().solves;
const historyStore = (() => {
  const legacyKey = 'cfop-lab-sessions', oldKey = 'cfop-lab-solves', marker = 'cfop-lab-indexed';
  let db, revision = 0, serial = 0, written = 0, ready = false, fallback = false, blocked = false;
  let pending = Promise.resolve(), needsRewrite = false, migrating = false;
  const failedPrefs = new Map();
  let warning = '', retry = false;
  function showWarning(message = warning, canRetry = retry) {
    warning = message;
    retry = canRetry;
    const el = document.getElementById('storage-warning');
    el.hidden = !warning && !failedPrefs.size;
    el.querySelector('span').textContent = [warning, failedPrefs.size ? 'Some preferences or practice results are unsaved.' : ''].filter(Boolean).join(' ');
    el.querySelector('[data-retry-save]').hidden = !canRetry && !failedPrefs.size;
  }
  // Keep the latest unsaved values available for a retry or backup.
  function preference(key, value) {
    try {
      localStorage.setItem(key, value);
      if (failedPrefs.delete(key)) showWarning();
    } catch (e) { failedPrefs.set(key, value); showWarning(); }
  }
  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('cubest-history', 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('meta');
        req.result.createObjectStore('solves');
      };
      let abandoned = false;
      req.onblocked = () => { abandoned = true; reject(new Error('Blocked')); };
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        if (abandoned) return req.result.close();
        req.result.onversionchange = () => req.result.close();
        resolve(req.result);
      };
    });
  }
  function readDB() {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['meta', 'solves']);
      const meta = tx.objectStore('meta').get('sessions'), rows = tx.objectStore('solves').getAll();
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => {
        try {
          const state = meta.result;
          if (!state && !rows.result.length) return resolve(null);
          const byId = new Map(state.list.map(s => [s.id, s]));
          // getAll returns rows in [session id, position] order.
          for (const row of rows.result) byId.get(row.id).solves.push(row.solve);
          if (!byId.has(state.cur) || state.list.some(s => s.solves.length !== s.count)) throw new Error('Incomplete history');
          revision = state.revision;
          for (const s of state.list) delete s.count;
          resolve({ cur: state.cur, list: state.list });
        } catch (e) { reject(e); }
      };
    });
  }
  function writeDB(change, ticket) {
    let snapshot;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['meta', 'solves'], 'readwrite');
      const meta = tx.objectStore('meta'), rows = tx.objectStore('solves');
      const check = meta.get('sessions');
      check.onsuccess = () => {
        // A stale tab must never replace newer history from another tab.
        if ((check.result?.revision || 0) !== revision) {
          blocked = true;
          tx.abort();
          return;
        }
        try {
          // If several edits were queued before the transaction opened, the
          // live arrays already include them. Commit a consistent snapshot.
          snapshot = serial;
          const all = change === undefined || needsRewrite || ticket !== snapshot;
          if (all) rows.clear();
          const list = SESS.list.map(({ solves, ...session }) => {
            const id = session.id;
            const put = (solve, i) => rows.put({ id, solve }, [id, i]);
            if (all) solves.forEach(put);
            else if (change) {
              const i = solves.lastIndexOf(change);
              if (i >= 0) put(change, i);
            }
            return { ...session, count: solves.length, solves: [] };
          });
          meta.put({ cur: SESS.cur, list, revision: revision + 1 }, 'sessions');
        } catch (e) { tx.abort(); }
      };
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => { revision++; written = snapshot; resolve(); };
    });
  }
  function readLegacy() {
    let raw, old;
    try { raw = localStorage.getItem(legacyKey); old = localStorage.getItem(oldKey); }
    catch (e) {
      if (!db) throw e;
      return null; // IndexedDB may be available even if cookies and localStorage are disabled.
    }
    if (raw == null && old == null) return null;
    if (raw === '' || (raw == null && !old)) throw new Error('Unreadable history');
    const state = raw ? JSON.parse(raw) : emptyHistory();
    if (!raw) state.list[0].solves = JSON.parse(old);
    if (!Array.isArray(state.list) || !state.list.length || !state.list.every(s =>
      s && typeof s.id === 'string' && Array.isArray(s.solves) && s.solves.every(x => x && Number.isFinite(x.t)))) throw new Error('Invalid history');
    if (new Set(state.list.map(s => s.id)).size !== state.list.length) throw new Error('Duplicate session IDs');
    if (!state.list.some(s => s.id === state.cur)) state.cur = state.list[0].id;
    return state;
  }
  const limited = 'Using limited browser storage. Back up regularly.';
  async function commit(change, ticket) {
    if (blocked) return false;
    if (ticket > 0 && ticket <= written) return true;
    try {
      if (fallback) localStorage.setItem(legacyKey, JSON.stringify(SESS));
      else {
        await writeDB(change, ticket);
        // Retire the old copy only after the complete migration has committed.
        try {
          localStorage.setItem(marker, '1');
          if (migrating) { localStorage.removeItem(legacyKey); localStorage.removeItem(oldKey); migrating = false; }
        } catch (e) { /* IndexedDB already contains the full history. */ }
      }
      needsRewrite = false;
      showWarning(fallback ? limited : '', false);
      return true;
    } catch (e) {
      needsRewrite = true;
      showWarning(blocked ? 'Another tab changed your history. Back up this tab before reloading and importing its solves.'
        : 'Changes are unsaved. Free up space and retry, or back up before closing Cubest.', !blocked);
      return false;
    }
  }
  // A solve object updates one row. null changes metadata only. Omitting the
  // argument rebuilds the order after removals, imports and failed writes.
  function save(change) {
    if (!ready || blocked) return Promise.resolve(false);
    const ticket = ++serial;
    pending = pending.then(() => commit(change, ticket));
    return pending;
  }
  async function load() {
    let saved;
    try {
      try { db = await openDB(); } catch (e) {
        if (localStorage.getItem(marker)) throw e;
        fallback = true;
        showWarning(limited, false);
      }
      if (db) saved = await readDB();
      if (!saved) {
        saved = readLegacy();
        migrating = !!saved && !fallback;
      }
      if (saved) { SESS = saved; SOLVES = curSess().solves; }
    } catch (e) {
      blocked = true;
      showWarning('History could not be loaded. New solves are only in memory. Back up before reloading.', false);
    }
    if (migrating) await commit(undefined, 0);
    ready = true;
    if (location.hash === '#timer' || location.hash === '#insights' || $('#main').dataset.v === 'train') route();
  }
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-retry-save]')) return;
    for (const [key, value] of failedPrefs) preference(key, value);
    if (retry) save();
  });
  return { load, save, preference, get ready() { return ready; }, get pending() { return pending; } };
})();
function saveSolves(change) {
  statsCache = null;
  curSess().solves = SOLVES;
  return historyStore.save(change);
}
