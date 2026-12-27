// Validate the hands independently of camera, theme and frame rate. Use the
// built library so adding an algorithm with an unsupported turn is visible.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const url = require('node:url').pathToFileURL(require('node:path').join(__dirname,'..','index.html')).href;
const Cube = global.Cube = require('../src/core.js');
const FingerTricks = require('../src/fingertricks.js');
const HandPose = global.HandPose = require('../src/handpose.js');
const HandRig = global.HandRig = require('../src/handrig.js');
const HandSkin = require('../src/handskin.js');
const model = HandSkin.create(require('node:fs').readFileSync(require('node:path').join(__dirname,'../src/vendor/hand.bin')));
const {length,sub,scale,mix,unit,dot,cross} = HandPose.math;
const plan = alg => FingerTricks.plan(Cube.parse(alg));
const digits = step => step.strokes.map(stroke => stroke[0].digit);
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-6, a+' != '+b);
function triggers() {
  const sexy = plan("R U R' U'");
  assert.deepEqual(sexy.map(s=>s.after[1]),[1,1,0,0]);
  assert.deepEqual(sexy.map(s=>s.side),[1,1,1,-1]);
  assert.equal(sexy[1].style,'pinch');
  assert.equal(sexy[3].style,'pull');
  assert.ok(sexy.every(s=>!s.regrip.length));
  const sune=plan("R U R' U R U2 R'");
  assert.equal(sune[5].side,-1);
  assert.deepEqual(digits(sune[5]),[1,2]);
  assert.equal(plan('U2')[0].side,1);
  assert.equal(plan("R' U R")[1].style,'push');
  assert.equal(plan("L' U' L")[1].style,'pinch');
  const line=plan("F R U R' U' F'");
  assert.equal(line[0].before[1],-1);
  assert.equal(line[0].side,1);
  assert.equal(line.at(-1).style,'thumb');
  assert.deepEqual(digits(line.at(-1)),[0]);
  const a=plan("x R' U R' D2 R U' R' D2 R2 x'");
  assert.equal(a[4].side,-1);
  assert.deepEqual(digits(a[4]),[4,3]);
  const t=plan("R U R' U' R' F R2 U' R' U' R U R' F'");
  assert.equal(t[6].before[1],-1);
  assert.equal(t[6].after[1],1);
  assert.ok(t.every(s=>!s.regrip.length));
  const h=plan('M2 U M2 U2 M2 U M2');
  assert.deepEqual(digits(h[0]),[3,2]);
  assert.equal(h[0].side,1);
  assert.equal(h[1].style,'push');
  assert.equal(h[3].side,-1);
  assert.equal(plan("R z R'"),null, 'unsupported custom notation gets the plain cube');
}

