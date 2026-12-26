const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = require('url').pathToFileURL(require('path').join(__dirname, '..', 'index.html')).href;

(async () => {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage();
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(url + '#train');
    await p.waitForFunction(() => historyStore.ready);
    const counts = await p.evaluate(() => {
      const check = (ok, msg) => { if (!ok) throw new Error(msg); };
      const turn = (st, moves) => Cube.apply(Cube.clone(st), moves.split(' ').map(m => PHYS[m[0]] + m.slice(1)).join(' '));
      const keys = ['1,1', '-1,1', '-1,-1', '1,-1'];
      const random = Math.random;
      let seed = 7842, n = 0;
      Math.random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
      const secondSlots = new Set();
      try {
        for (const c of F2LC) {
          for (const alg of optionsFor(c)) {
            MYALG[c.id] = alg;
            for (let slot = 0; slot < 4; slot++) for (const look of [false, true]) {
              const d = PairDrill.create(c, slot, look);
              const msg = [c.id, slot, look, alg].join(' / ');
              check(d.c === c && d.slot === slot && d.bottom === 'U', 'Wrong drill ' + msg);
              const moves = [d.setup, d.solution, d.follow].filter(Boolean).join(' ').split(' ');
              check(moves.every(m => /^[UDFBRL]['2]?$/.test(m)), 'Rotation or slice ' + msg);
              check(Detect.toFacelets(turn(Cube.solved(), d.setup)) === Detect.toFacelets(d.target), 'Wrong frame ' + msg);
              const view = Cube.apply(Cube.clone(d.target), d.frame.r);
              const filled = Analyze.solvedSlots(view);
              check(Analyze.crossDone(view) && !filled.includes(keys[slot]), 'Wrong slot ' + msg);
              check(filled.length === (look ? 2 : 3), 'Wrong starting pairs ' + msg);
              const preferred = faceOnly(alg).split(' ').map(m => yName(slot, m)).join(' ');
              check(['', 'U', "U'", 'U2'].some(u => faceOnly(u + ' ' + preferred) === d.solution), 'Lost preferred algorithm ' + msg);
              const before = PairDrill.progress(d, d.target);
              check(!before.first && !before.done && !before.hint, 'False start ' + msg);
              const inserted = turn(d.target, d.solution);
              check(F2L.caseForPair(d.target, inserted, 'U') === c, 'Wrong case ' + msg);
              const split = PairDrill.progress(d, inserted);
              check(split.first && split.done === !look, 'Invalid split ' + msg);
              if (look) {
                check(d.nextSlot !== slot && !filled.includes(keys[d.nextSlot]), 'Wrong second slot ' + msg);
                secondSlots.add(slot + ',' + d.nextSlot);
                check(F2L.detect(inserted, 'U')?.case === d.nextCase, 'Wrong second case ' + msg);
                const final = turn(inserted, d.follow);
                check(F2L.done(final, 'U') && PairDrill.progress(d, final).done, 'Failed lookahead ' + msg);
              } else {
                check(!d.follow && d.nextSlot == null && F2L.done(inserted, 'U'), 'Failed single pair ' + msg);
              }
              n++;
            }
          }
          delete MYALG[c.id];
        }
        const c = F2LC[3], d = PairDrill.create(c, 0);
        const cross = PairDrill.progress(d, turn(d.target, 'F'));
        check(!cross.done && /cross/.test(cross.hint), 'Cross correction missing');
        const wrong = PairDrill.progress(d, turn(d.target, "L' U L"));
        check(!wrong.done && /front-left/.test(wrong.hint), 'Displaced slot not named');
        const twisted = PairDrill.progress(d, PairDrill.create(F2LC[38], 0).target);
        check(!twisted.done && /front-right/.test(twisted.hint), 'Incorrect orientation not detected');
        const recovered = turn(d.target, "L' U L L' U' L " + d.solution + ' U2');
        check(PairDrill.progress(d, recovered).done, 'Alternate recovery rejected');
        for (const bad of ['nonsense', 'U4', 'R U F']) {
          CUSTOM[c.id] = [bad];
          MYALG[c.id] = bad;
          const trial = PairDrill.create(c, 2, true);
          const result = turn(trial.target, trial.solution + ' ' + trial.follow);
          check(F2L.done(result, 'U'), 'Failed custom fallback');
        }
        return [F2LC.length, n, secondSlots.size];
      } finally { Math.random = random; }
    });
    assert.equal(counts[0], 41);
    assert.ok(counts[1] >= 41 * 4 * 2);
    assert.equal(counts[2], 12);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
