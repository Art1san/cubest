// Self-healing tracking: smart cubes report their own idea of the state (QiYi with every move, MoYu on request).
// The app's state can differ from the cube's because you pressed "Mark as solved" (the cube still thinks it is
// scrambled), but both change by the same turns, so app = C ∘ cube for a fixed relabelling C of the stickers.
// We learn C when you sync, then whenever a report disagrees with our tracking (a lost or garbled Bluetooth
// message), we rebuild our state from the report.
const CubeSync = (() => {
  // Kociemba facelet indices (URFDLB, 9 each) of each corner and edge
  const CF = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
  const EF = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
  const home = i => 'URFDLB'[Math.floor(i / 9)]; // colour that belongs at facelet i
  // facelet string -> perm[pos] = home facelet of the sticker now at pos (null if the string isn't a real cube)
  function perm(f) {
    if (!f || f.length !== 54) return null;
    const p = new Array(54).fill(-1);
    for (const c of [4, 13, 22, 31, 40, 49]) { if (f[c] !== home(c)) return null; p[c] = c; }
    for (const [slots, n] of [[CF, 3], [EF, 2]]) {
      for (const at of slots) {
        const cols = at.map(i => f[i]);
        const piece = slots.find(h => h.map(home).slice().sort().join('') === cols.slice().sort().join(''));
        if (!piece) return null;
        for (let k = 0; k < n; k++) { const hk = piece.find(h => home(h) === cols[k]); p[at[k]] = hk; }
      }
    }
    return new Set(p).size === 54 && !p.includes(-1) ? p : null;
  }
  const toString = p => p.map(home).join('');
  // C such that app = C ∘ cube, from one moment where both are known
  function correction(cubeF, appF) {
    const a = perm(cubeF), b = perm(appF); if (!a || !b) return null;
    const C = new Array(54); for (let i = 0; i < 54; i++) C[a[i]] = b[i];
    return C;
  }
  // what the app's state should be, given a fresh report from the cube
  function apply(C, cubeF) { const a = perm(cubeF); if (!a || !C) return null; return toString(a.map(h => C[h])); }
  return { perm, correction, apply, toString };
})();
if (typeof module !== 'undefined') module.exports = CubeSync;