// Signed distance to the three oriented, moving slabs. Use separate test
// geometry so a pad inside a turning corner is detectable.
function distance(point,step,angle) {
  let best=Infinity;
  for (const k of [-1,0,1]) {
    const p=step.layers.includes(k) ? HandPose.rotate(point,step.axis,-angle) : point;
    const d=p.map((v,i)=>i===step.axis ? Math.abs(v-k)-.5 : Math.abs(v)-1.5);
    best=Math.min(best,Math.max(...d)<=0 ? Math.max(...d) : Math.hypot(...d.map(x=>Math.max(0,x))));
  }
  return best;
}
// The reference cube is three cubies wide. Check the scale and posture
// in cube space so changing the camera cannot make these assertions pass.
function adultGrip() {
  for (const side of [-1,1]) {
    const [thumb,index,middle,ring,little]=HandPose.home(side,0).tips;
    assert.ok(Math.abs(thumb[0])<.7 && thumb[1]<-.35 && thumb[2]>2,'thumb rests low and inwards');
    assert.ok(index[1]>middle[1] && middle[1]>ring[1] && ring[1]>little[1],'rear fingers in order');
    assert.ok(Math.abs(middle[0])<Math.abs(index[0]) && Math.abs(ring[0])<Math.abs(little[0]),
      'longer fingers reach nearer the centre');
  }
  const hands=HandPose.sample(plan("R U R'"),0,0).hands;
  for (const hand of hands) {
    const {digits}=HandRig.points(hand);
    const [thumb,index,middle,,little]=digits;
    const span=length(sub(index.chain[0],little.chain[0]));
    assert.ok(span>2.85 && span<3.15,'knuckle span');
    assert.ok(thumb.radius>.46 && index.radius>.39,'full-sized pads');
    const x=Math.abs(middle.chain[0][0]);
    assert.ok(x>3.4 && x<3.95,'hand clears the side of the cube');
    const rise=thumb.chain[3][1]-thumb.chain[1][1];
    assert.ok(rise>.7 && rise<1.3,'thumb slopes up from the palm');
    assert.ok(middle.chain[0][1]<-1 && index.chain[0][1]<0,'knuckles below the grip');
    for (const k of [1,2]) {
      const a=unit(sub(thumb.chain[k],thumb.chain[k-1]));
      const b=unit(sub(thumb.chain[k+1],thumb.chain[k]));
      assert.ok(dot(a,b)>.96,'avoid a hook in the resting thumb');
    }
    for (const {chain} of [index,middle,digits[3]]) {
      assert.ok(chain[0][1]<chain[1][1] && chain[1][1]<chain[3][1],'rise to the rear face');
    }
    for (let i=0;i<4;i++) {
      const p=hand.tips[i];
      near(Math.abs(p[2])-digits[i].radius,1.54);
    }
  }
  // A wrist roll starting with the thumb underneath. Both gripping pads
  // stay on the rotating layer. The free fingers stay behind the cube.
  const ab=plan("x R2 D2 R U R' D2 R U' R x'");
  const shot=HandPose.sample(ab,7,.225),right=shot.hands[1];
  assert.deepEqual(right.contacts.map(c=>c.digit),[0,2]);
  assert.ok(right.tips[0][1]<-1.9 && right.tips[1][1]>1.9);
  assert.ok(right.tips[3][2]<-1.85 && right.tips[4][2]<-1.8);
  const index=HandRig.points(right).digits[1].chain;
  assert.ok(index[0][0]>index[1][0] && index[1][0]>index[2][0],'index bends in towards the cube');
  checkGlove(ab[7],shot,.025);
  // Catch a collision with the stationary corner between the regular
  // samples as a finger drives the centre slice past the outer layers.
  for (const [move,f] of [['M',.245],["M'",.655],['M2',.14]]) {
    const path=plan(move),step=path[0];
    const t=f*step.stroke*(1-step.transition/step.duration);
    checkGlove(step,HandPose.sample(path,0,t),.05);
  }
  // The broad thumb is close to the fixed middle layer part way through
  // this push. It must still be seated on the turning front sticker.
  const line=plan("F R U R' U' F'"),step=line.at(-1);
  checkGlove(step,HandPose.sample(line,line.length-1,17/64*step.stroke*(1-step.transition/step.duration)));
}

function basicTurns() {
  // A stationary thumb and two pads behind the cube support each turn.
  // A front flick pivots around the centre. Side turns start a little lower.
  for (const [move,side,digit,up] of [
    ['R',1,0,1],["R'",1,0,-1],['L',-1,0,-1],["L'",-1,0,1],
    ['F',1,1,-1],["F'",1,0,1],['U',1,1,0],["U'",-1,1,0]
  ]) {
    const steps=plan(move), step=steps[0], driver=side===1 ? 1 : 0;
    assert.equal(step.side,side,move);
    const start=HandPose.sample(steps,0,0).hands;
    const brace=start[1-driver].tips;
    assert.ok(brace[0][2]>2 && brace[2][2]<-1.9 && brace[3][2]<-1.9,move+' front and back grip');
    if (step.face==='F') assert.ok(Math.hypot(...brace[0].slice(0,2))<.25);
    else assert.ok(Math.abs(brace[0][0])<.75 && brace[0][1]<-.25);
    for (let j=0;j<=32;j++) {
      const frame=HandPose.sample(steps,0,step.stroke*j/32), hand=frame.hands[driver];
      for (const d of [0,2,3]) near(length(sub(frame.hands[1-driver].tips[d],brace[d])),0);
      assert.ok(hand.active.includes(digit),move+' driving finger');
      if (!up) {
        const index=HandRig.points(hand).digits[1];
        assert.ok(index.chain.every(p=>p[1]<1.65),move+' low index sweep');
      }
      if (j!==32) continue;
      const travel=sub(hand.tips[digit],start[driver].tips[digit]);
      assert.ok(up ? travel[1]*up>1.7 : travel[2]>2.5,move+' direction');
    }
  }

  // Recover from a single index pull with or without a pinch coming up.
  // A backward fold can last for only a few frames around the rear corner.
  for (const alg of ["U R'","U R U","U' L","U' L' U'"]) {
    const steps=plan(alg),step=steps[0];
    const finish=step.stroke*(1-step.transition/step.duration);
    let previous;
    for (let j=0;j<=120;j++) {
      const pose=HandPose.sample(steps,0,finish+(1-finish)*j/120);
      const h=pose.hands[step.side===1 ? 1 : 0];
      const chain=HandRig.points(h).digits[1].chain;
      checkCurl(step,chain,true);
      if (previous) for (const k of [1,2])
        assert.ok(length(sub(chain[k],previous[k]))<.2,alg+' index recovery');
      previous=chain;
    }
  }
}

