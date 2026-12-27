// Verify the installed app at a subpath like the project site, without touching
// the network, the user's browser profile or an existing development server.
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch();
  const types = { '.html':'text/html', '.webmanifest':'application/manifest+json', '.png':'image/png', '.svg':'image/svg+xml', '.js':'application/javascript' };
  const server = http.createServer((req,res) => {
    const name = new URL(req.url, 'http://localhost').pathname.slice('/cubest/'.length) || 'index.html';
    if (!/^(index\.html|sw\.js|manifest\.webmanifest|icon[-\w]*\.(png|svg)|apple-touch-icon\.png)$/.test(name)) {
      res.writeHead(404).end('No page'); return;
    }
    res.writeHead(200, {'Content-Type':types[path.extname(name)], 'Cache-Control':'no-cache'});
    res.end(fs.readFileSync(path.join(__dirname,'..',name)));
  });
  try {
    await new Promise((resolve,reject) => { server.once('error',reject); server.listen(0,'127.0.0.1',resolve); });
    const base = 'http://localhost:' + server.address().port + '/cubest/';
    const context = await browser.newContext({viewport:{width:390,height:800}, colorScheme:'light'});
    const p = await context.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.setDefaultTimeout(10000);
    await p.goto(base + '#pll');
    await p.waitForFunction(() => navigator.serviceWorker?.controller && historyStore.ready);
    await context.setOffline(true);
    const page = await p.reload();
    assert.ok(page.fromServiceWorker(), 'Walkthrough launches from the installed app');
    await p.waitForFunction(() => historyStore.ready);
    await p.click('.card:first-child [data-case-open]');
    await p.click('[data-cm=watch]');
    await p.selectOption('.walk-opacity select','25');
    assert.equal(await p.evaluate(()=>localStorage.getItem('cfop-lab-hand-opacity')),'25');
    assert.ok(await p.evaluate(()=>{
      const mesh=HandSkin.hand(HandPose.home(1,0));
      return mesh.count>1000 && mesh.xyz.every(Number.isFinite) && mesh.cuff.some(v=>v>0 && v<1);
    }), 'The glove and wrist fade should load offline');
    await p.click('[data-w=next]');
    assert.match(await p.innerText('.walk-step'), /Move 2/);
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
    assert.deepEqual(errors, []);
    console.log('Offline walkthrough and hand settings passed.');
  } finally {
    server.close();
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
