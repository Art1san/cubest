// Runs every tests/*.test.js against the built index.html, one at a time (they drive a real browser).
// A test fails if it throws, times out, hits an error inside the page, or a check() fails.
// Timing-sensitive tests get one retry. Usage: npm test [-- name-filter]
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const filter = process.argv[2] || '';
const tests = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js') && f.includes(filter)).sort();
let failed = [];
for (const t of tests) {
  let ok = false, out = '';
  for (let attempt = 1; attempt <= 2 && !ok; attempt++) {
    const r = spawnSync(process.execPath, [path.join(__dirname, t)], { encoding: 'utf8', timeout: 180000 });
    out = (r.stdout || '') + (r.stderr || ''); ok = r.status === 0;
    if (!ok && attempt === 1) console.log(`  ${t}: failed, retrying once`);
  }
  console.log(`${ok ? 'pass' : 'FAIL'}  ${t}`);
  if (!ok) { failed.push(t); console.log(out.split('\n').slice(-25).join('\n')); }
}
console.log(`\n${tests.length - failed.length}/${tests.length} passed`);
process.exit(failed.length ? 1 : 0);