function smoothReaches() {
  // Cover the S stroke, the approach under the cube after y, and U2 into
  // a wide turn. A fast flip of the bend plane is easy to miss with sparse samples.
  for (const [alg,i,stroke,hand=1] of [['S',0,true],["R U R' U' y M U' R' F R U M'",4,false],
    ["r' D r U2 r' D r",3,false],["M2 U M2",0,true],["M2",0,false],
    ["R U R' U'",2,true],
    ["S U R U' R' S'",0,false],["F R U R' d R' U' R U' R'",4,false,0]]) {
    const steps=plan(alg),step=steps[i];
    const end=step.stroke*(1-step.transition/step.duration);
    let prev;
    for (let j=0;j<=120;j++) {
      const f=stroke ? end*j/120 : end+(1-end)*j/120;
      const h=HandPose.sample(steps,i,f).hands[hand];
      const {digits}=HandRig.points(h);
      for (const d of [1,2,3,4]) checkCurl(step,digits[d].chain,true);
      if (prev) for (const d of [1,2,3,4]) for (const k of [1,2]) {
        assert.ok(length(sub(digits[d].chain[k],prev[d].chain[k]))<.5,alg+' bent abruptly at sample '+j);
      }
      prev=digits;
    }
  }
}

// Exercise the poses used by the player, including the preparation for
// the next move. A single-move preview cannot test a pinch or its release.
function movement() {
  const steps=plan("R U R' U'");
  const stroke=s=>s.stroke*(s.duration-s.transition)/s.duration;
  const start=HandPose.sample(steps,0,0), turn=HandPose.sample(steps,0,.5*stroke(steps[0]));
  const loaded=turn.hands[1], grip=start.hands[1];
  for (const d of [0,2,3]) {
    near(length(sub(loaded.tips[d],HandPose.rotate(grip.tips[d],0,turn.angle))),0);
  }
  // The index has already cleared the back corner while the other pads drive R.
  assert.ok(loaded.tips[1][1]>1 && loaded.tips[1][2]<-1.7);
  assert.ok(turn.lean[0]*turn.angle<0 && length(turn.lean)<4);
  assert.ok(loaded.pressure>turn.hands[0].pressure);
  near(length(start.lean),0);
  assert.deepEqual(HandPose.sample(steps,0,.5*stroke(steps[0])),turn,'scrubbing must be deterministic');
  const pinch=HandPose.sample(steps,1,.4*stroke(steps[1]));
  assert.ok(pinch.hands[1].tips[0][1]>1.9);
  assert.deepEqual(pinch.hands[1].active,[1]);
  const slice=plan('M2 U M2');
  assert.equal(slice[1].brace,1);
  const ready=HandPose.sample(slice,0,0).hands[1];
  assert.ok(ready.tips[4][1]>-2.6 && ready.tips[4][2]<-1.4,'little finger follows the ring from behind');
  const pushing=HandPose.sample(slice,1,0).hands[0];
  const [root,first,second]=HandRig.points(pushing).digits[1].chain;
  assert.ok(dot(unit(sub(first,root)),unit(sub(second,first)))>.4,'open index at the start of a push');
  const brace=HandPose.sample(slice,1,.24).hands[1];
  for (const d of [0,1]) near(length(sub(brace.tips[d],ready.tips[d])),0);
  for (const alg of ['U2','M2 U M2']) {
    const p=plan(alg), s=p[0], end=stroke(s);
    let previous;
    for (let frame=0;frame<=120;frame++) {
      const shot=HandPose.sample(p,0,frame/120);
      const hand=shot.hands[1];
      if (shot.trace) assert.deepEqual(shot.trace.tip,hand.tips[hand.active[0]]);
      const {digits}=HandRig.points(hand);
      // The middle knuckle must follow a continuous arc on the way back.
      if (frame/120>end) for (const d of [1,2,3]) for (const j of [1,2]) {
        assert.ok(length(sub(digits[d].chain[j],previous[d].chain[j]))<.56,alg+' recovery '+frame);
      }
      previous=digits;
    }
  }
}
function checkCurl(step,chain,turn) {
  const [a,b,c]=chain.slice(1).map((p,i)=>unit(sub(p,chain[i])));
  const first=dot(a,b),second=dot(b,c);
  if (turn) {
    assert.ok(first>-.5,step.face+' folded middle joint');
    assert.ok(second>Math.cos(80*Math.PI/180),step.face+' folded end joint');
  }
  // A strongly curled fingertip should keep bending the same way as
  // the middle joint. Near extension the hinge normal is ambiguous.
  const limit=Math.cos((turn ? 35 : 55)*Math.PI/180);
  if (first<limit && second<limit)
    assert.ok(dot(cross(a,b),cross(b,c))>=0,step.face+' fingertip bent backwards');
}
function checkShape(step,rig) {
  const samples=rig.digits.map(({chain},i)=>{
    const points=[];
    let total=0;
    for (let k=1;k<4;k++) {
      total+=length(sub(chain[k],chain[k-1]));
      points.push(mix(chain[k-1],chain[k],.5),chain[k]);
    }
    const nominal=[3.31,3.83,4.11,3.87,3.19][i];
    assert.ok(Math.abs(total/nominal-1)<.14,step.face+' finger length '+i);
    return points;
  });
  for (let i=1;i<5;i++) for (let j=0;j<i;j++) {
    const gap=HandPose.radii[i]+HandPose.radii[j]-.2;
    for (const a of samples[i]) for (const b of samples[j])
      assert.ok(length(sub(a,b))>=gap,step.face+' crossing fingers '+i+' and '+j);
  }
}
function checkGrip(step,frame,angle,shape=false) {
  let touching=0;
  for (const hand of frame.hands) {
    assert.equal(hand.tips.length,5);
    const rig=HandRig.points(hand);
    if (shape) checkShape(step,rig);
    for (const [digit,{chain,radius}] of rig.digits.entries()) {
      if (digit) checkCurl(step,chain,shape);
      const gap=distance(hand.tips[digit],step,angle)-radius;
      assert.ok(gap>=-.012,step.face+' pad penetrates '+gap);
      if (gap<=.09) touching++;
      for (let j=1;j<chain.length;j++) {
        for (const t of [.25,.5,.75]) {
          const d=distance(mix(chain[j-1],chain[j],t),step,angle);
          // The links taper. Allow a little compression at the joints.
          assert.ok(d>=radius-.085,step.face+' finger '+digit+' clearance '+(d-radius));
        }
      }
    }
    for (const {digit,point,normal} of hand.contacts) {
      const offset=sub(hand.tips[digit],point);
      near(length(sub(offset,scale(normal,HandPose.radii[digit]+.04))),0);
      assert.ok(step.layers.includes(Math.round(point[step.axis])));
      near(distance(point,step,angle),0);
    }
  }
  assert.ok(touching>=2,step.face+' released both hands');
}
// A glove can intersect a sticker even if its spherical pad target is
// correct. Check the deformed mesh as well as the joint positions.
function checkGlove(step,frame,tolerance=.06) {
  const limit=1.5-tolerance;
  for (const h of frame.hands) {
    const {xyz}=HandSkin.pose(model,h);
    const closest=h.contacts.map(()=>Infinity);
    const angle=-h.g*Math.PI/2, c=Math.cos(angle), s=Math.sin(angle);
    const ax=step.axis, u=(ax+1)%3, v=(ax+2)%3;
    const ca=Math.cos(frame.angle),sa=Math.sin(frame.angle);
    const p=[0,0,0];
    for (let i=0;i<xyz.length;i+=3) {
      p[0]=h.s*xyz[i]+h.offset[0];
      p[1]=c*xyz[i+1]-s*xyz[i+2]+h.offset[1];
      p[2]=s*xyz[i+1]+c*xyz[i+2]+h.offset[2];
      if (!Number.isFinite(p[0]+p[1]+p[2])) assert.fail('Invalid hand vertex');
      if (Math.abs(p[0])>2.2 || Math.abs(p[1])>2.2 || Math.abs(p[2])>2.2) continue;
      for (let j=0;j<closest.length;j++) {
        const {point,normal}=h.contacts[j], x=p[0]-point[0], y=p[1]-point[1], z=p[2]-point[2];
        if (x*x+y*y+z*z<.16) closest[j]=Math.min(closest[j],x*normal[0]+y*normal[1]+z*normal[2]);
      }
      if (Math.abs(p[ax])>=limit) continue;
      const moving=step.layers.includes(Math.round(p[ax]));
      const a=moving ? ca*p[u]+sa*p[v] : p[u];
      const b=moving ? ca*p[v]-sa*p[u] : p[v];
      if (Math.max(Math.abs(a),Math.abs(b))<limit) assert.fail(step.face+' glove intersects a slab');
    }
    for (const gap of closest) assert.ok(gap<1.5*tolerance,step.face+' hovering fingertip '+gap);
  }
}
function checkLibrary(options) {
  const seen=new Set(), performances=new Set(), transitions=new Set();
  let turns=0;
  const key=s=>s && [s.face,s.angle,s.before,s.side,s.style].join('/');
  for (const alg of options) {
    const steps=plan(alg), moves=Cube.parse(alg);
    assert.equal(steps?.length,moves.length,alg);
    for (const [i,step] of steps.entries()) {
      turns++;
      const geo=Cube.turnGeometry(moves[i]);
      assert.deepEqual([step.axis,step.layers],[geo.axis,geo.layers]);
      near(Math.sin(step.angle),Math.sin(geo.angle));
      near(Math.cos(step.angle),Math.cos(geo.angle));
      if (!seen.has(key(step))) {
        seen.add(key(step));
        let last=0;
        for (let j=0;j<=32;j++) {
          const frame=HandPose.position(step,j/32);
          checkGrip(step,frame,frame.angle);
          if (j%4===0) checkGlove(step,frame);
          assert.ok(Math.abs(frame.angle)>=last-1e-8);
          last=Math.abs(frame.angle);
          if (step.kind==='roll') for (const h of frame.hands) {
            const ref=HandPose.position(step,0).hands[h.s===1 ? 1 : 0];
            for (const [f,tip] of h.tips.entries()) {
              const angle=step.side===0 || h.s===step.side ? frame.angle : 0;
              near(length(sub(tip,HandPose.rotate(ref.tips[f],0,angle))),0);
            }
          }
        }
        near(last,Math.abs(geo.angle));
        if (step.strokes?.length===2) {
          const hand=step.side===1 ? 1 : 0;
          const before=HandPose.position(step,.24), after=HandPose.position(step,.75);
          assert.notEqual(before.hands[hand].active[0],after.hands[hand].active[0]);
          near(Math.abs(HandPose.position(step,.48).angle),Math.PI/2);
        }
      }
      const next=steps[i+1], prevStep=steps[i-1];
      const t0=step.stroke*(step.duration-step.transition)/step.duration;
      const context=[key(step),step.brace,prevStep?.style==='pinch',next?.style==='pinch'].join('/');
      if (!performances.has(context)) {
        performances.add(context);
        for (let j=0;j<=32;j++) {
          const frame=HandPose.sample(steps,i,t0*j/32);
          checkGrip(step,frame,frame.angle,true);
          if (j%4===0) checkGlove(step,frame);
        }
      }
      // A neighbouring pinch changes the index path during a wrist turn.
      // Include that context, the brace and the handover order in the sample.
      const transition=[key(step),key(next),step.brace,next?.brace,
        prevStep?.style==='pinch',steps[i+2]?.style==='pinch',
        step.transfer,step.regrip,next?.transfer].join('/');
      if (transitions.has(transition)) continue;
      transitions.add(transition);
      let prev;
      for (let j=0;j<=32;j++) {
        const frame=HandPose.sample(steps,i,t0+(1-t0)*j/32);
        checkGrip(step,frame,0,true);
        if (prev) frame.hands.forEach((h,k)=>h.tips.forEach((tip,d)=>{
          assert.ok(length(sub(tip,prev.hands[k].tips[d]))<1.1,'Jump during '+transition);
        }));
        prev=frame;
      }
      const start=HandPose.sample(steps,i+1,0);
      start.hands.forEach((h,k)=>h.tips.forEach((tip,d)=>near(length(sub(tip,prev.hands[k].tips[d])),0)));
    }
  }
  console.log('Checked',options.length,'options,',turns,'moves,',seen.size,'grips,',performances.size,'turning poses and',transitions.size,'transitions.');
}
(async()=>{
  triggers();
  adultGrip();
  basicTurns();
  smoothReaches();
  movement();
  const browser=await chromium.launch();
  try {
    const p=await browser.newPage();
    await p.goto(url+'#pll');
    await p.waitForFunction(()=>historyStore.ready);
    const options=await p.evaluate(()=>[...PLL,...OLL,...F2LC,...EOC].flatMap(c=>optionsFor(c)));
    assert.ok(options.length>=376);
    checkLibrary(options);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
