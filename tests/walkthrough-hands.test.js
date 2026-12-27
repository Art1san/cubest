const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').join(__dirname,'..','index.html')).href;
(async()=>{
  const browser=await chromium.launch();
  try {
    const p=await browser.newPage({viewport:{width:1200,height:800},colorScheme:'dark'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(8000);
    const step=i=>p.click('[data-step="'+i+'"]');
    const cue=()=>p.innerText('.walk-cue strong');
    const button=k=>p.locator('[data-w="'+k+'"]');
    const seek=async v=>p.locator('.walk-scrub').evaluate((el,v)=>{
      el.value=v;
      el.dispatchEvent(new Event('input',{bubbles:true}));
    },v);
    const close=async()=>{
      await p.keyboard.press('Escape');
      await p.keyboard.press('Escape');
      assert.equal(await p.isVisible('#cm-modal'),false);
    };
    await p.goto(url+'#help');
    await p.waitForFunction(()=>historyStore.ready);
    await p.fill('#faq-q','finger tricks');
    assert.equal(await p.isVisible('#faq-fingertricks summary'),true);
    if (!await p.locator('#faq-fingertricks').evaluate(el=>el.open))
      await p.click('#faq-fingertricks summary');
    await p.click('[data-trick="F2L 4"]');
    assert.equal(await button('hands').getAttribute('aria-pressed'),'true');
    assert.match(await cue(),/Right wrist/);
    const opacity=p.getByLabel('Hand opacity over cube');
    assert.equal(await opacity.inputValue(),'35');
    // A face-on render gives us three versions of the same pixels. Interior
    // coverage should be one alpha blend even where the hand folds back
    // over itself. Behind the front face the cube stays opaque.
    for (const forceCPU of [false,true]) {
      const pixels=await p.evaluate(forceCPU=>{
        const original=HandGL.paint;
        let used=false;
        HandGL.paint=(...args)=>{
          const overlay=forceCPU ? null : original(...args);
          used ||= !!overlay;
          return overlay;
        };
        try {
          const canvas=document.createElement('canvas'),state=Cube.solved();
          const hands=[HandPose.home(-1,0),HandPose.home(1,0)];
          const capture=(list,a)=>{
            HandRender.draw(canvas,state,Q.id(),null,{hands:list},false,a);
            return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
          };
          const base=capture([],1),opaque=capture(hands,1),seeThrough=capture(hands,.35);
          const doubled=capture([...hands,...hands],.35);
          // Exclude the narrow highlight and the antialiased cube outline.
          const covered=i=>base[i+3]===255 && Math.abs(opaque[i]-base[i])>=60;
          const x=4*4,y=x*canvas.width;
          let inside=0,matched=0,stacked=0,white=0,glove=0,translucent=0;
          for (let i=0;i<base.length;i+=4) {
            // Outside the cube the glove should be a neutral white, with
            // soft shading and enough opacity to read its outline.
            if (!base[i+3] && opaque[i+3]===255) {
              glove++;
              if (opaque[i]>155 && opaque[i]<=opaque[i+1]+3 && opaque[i+2]>=opaque[i]-3) white++;
              if (seeThrough[i+3]>70 && seeThrough[i+3]<245) translucent++;
            }
            if (!covered(i) || !covered(i-x) || !covered(i+x) || !covered(i-y) || !covered(i+y)) continue;
            const diff=opaque[i]-base[i];
            inside++;
            if (Math.abs((seeThrough[i]-base[i])/diff-.35)<.03) matched++;
            if (seeThrough[i]===doubled[i]) stacked++;
          }
          return {inside,matched,stacked,glove,white,translucent,used,webgl:!forceCPU && !!document.createElement('canvas')
              .getContext('webgl2',{failIfMajorPerformanceCaveat:true})};
        } finally { HandGL.paint=original; }
      },forceCPU);
      if (pixels.webgl) assert.ok(pixels.used,'WebGL gloves should render when available');
      assert.ok(pixels.glove>5000);
      assert.ok(pixels.white>pixels.glove*.70,'Glove should shade to white');
      assert.ok(pixels.translucent>pixels.glove*.98,'The grip should stay translucent');
      assert.ok(pixels.inside>1000);
      assert.ok(pixels.matched/pixels.inside>.99,'Stickers should show through the pads');
      assert.equal(pixels.stacked,pixels.inside,'Overlapping fingers must not build up opacity');
    }
    await step(1);
    assert.match(await cue(),/Right index · pinch/);
    const canvas=p.locator('.walk-stage canvas');
    const image=()=>canvas.evaluate(c=>c.toDataURL());
    const home=await image();
    await p.click('[data-view="contact"]');
    assert.notEqual(await image(),home);
    await p.click('[data-view="solver"]');
    assert.equal(await image(),home);
    await canvas.press('ArrowRight');
    assert.notEqual(await image(),home);
    await button('reset').click();
    assert.equal(await image(),home);
    await seek(290);
    assert.notEqual(await image(),home);
    const translucent=await image();
    await opacity.selectOption('100');
    assert.notEqual(await image(),translucent);
    assert.equal(await p.inputValue('.walk-scrub'),'290');
    await opacity.selectOption('35');
    assert.equal(await image(),translucent);
    await p.selectOption('.walk-controls select','0.25');
    await button('play').click();
    await p.waitForFunction(()=>+document.querySelector('.walk-scrub').value>310);
    await seek(455);
    assert.equal(await button('play').innerText(),'Play');
    assert.equal(await p.inputValue('.walk-scrub'),'455');
    await p.selectOption('.walk-controls select','2');
    await button('loop').click();
    await p.waitForFunction(()=>+document.querySelector('.walk-scrub').value>650);
    await p.waitForFunction(()=>+document.querySelector('.walk-scrub').value<450);
    assert.equal(await p.innerText('.walk-move'),'U');
    await button('loop').click();
    await p.waitForFunction(()=>document.querySelector('.walk-step').textContent==='Complete');
    assert.equal(await p.evaluate(()=>SOLVES.length),0);
    await close();
    await p.click('[data-trick="OLL 27"]');
    await step(5);
    assert.match(await cue(),/Left index · flick 1 of 2/);
    await seek(540);
    assert.match(await cue(),/Left middle · flick 2 of 2/);
    await close();
    await p.click('[data-trick="H"]');
    await opacity.selectOption('100');
    assert.equal(await p.evaluate(()=>localStorage.getItem('cfop-lab-hand-opacity')),'100');
    assert.match(await cue(),/Right ring/);
    await seek(545);
    assert.match(await cue(),/Right middle/);
    const checkLayout=async (width,height)=>{
      await p.setViewportSize({width,height});
      const problems=await p.evaluate(()=>{
        const el=sel=>document.querySelector(sel);
        const rect=sel=>el(sel).getBoundingClientRect();
        const stage=rect('.walk-stage canvas'),views=rect('.walk-views');
        const issues=['#cm-demo','.walk-info','.walk-controls','.walk-head','.walk-line','.walk-stage','.walk-toolbar']
          .filter(sel=>el(sel).clientWidth+2<el(sel).scrollWidth).map(sel=>sel+' overflows');
        if (stage.width<200 || stage.height<=120) issues.push('Canvas too small');
        if (rect('.walk-controls').bottom>innerHeight) issues.push('Playback controls below viewport');
        if (rect('.walk-opacity').right>views.left) issues.push('Opacity overlaps Solver');
        if (views.right>rect('[data-w=reset]').left) issues.push('Contact overlaps Reset');
        return issues;
      });
      assert.deepEqual(problems,[],'Playback layout '+width+'×'+height+' '+problems.join(', '));
    };
    for (const [width,height] of [[320,480],[320,568],[360,660],[390,844],[480,320],[540,320],[568,320],[640,360],[812,375],[831,620],[890,660],[1280,760]])
      await checkLayout(width,height);
    // Exercise wider text even on platforms with a narrow system font.
    const wider=await p.addStyleTag({content:'.walk-views button,.walk-opacity span { letter-spacing: .04em }'});
    await checkLayout(320,568);
    await checkLayout(480,320);
    await wider.evaluate(el=>el.remove());
    await p.setViewportSize({width:1280,height:760});
    await button('hands').click();
    assert.equal(await p.isVisible('.walk-cue'),false);
    assert.equal(await p.isVisible('.walk-scrub'),false);
    assert.equal(await opacity.isVisible(),false);
    assert.equal(await p.evaluate(()=>localStorage.getItem('cfop-lab-hands')),'0');
    await close();
    await p.goto(url+'#pll');
    await p.reload();
    await p.waitForFunction(()=>historyStore.ready);
    await p.evaluate(()=>openCase('T'));
    await p.click('[data-cm=watch]');
    assert.equal(await button('hands').getAttribute('aria-pressed'),'false');
    await button('hands').click();
    assert.equal(await p.isVisible('.walk-cue'),true);
    assert.equal(await opacity.inputValue(),'100');
    await p.selectOption('.walk-head select','1');
    assert.ok(await p.isVisible('.walk-cue'));
    await p.emulateMedia({reducedMotion:'reduce',colorScheme:'light'});
    assert.equal(await p.locator('.walk-stage').evaluate(el=>getComputedStyle(el).colorScheme),
      'dark','White gloves need a contrasting backdrop in the light theme');
    const initial=await image();
    await seek(355);
    assert.notEqual(await image(),initial,'Manual scrubbing remains available with reduced motion');
    await button('play').click();
    await p.evaluate(()=>closeCase());
    assert.equal(await p.evaluate(()=>SOLVES.length),0);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
