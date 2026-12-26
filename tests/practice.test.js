// Daily plan, review intervals and backup behaviour in an isolated profile.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = require('url').pathToFileURL(require('path').join(__dirname, '..', 'index.html')).href;

(async () => {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ timezoneId: 'Asia/Singapore' });
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    // Start late enough in the UTC day to catch accidental UTC date grouping.
    await p.addInitScript(() => {
      window.testDay = Date.UTC(2026, 10, 15, 17);
      Date.now = () => window.testDay;
    });
    await p.goto(url + '#pll');
    await p.waitForFunction(() => historyStore.ready);
    const starter = await p.evaluate(() => Practice.plan());
    assert.equal(starter.day, '2026-11-16');
    assert.equal(starter.queue.length, 10);
    assert.equal(starter.done.length, 0);
    assert.equal(starter.queue.filter(q => q.id === 'Cross').length, 2);
    assert.ok(starter.queue.every((q, i) => i === 0 || q.id !== starter.queue[i-1].id));
    assert.deepEqual(await p.evaluate(() => Practice.plan()), starter);

    const adaptive = await p.evaluate(async () => {
      // An elevated recognition pause on T. Guided and DNF solves
      // would swamp this signal if they were included.
      const make = (id, wait) => {
        const ts = Array.from({length:12}, (_,i) => i*200);
        ts.push(2200+wait, 3200+wait);
        return { d: SOLVES.length, t: ts.at(-1), ts,
          a: { pllCase: id, pll: 1000+wait, idx: {cross:2,pairs:[4,6,8,10],f2l:10,oll:12,end:14} } };
      };
      for (let k = 0; k < 4; k++) {
        SOLVES.push(make('T',1500), make('Ab',200));
        SOLVES.push({...make('Ab',3000),guided:true}, {...make('Ab',3000),pen:'DNF'});
      }
      await saveSolves();
      const plan = Practice.plan(), first = plan.queue[0];
      const unrelated = Practice.record('H', {mode:'recall',ok:true}, true);
      const before = Practice.progress();
      Practice.record(first.id, {mode:first.mode,ok:false}, true);
      Practice.record('H', {mode:'recall',ok:false});
      const next = Practice.pick(PLL, findCase('T'));
      return [first, unrelated, before, Practice.progress(), next.id, Practice.summary('H','recall').due, Practice.plan()];
    });
    assert.equal(adaptive[0].id, 'T');
    assert.equal(adaptive[0].mode, 'recall');
    assert.match(adaptive[0].reason, /recognition/i);
    assert.deepEqual(adaptive.slice(1,6), [null,0,1,'H','Review now']);
    assert.ok(adaptive[6].queue.slice(3).some(x => x.id === 'T' && x.mode === 'recall'));
    await p.reload(); await p.waitForFunction(() => historyStore.ready);
    assert.deepEqual(await p.evaluate(() => Practice.plan()), adaptive[6]);

    const result = await p.evaluate(async () => {
      SESS.list.push({id:'other',name:'Practice',solves:[]});
      switchSession('other');
      const other = Practice.progress();
      switchSession('s1');
      await historyStore.pending;
      Practice.record('H',{mode:'timed',ok:true,ms:900});
      if (Practice.pick(PLL, findCase('T')).id !== 'H') throw Error('Missed recall lost after execution success');
      for (let i = 0; i < 10; i++) Practice.record('F2L 2', {mode:'timed',slot:0,ok:true,ms:2000 - i*100});
      Practice.record('F2L 2', {mode:'timed',slot:3,ok:true,ms:15});
      Practice.record('F2L 2', {mode:'timed',slot:0,ok:false,ms:50});
      const stat = Practice.summary('F2L 2','timed',0);
      const depths = [Practice.depth()];
      for (let i = 0; i < 3; i++) Practice.record('Cross', {mode:'timed',depth:3,ok:true,ms:1500,turns:3});
      depths.push(Practice.depth());
      for (let i = 0; i < 2; i++) Practice.record('Cross', {mode:'timed',depth:4,ok:false});
      depths.push(Practice.depth());
      return [other, Practice.progress(), stat, depths];
    });
    assert.deepEqual(result, [0,1,{n:11,right:10,best:1100,recent:1300,previous:1800,due:'Review now'},[3,4,3]]);

    const backup = await p.evaluate(() => {
      let file;
      const save = saveFile;
      saveFile = (name, text) => { file = JSON.parse(text); };
      try { exportSessions('all'); } finally { saveFile = save; }
      return file;
    });
    assert.ok(backup.training.drills);
    assert.deepEqual(await p.evaluate(file => {
      const parse = () => { try { parseBackup(JSON.stringify(file)); return true; } catch { return false; } };
      const ok = parse();
      file.training.drills.plans[0].queue[0].id = 'Unknown';
      const invalid = parse();
      delete file.training.drills;
      return [ok, invalid, parse()];
    }, backup), [true,false,true]);
    await p.evaluate(() => localStorage.removeItem('cfop-lab-practice'));
    await p.reload(); await p.waitForFunction(() => historyStore.ready);
    assert.equal(await p.evaluate(() => Practice.progress()),0);
    const restored = await p.evaluate(async file => {
      await importSessions(JSON.stringify(file));
      await importSessions(JSON.stringify(file));
      const before = [Practice.progress(), Practice.summary('F2L 2','timed',0).n];
      for (let i = Practice.progress(); i < 10; i++) {
        const {id,mode} = Practice.plan().queue[i];
        Practice.record(id,{mode,ok:true},true);
      }
      const full = Practice.progress();
      Practice.record('Ga',{mode:'recall',ok:true});
      const due = () => Practice.summary('Ga','recall').due;
      const today = due();
      window.testDay += 86400000;
      const tomorrow = due();
      Practice.record('Ga',{mode:'recall',ok:true});
      return [...before, full, Practice.progress(), today, tomorrow, due()];
    }, backup);
    assert.deepEqual(restored,[1,11,10,0,'Tomorrow','Due today','In 3 days']);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
