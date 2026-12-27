// A rehearsal never writes to the live cube, timer or learning history.
const Walkthrough = (() => {
  let scene = null, preferHands = true, opacity = 35;
  const levels = [15, 25, 35, 50, 65, 80, 100];
  try {
    const value=Number(localStorage.getItem('cfop-lab-hand-opacity'));
    if (levels.includes(value)) opacity=value;
  } catch {}
  try { preferHands = localStorage.getItem('cfop-lab-hands') !== '0'; } catch {}
  const solver = Q.mul(Q.axis(AXES[0],18),Q.axis(AXES[1],-8));
  function frames(algorithm) {
    const moves = Cube.parse(algorithm), turns = moves.map(Cube.turnGeometry);
    const tokens = algorithm.replace(/[()[\]]/g, ' ').trim().split(/\s+/);
    // Interpret the notation in the initial grip. Relabel the centres, rather than
    // rotating the positions, so algorithms ending in a different grip still solve.
    const start = Cube.apply(Cube.solved(), Cube.invert(algorithm)), labels = {};
    for (const [face, normal] of Object.entries(FACE_N)) labels[Cube.at(start, normal, normal).c] = PHYS[face];
    for (const s of start) s.c = labels[s.c];
    const states = [start];
    for (const t of tokens) states.push(Cube.apply(Cube.clone(states.at(-1)), t));
    return { states, turns, tokens };
  }
  function destroy() {
    if (!scene) return;
    cancelAnimationFrame(scene.frame);
    scene.observer.disconnect();
    scene = null;
  }
  function readyView(p) {
    if (!p.hands) return HOME;
    const step = p.plan[p.i];
    if (!p.detail || !step) return solver;
    const {side:s,face} = step;
    const grip=step.before[s===-1 ? 0 : 1]+step.after[s===-1 ? 0 : 1];
    const [pitch,yaw] = ({
      U:step.style==='push' ? [36,-s*32] : [33,-s*147],
      u:[33,-s*147], D:[-36,-s*139], d:[-36,-s*139],
      M:[-55,180], B:[42,-s*136], S:[54,-s*51], F:[step.style==='thumb' ? -32 : 32,-s*31], f:[31,-s*34],
      y:[57,-8]
    })[face] || [grip<0 ? -27 : grip>0 ? 27 : 8,-s*28];
    return Q.mul(Q.axis(AXES[0],pitch), Q.axis(AXES[1],yaw));
  }
  function view(p,detail) {
    p.detail=detail;
    p.view=readyView(p);
    for (const btn of p.box.querySelectorAll('[data-view]'))
      btn.setAttribute('aria-pressed', (btn.dataset.view==='contact')===detail);
    draw(p);
  }
  function cue(p,pose) {
    const step=p.plan[p.i], next=p.plan[p.i+1];
    let title=step?.title || 'Solved', tip=step?.tip || 'Replay the sequence or select a move to practise it.';
    if (step?.style==='pinch') title+=' · pinch';
    else if (step?.style==='push' || step?.style==='thumb') title+=' · push';
    if (step?.face==='F' && step.before[1]===-1 && step.style==='down' && step.side===1)
      tip='Keep the right thumb underneath. Flick the front-right corner down with your index.';
    if (pose.regrip) {
      const hand=FingerTricks.hand(pose.regrip);
      const where=FingerTricks.thumb(next.before[pose.regrip===1 ? 1 : 0]);
      title='Regrip · '+hand.toLowerCase()+' hand';
      tip=`Hold the cube still. Move your ${hand.toLowerCase()} thumb to the ${where} before ${p.tokens[p.i+1]}.`;
    } else if (pose.transfer) {
      title=FingerTricks.hand(pose.transfer)+' hand · reset';
      tip='Hold with your '+FingerTricks.hand(-pose.transfer).toLowerCase()+' hand while you adjust your grip.';
    } else if (step?.strokes?.length===2) {
      const d=step.strokes[pose.beat][0].digit;
      title=`${FingerTricks.hand(step.side)} ${FingerTricks.names[d]} · flick ${pose.beat+1} of 2`;
    }
    const rear = Q.rot(p.view,AXES[2])[2]<-.05 && Q.rot(p.view,AXES[0])[0]<-.15;
    const caption=rear ? 'Rear view · your right hand is on the left'
      : p.detail && step ? 'Contact view · follow the ring' : p.startLabel;
    if (p.caption.textContent!==caption) p.caption.textContent=caption;
    p.caption.classList.toggle('walk-rear',rear);
    if (p.cueTitle.textContent!==title) p.cueTitle.textContent=title;
    if (p.tip.textContent!==tip) p.tip.textContent=tip;
  }
  function draw(p,tick=false) {
    if (p !== scene) return;
    const t=p.turns[p.i], moves=ANIM.mode!=='off' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    let anim;
    if (p.hands) {
      const step=p.plan[p.i];
      let fraction=p.fraction;
      if (!moves && p.playing && step) {
        // Show the second contact on doubles even when interpolation is
        // disabled. Scrubbing is always an explicit request for a pose.
        const split=p.repeat ? .9 : step.stroke*(step.duration-step.transition)/step.duration;
        fraction=step.strokes?.length===2 && p.fraction>=split*.49 ? split*.55 : 0;
      }
      // On reduced-motion playback each contact is static until the next
      // beat. An explicit resize, orbit or opacity change always redraws.
      if (tick===true && !moves && p.sampled===fraction) return;
      p.sampled=fraction;
      const pose=HandPose.sample(p.plan,p.i,fraction,p.repeat);
      const end=!t;
      if (t && pose.angle) anim={axis:t.axis,ang:Object.fromEntries(t.layers.map(k=>[k,pose.angle]))};
      cue(p,pose);
      let angle=p.view;
      if (moves && pose.lean) {
        const amount=p.detail ? .56 : 1;
        for (let i=0;i<3;i++) angle=Q.mul(angle,Q.axis(AXES[i],amount*pose.lean[i]));
      }
      const start=performance.now();
      HandRender.draw(p.canvas,p.states[p.i],angle,anim,pose,p.detail && !end,opacity/100,
        p.playing && moves ? p.quality : 1);
      if (tick===true && p.playing && moves && p.quality>.66) {
        // Only reduce the internal resolution when a series of frames
        // overruns the budget. Keep every still frame at full resolution.
        p.slow=performance.now()-start>16 ? p.slow+1 : Math.max(0,p.slow-1);
        if (p.slow>=5) { p.quality*=.80; p.slow=0; }
      }
      p.scrub.value=t ? Math.round(fraction*1000) : 1000;
      const progress=t ? Math.round(fraction*100) : 100;
      if (p.percent!==progress) {
        p.percent=progress;
        p.scrub.style.setProperty('--position',progress+'%');
        p.scrub.setAttribute('aria-valuetext',!t ? 'Complete' : p.tokens[p.i]+' · '+progress+'%');
      }
      return;
    }
    if (t && p.fraction && moves) {
      const f = Math.min(1, p.fraction * 1.6);
      const angle = t.angle * f*f*(3-2*f);
      anim = { axis: t.axis, ang: Object.fromEntries(t.layers.map(k => [k, angle])) };
    }
    paint(p.canvas, p.states[p.i], p.view, anim);
  }
  function update(p) {
    const { box, i, tokens } = p, end = i === tokens.length;
    if (end) p.repeat=false;
    if (p.lastStep!==i) p.percent=null;
    $('[data-w="back"]', box).disabled = !i;
    $('[data-w="next"]', box).disabled = end;
    box.classList.toggle('walk-paired',p.hands);
    $('[data-w="hands"]',box).setAttribute('aria-pressed',p.hands);
    $('[data-w="loop"]',box).setAttribute('aria-pressed',p.repeat);
    $('[data-w="loop"]',box).disabled=end;
    p.scrub.disabled=end;
    p.scrub.setAttribute('aria-label',end ? 'Move complete' : 'Scrub move '+(i+1)+' of '+tokens.length);
    if (p.detail && p.lastStep!==i) p.view=readyView(p);
    p.lastStep=i;
    const play = $('[data-w="play"]', box);
    play.innerHTML = uiIcon(p.playing ? 'pause' : 'play') + (p.playing ? 'Pause' : end ? 'Replay' : 'Play');
    $('.walk-step', box).textContent = end ? 'Complete' : `Move ${i + 1} of ${tokens.length}`;
    const active = $('.walk-move', box);
    active.textContent = end ? '✓' : tokens[i];
    const sticker = p.buttons[i]?.dataset.sticker;
    if (sticker) active.dataset.sticker = sticker;
    else delete active.dataset.sticker;
    p.buttons.forEach((button, j) => {
      button.classList.toggle('done', j < i);
      if (j === i) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    draw(p);
  }
  function seek(p, i) {
    cancelAnimationFrame(p.frame);
    p.playing = false;
    p.fraction = 0;
    p.i = Math.max(0, Math.min(i, p.tokens.length));
    update(p);
  }
  function pause(p) {
    if (p.hands && p.sampled!=null) p.fraction=p.sampled;
    cancelAnimationFrame(p.frame);
    p.playing = false;
    update(p);
  }
  function moveTime(p) {
    const step=p.hands && p.plan[p.i];
    if (step) return step.duration-(p.repeat ? step.transition : 0);
    return Math.abs(p.turns[p.i].angle)>2 ? 880 : 660;
  }
  function play(p) {
    if (p.playing) return pause(p);
    if (p.i === p.tokens.length) p.i = 0;
    p.playing = true;
    let last = performance.now();
    function tick(now) {
      if (p !== scene || !p.playing) return;
      const ms=moveTime(p);
      p.fraction += Math.min(100, Math.max(0, now - last))*Number(p.speed.value)/ms;
      last = now;
      if (p.fraction >= 1) {
        // Keep the rhythm across moves even when a frame crosses the beat.
        const over=(p.fraction-1)*ms;
        if (!(p.hands && p.repeat) && ++p.i >= p.turns.length) return seek(p,p.i);
        p.fraction=over/moveTime(p);
        update(p);
      } else draw(p,true);
      p.frame = requestAnimationFrame(tick);
    }
    update(p);
    p.frame = requestAnimationFrame(tick);
  }
  const control = (key, icon, title) => `<button data-w="${key}" aria-label="${title}" title="${title}">${uiIcon(icon)}</button>`;
  function open(index,showHands=preferHands) {
    const box = $('#cm-demo'), opts = optionsFor(CM.c), alg = opts[index];
    let data;
    try { data = frames(alg); }
    catch (error) { toast('These moves could not be displayed.'); return; }
    const plan=FingerTricks.plan(Cube.parse(alg));
    const hands=!!plan && showHands;
    const colour = moveColours();
    const speed=scene?.speed.value || '1';
    destroy();
    box.hidden = false;
    box.classList.toggle('walk-paired',hands);
    box.innerHTML = `<div class="walk-head">
      <button class="linkbtn" data-w="exit" aria-label="Algorithms" title="Algorithms">${uiIcon('back')} Algorithms</button>
      <button type="button" class="walk-switch" data-w="hands" aria-label="Show finger tricks" title="Show finger tricks" ${plan ? '' : 'hidden'}>${uiIcon('hands')} Hands</button>
      <label>${opts.length === 1 ? 'Option 1' : `<select aria-label="Algorithm option">${opts.map((a, j) =>
        `<option value="${j}" ${index === j ? 'selected' : ''}>Option ${j + 1}${a === myAlg(CM.c) ? ' · My alg' : ''}</option>`).join('')}</select>`}</label>
    </div>
    <div class="walk-grid">
      <div class="walk-stage">
        <div class="walk-toolbar">
          <label class="walk-opacity" title="Hand opacity over cube">
            <svg aria-hidden="true" viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.4" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M10 2.6a7.4 7.4 0 0 0 0 14.8Z" fill="currentColor"/></svg>
            <span aria-hidden="true">${opacity}%</span>
            <select aria-label="Hand opacity over cube">${levels.map(n=>`<option value="${n}" ${n===opacity?'selected':''}>${n}% opacity</option>`).join('')}</select>
          </label>
          <div class="walk-views" role="group" aria-label="Hand view">
            <button data-view="solver" aria-pressed="true">Solver</button>
            <button data-view="contact" aria-pressed="false">Contact</button>
          </div>
          ${control('reset', 'reset', 'Reset cube view')}
        </div>
        <canvas role="img" tabindex="0" aria-label="3D demonstration. Drag or use the arrow keys to rotate."></canvas>
        <input class="walk-scrub" type="range" min="0" max="1000" step="1" value="0" aria-label="Scrub move">
        <p>Start with yellow up and green in front${CB ? '' : ' · ● green'}</p>
      </div>
      <div class="walk-info">
        <div class="walk-progress" aria-live="polite"><span class="walk-step"></span><strong class="walk-move"></strong></div>
        <div class="walk-cue" role="status"><strong></strong><p></p></div>
        <div class="walk-line" role="group" aria-label="Jump to a move">${data.tokens.map((token, i) =>
          `<button data-step="${i}"${colour(token)} aria-label="Move ${i+1}, ${esc(token)}">${esc(token)}</button>`).join('')}</div>
        <div class="walk-controls">
          ${control('back','step','Previous move')}<button data-w="play" class="primary"></button>${control('next','step','Next move')}
          ${control('loop','loop','Repeat this move')}
          <select aria-label="Move speed">${[.25,.5,.75,1,1.5,2].map(n => `<option value="${n}">${n}×</option>`).join('')}</select>
        </div>
      </div>
    </div>`;
    const p = scene = { ...data, index, box, i:0, fraction:0, plan, hands, detail:false, repeat:false, quality:1,slow:0,
      view:hands ? solver : HOME, buttons:[...box.querySelectorAll('[data-step]')], scrub:$('.walk-scrub',box),
      cueTitle:$('.walk-cue strong',box),tip:$('.walk-cue p',box),
      canvas:$('canvas', box), speed:$('.walk-controls select', box), observer:new ResizeObserver(() => draw(p)) };
    p.caption=$('.walk-stage p',box);
    p.startLabel=p.caption.textContent;
    p.speed.value = speed;
    $('.walk-opacity select',box).onchange=e=>{
      opacity=Number(e.target.value);
      $('.walk-opacity span',box).textContent=opacity+'%';
      historyStore.preference('cfop-lab-hand-opacity',String(opacity));
      draw(p);
    };
    p.scrub.oninput=()=>{
      const fraction=Number(p.scrub.value)/1000;
      if (p.playing) pause(p);
      p.fraction=fraction;
      draw(p);
    };
    p.observer.observe(p.canvas);
    bindOrbit(p.canvas, p, draw);
    const pick = $('.walk-head select', box);
    if (pick) pick.onchange = () => open(+pick.value);
    box.onclick = e => {
      const button = e.target.closest('button');
      if (!button || p !== scene) return;
      if (button.dataset.view) return view(p,button.dataset.view==='contact');
      if (button.dataset.step != null) seek(p, +button.dataset.step);
      switch (button.dataset.w) {
        case 'back': seek(p, p.i - 1); break;
        case 'next': seek(p, p.i + 1); break;
        case 'play': play(p); break;
        case 'hands':
          if (!p.plan) break;
          if (p.playing) pause(p);
          p.hands=preferHands=!p.hands;
          historyStore.preference('cfop-lab-hands',p.hands ? '1' : '0');
          p.repeat=false; p.fraction=0;
          p.caption.textContent=p.startLabel; p.caption.classList.remove('walk-rear');
          update(p); view(p,false); break;
        case 'loop':
          p.repeat=!p.repeat;
          if (p.repeat) p.fraction=0;
          update(p);
          if (p.repeat && !p.playing) play(p);
          break;
        case 'reset': view(p,p.detail); break;
        case 'exit': close(); break;
      }
    };
    update(p);
    $('#cm-modal').scrollTop = 0;
    $('[data-w="play"]', box).focus({ preventScroll:true });
  }
  function close() {
    if (!scene) return false;
    const { index, box } = scene;
    destroy();
    box.hidden = true;
    box.classList.remove('walk-paired');
    box.onclick = null;
    box.replaceChildren();
    const actions = document.querySelectorAll(`#cm-modal [data-cm="watch"][data-i="${index}"]`);
    [...actions].find(el => el.getClientRects().length)?.focus();
    return true;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && scene?.playing) pause(scene);
  });
  document.addEventListener('cubest-theme', () => { if (scene) draw(scene); });
  return { open, close, destroy, frames,
    get opacity() { return opacity; },
    set opacity(value) { if (levels.includes(value)) opacity=value; },
    validOpacity(value) { return levels.includes(value); },
    get hands() { return preferHands; },
    set hands(value) { preferHands=!!value; }
  };
})();
