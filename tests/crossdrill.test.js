const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = require('url').pathToFileURL(require('path').join(__dirname, '..', 'index.html')).href;

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url + '#train');
    const count = await page.evaluate(async () => {
      const faces = 'URFDLB';
      let checked = 0;
      for (const bottom of faces) for (let depth = 1; depth <= 8; depth++) {
        const test = (ok, what) => { if (!ok) throw Error(bottom + ' ' + depth + ' turns, ' + what); };
        const plus = (depth + faces.indexOf(bottom)) % 2 === 0;
        const r = await CrossDrill.create(depth, bottom, plus);
        const { setup, solution, follow, frame, target } = r;
        const physical = Detect.toFacelets(target);
        test(frame.map[bottom] === 'D', 'orientation');
        test(!(' ' + setup).endsWith(' ' + Cube.invert(solution)), 'answer leaked in setup');
        const view = Cube.apply(Cube.clone(target), frame.r);
        test(Detect.toFacelets(view) === Detect.toFacelets(Cube.apply(Cube.clone(frame.st), setup)), 'setup');
        // Plan again from the actual scrambled cube, independently of sampling.
        const plan = await Guide.plan(Cube.apply(view, 'z2'));
        test(plan.stage === 'cross' && plan.moves.length === depth, 'optimal length');
        const answer = CrossDrill.check(r, solution);
        test(answer.valid && answer.turns === depth && answer.solved === !plus, 'grade');
        const after = Analyze.bottomOn(answer.state, bottom);
        test(Analyze.crossDone(after), 'cross completion in hardware coordinates');
        if (plus) {
          test(!Analyze.slotsDone(after) && follow, 'pair still needed');
          const second = CrossDrill.check(r, solution + ' ' + follow);
          const final = Analyze.bottomOn(second.state, bottom);
          test(second.solved && Analyze.crossDone(final) && Analyze.slotsDone(final), 'first pair');
        } else {
          test(follow === '' && CrossDrill.check(r, solution + ' U').solved, 'alternative answer');
        }
        test(!CrossDrill.check(r, 'U').solved, 'incorrect answer');
        test(Detect.toFacelets(target) === physical, 'target mutated');
        checked++;
      }
      return checked;
    });
    assert.equal(count, 48);
    const invalid = await page.evaluate(async () => {
      const r = await CrossDrill.create(5);
      const cases = ['', '  ', null, 'R3', 'R*', 'R U2x', 'r', "F2'", 'Rw U', 'U R’ X'];
      const rejected = cases.every(text => {
        const a = CrossDrill.check(r, text);
        return !a.valid && !a.solved && a.state === null && !!a.message;
      });
      const turns = CrossDrill.check(r, "  U2   R’  F' ").turns;
      const bad = [[0], [9], [1.5], [2,'X']];
      const results = await Promise.allSettled(bad.map(args => CrossDrill.create(...args)));
      return [rejected, turns, results.every(x => x.status === 'rejected')];
    });
    assert.deepEqual(invalid, [true, 3, true]);
    // Exercise both local fallback and a normal Guide call after a drill.
    await page.addInitScript(() => { window.Worker = undefined; });
    await page.reload();
    assert.deepEqual(await page.evaluate(async () => {
      const r = await CrossDrill.create(8, 'U', true);
      const guide = await Guide.plan(r.target);
      return [guide.stage, guide.moves.length, CrossDrill.check(r, r.solution + ' ' + r.follow).solved];
    }), ['cross', 8, true]);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
