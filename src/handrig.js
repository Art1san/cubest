// All lengths are in cubie widths. The palm follows the forearm for a
// wrist turn. A fingertip can stay on the layer while its knuckle moves to
// make room for the next turn. Poses are deterministic in both directions.
const HandRig = (() => {
  const {add,sub,scale,mix,length,unit,dot,cross,clamp} = HandPose.math;
  const {roll,radii} = HandPose;
  // Share the adult palm calibration between the knuckles and the mesh.
  // Incline the heel down towards the wrist and cup the hand around the side.
  function fit([x,y,z]) {
    const dx=x-3;
    return [2.65+1.15*dx+.02*z-.085*y,
      -.33+1.275*y-.235*z+.085*dx,
      .33+1.14*z+.035*y];
  }
  const roots = [[3.49,.08,2.36],[2.96,1.10,-.067],[3.01,.29,-.17],
    [2.96,-.51,-.06],[2.83,-1.2,.16]].map(fit);
  const bones = [[1.21,1.06,.78],[1.64,1.08,.81],[1.76,1.16,.87],[1.65,1.1,.82],[1.36,.89,.69]]
    .map(links=>links.map(v=>v*1.085));
  // Minimum comfortable clearance from each knuckle to its pad along x.
  const curlRoom=[0,1.85,1.9,1.795,1.48];
  const ease = x => (x=clamp(x),x*x*(3-2*x));

  // Couple the distal joint to the middle one. First solve the angle of curl,
  // then rotate the arc into the plane of the knuckle and contact. A thumb
  // opposes the fingers and gets most of its bend at the base.
  function jointPath(a,d,pole,digit) {
    const distance=length(sub(d,a)),dir=unit(sub(d,a));
    const bent=unit(sub(pole,scale(dir,dot(pole,dir))));
    const [l,m,n]=bones[digit],ratio=digit ? 1.63 : 1.28;
    let lo=0,hi=digit ? 1.94 : 1.21,angle,x,y;
    for (let i=0;i<13;i++) {
      angle=(lo+hi)/2;
      x=l+m*Math.cos(angle)+n*Math.cos(ratio*angle);
      y=m*Math.sin(angle)+n*Math.sin(ratio*angle);
      if (x*x+y*y>distance*distance) lo=angle;
      else hi=angle;
    }
    const k=distance/Math.hypot(x,y), turn=Math.atan2(y,x);
    const link=(len,t)=>add(scale(dir,k*len*Math.cos(t)),scale(bent,k*len*Math.sin(t)));
    const b=add(a,link(l,turn)), c=add(b,link(m,turn-angle));
    return [a,b,c,d];
  }

  // The metacarpals fan out during a reach. Keep the base of the thumb
  // under the palm and yaw into opposition when it needs to reach across.
  function palmFrame(h) {
    const {s,g,offset,tips}=h;
    const thumb=roll(sub(tips[0],offset),-g);
    const yaw=.075+.055*g*g-.235*(1.04-s*thumb[0])+.38*(h.fan || 0)+(h.yaw || 0);
    const pitch=.39*g+(h.pivot || 0);
    const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);
    // Tilt the whole knuckle line outwards at the index. The skin uses
    // this same orthonormal basis, including between moves.
    const f=Math.sin(h.fan || 0),e=Math.cos(h.fan || 0);
    const tilt=([x,y,z])=>[e*x+f*y,e*y-f*x,z];
    const x=tilt([a,b*d,-b*c]), y=tilt([0,c,d]), z=tilt([b,-a*d,a*c]);
    const o=scale(sub([1,0,0],x),2.74);
    const rotate=p=>add(o,add(scale(x,p[0]),add(scale(y,p[1]),scale(z,p[2]))));
    // Swing the knuckles away from a tight curl without losing the pad.
    let open=0;
    for (let i=1;i<=4;i++) {
      const tip=roll(sub(tips[i],offset),-g);
      tip[0]*=s;
      const v=sub(rotate(roots[i]),tip);
      // A pad already reaching up or back needs less lateral clearance.
      open=Math.max(open,curlRoom[i]-v[0]-.33*(v[1]*v[1]+v[2]*v[2]));
    }
    open=Math.min(1.04,open)*.96;
    o[0]+=open; o[2]-=open*.32;
    return {x,y,z,o,rotate,pitch};
  }
  // A fillet on the collision box makes the joint normal change gradually
  // as it passes a sharp edge. The pad itself still uses the exact face.
  function avoid(p,r,slab) {
    const active=slab && Math.abs(Math.sin(2*slab.angle));
    if (!active || active<1e-6) return HandPose.outside(p,r-.021);
    const axis=slab.axis;
    let v=p;
    for (let k=-1;k<=1;k++) {
      if (Math.abs(v[axis]-k)>.5+r) continue;
      const turn=slab?.layers.includes(k) ? slab.angle : 0;
      const u=turn ? HandPose.rotate(v,axis,-turn) : v;
      const q=u.map((x,i)=>i===axis ? k+Math.max(-.5,Math.min(.5,x-k)) : Math.max(-1.34,Math.min(1.34,x)));
      const d=sub(u,q), gap=length(d), grow=r+.16*(1-Math.min(1,Math.abs(d[axis])/(r+.16)));
      if (gap>=grow) continue;
      if (gap<.13) {
        // A deep initial guess can be directly inside. Push along the
        // radius until a smooth surface normal is available.
        const extra=(.13-gap)/.13;
        for (let j=0;j<3;j++) d[j]+=extra*.19*Math.pow(u[j]/1.5,5);
      }
      const safe=add(q,scale(unit(d),grow));
      v=turn ? HandPose.rotate(safe,axis,turn) : safe;
    }
    if (active<.16) return mix(HandPose.outside(p,r-.021),v,ease(active/.16));
    return v;
  }
  function seed(h) {
    const {s,g,offset}=h;
    const palm=palmFrame(h);
    const curl=g-palm.pitch/(Math.PI*.5);
    const local = p=>{
      const [x,y,z]=palm.rotate(p);
      return add(roll([s*x,y,z],g),offset);
    };
    const blend=h.blend;
    const from=blend && seed(blend.a),to=blend && seed(blend.b);
    const digits=h.tips.map((tip,i)=>{
      let root=local(roots[i]);
      const radius=radii[i];
      let pole;
      const guide=h.guide?.[i];
      // Use the palm to guide a free index or middle finger after a pull.
      // Reconstruct the arc from the travelling pad as it passes the back
      // corner. Interpolating the two knuckles independently can invert it.
      const unwind=blend && !blend.a.standingSlice && (
        (blend.a.guide?.[i] && !blend.b.guide?.[i]) ||
        (blend.b.pullDigit && blend.b.guide?.[i] && (!blend.a.guide?.[i] || blend.b.pullDigit===i)));
      if (!i) {
        const dist=length(sub(tip,root));
        // Slide the metacarpal inside the thenar pad as the hand cups.
        root=add(root,scale(unit(sub(tip,root)),Math.min(1.53,Math.max(-.48,dist-3.31))*.91));
        pole=roll([-.01*s,-.32,.61],g);
      } else {
        const outward=roll([0,i===1 ? .33 : i===4 ? -.25 : 0,0],curl);
        const axis=roll([0,s,0],curl);
        pole=add(cross(sub(tip,root),axis),outward);
        // A travelling fingertip curls towards the palm. The hinge plane
        // fans away from the adjacent fingers as it clears the corner.
        if (unwind) pole=mix(blend.a.guide?.[i] || pole,blend.b.guide?.[i] || pole,blend.t);
        if (guide) pole=mix(pole,guide,ease(length(guide)/1.7));
        if (h.slice?.[i]) {
          // Make the ring and middle fingers arch over the *fixed* corner
          // of the outer layer as the middle slice turns underneath.
          const q=unit([0,tip[1],tip[2]]);
          pole=mix(pole,add([s*1.19,-.56,-.38],scale(q,1.9)),h.slice[i]);
        }
      }
      if (i>1 && blend?.a.slice) {
        // Keep the returning ring and middle knuckles apart as their pads
        // move under the cube together.
        const w=Math.sin(Math.PI*blend.t);
        pole[2]+=w*(i===2 ? -.26 : i===3 ? .1 : .12);
        pole[0]-=w*s*.02;
      }
      const chain=jointPath(root,tip,pole,i);
      if (i && blend && !unwind && !blend.a.slice?.[i] &&
          (blend.a.guide?.[i] || blend.b.guide?.[i] || blend.b.slice?.[i])) {
        // Interpolate knuckle positions in the frame of the palm. A pole
        // alone is ambiguous when the palm flips over on a long transfer.
        const {a,b,t}=blend;
        for (let k=1;k<3;k++) {
          const x=roll(from.digits[i].chain[k],-a.g),y=roll(to.digits[i].chain[k],-b.g);
          const p=mix(x,y,t);
          const free=clamp(length(sub(x,y))/2.87);
          const air=free*free*Math.sin(Math.PI*t);
          // Keep the index and middle close as they return in tandem.
          const pair=a.guide?.[1] && a.guide?.[2];
          p[0]+=s*air*(a.standingSlice ? 1.21 : pair ? .4 : .71);
          if (!b.slice?.[i]) p[1]+=air*(i<3 ? 1 : -1)*(a.standingSlice ? 1.41 : k===2 ? .47 : pair ? .52 : 1.14);
          // Pass through a relaxed curl between distant grips, so the
          // middle joint cannot fold to the wrong side of the fingertip.
          // After S, lift the index over the corner before changing its
          // bend plane. Otherwise it can snap around during S U.
          const turn=a.standingSlice ? ease((t-.55)/.25) : ease(Math.abs(a.g-b.g));
          const relax=turn*Math.sin(Math.PI*t)**2;
          chain[k]=mix(roll(p,g),chain[k],relax*(a.standingSlice || i===2 ? 1 : .43));
        }
        // The two joints curl in the same plane. Refit the interpolated
        // path to that plane instead of letting the last link fold back.
        const [,first,second]=chain;
        const axis=unit(sub(tip,root));
        const v=add(sub(first,root),scale(sub(second,tip),.8));
        const bend=sub(v,scale(axis,dot(v,axis)));
        const weight=ease(length(bend)/.67)*Math.sin(Math.PI*blend.t);
        const soft=jointPath(root,tip,bend,i);
        chain[1]=mix(first,soft[1],weight);
        chain[2]=mix(second,soft[2],weight);
      }
      return {chain,radius,active:h.active.includes(i)};
    });
    return {digits,palm};
  }
  // Treat each link as a short capsule, with soft pads at its ends. On a
  // double flick, the first digit must make room for the following one.
  // Move the free knuckles only. Every contact point stays on its sticker.
  function separate(a,b) {
    const reach=.97*(a.radius+b.radius),x=a.chain,y=b.chain;
    for (let j=1;j<=6;j++) {
      const m=(j-1)>>1,f=j*.5-m;
      for (let k=1;k<=6;k++) {
        if (j===6 && k===6) continue;
        const n=(k-1)>>1,g=k*.5-n;
        let u=x[m][0]*(1-f)+x[m+1][0]*f-y[n][0]*(1-g)-y[n+1][0]*g;
        let v=x[m][1]*(1-f)+x[m+1][1]*f-y[n][1]*(1-g)-y[n+1][1]*g;
        let w=x[m][2]*(1-f)+x[m+1][2]*f-y[n][2]*(1-g)-y[n+1][2]*g;
        const d=u*u+v*v+w*w;
        if (d>=reach*reach) continue;
        const gap=Math.sqrt(d);
        const t=(j===6 || k===6 ? .9 : .52)*(reach-gap)/Math.max(.12,gap);
        const delta=[u*t,v*t,w*t];
        if (m>0) x[m]=add(x[m],scale(delta,1-f));
        if (m<2 && f) x[m+1]=add(x[m+1],scale(delta,f));
        if (n>0) y[n]=sub(y[n],scale(delta,1-g));
        if (n<2 && g) y[n+1]=sub(y[n+1],scale(delta,g));
      }
    }
  }
  function points(h) {
    const rig=seed(h);
    // Alternate bone lengths, neighbouring fingers and cube clearance.
    const {digits}=rig;
    for (let pass=0;pass<7;pass++) {
      if (pass) for (let i=2;i<5;i++) separate(digits[i-1],digits[i]);
      digits.forEach(({chain,radius},i)=>{
        const sizes=bones[i];
        if (pass) for (const k of [1,3,2]) {
          const v=sub(chain[k],chain[k-1]);
          const len=length(v),q=scale(v,(1-sizes[k-1]/(len||1))*(k===2 ? .48 : .88));
          if (k!==3) chain[k]=sub(chain[k],q);
          if (k!==1) chain[k-1]=add(chain[k-1],q);
        }
        for (let k=1;k<3;k++) chain[k]=avoid(chain[k],radius+.07,h.slab);
        for (let k=1;k<=3;k++) {
          const p=mix(chain[k-1],chain[k],.5);
          const q=avoid(p,radius+.059,h.slab);
          if (q===p) continue;
          const d=scale(sub(q,p),k===2 ? 1 : 1.92);
          if (k>1) chain[k-1]=add(chain[k-1],d);
          if (k<3) chain[k]=add(chain[k],d);
        }
      });
    }
    digits.forEach(({chain,radius})=>{
      for (let k=1;k<=3;k++) for (const t of [.25,.75]) {
        const p=mix(chain[k-1],chain[k],t);
        const q=HandPose.clearance(p,radius-.008,h.slab);
        if (q===p) continue;
        const d=sub(q,p);
        if (k>1) chain[k-1]=add(chain[k-1],scale(d,k===3 ? 1/(1-t) : 1));
        if (k<3) chain[k]=add(chain[k],scale(d,k===1 ? 1/t : 1));
      }
    });
    return rig;
  }
  return {points,fit};
})();
if (typeof module !== 'undefined') module.exports = HandRig;
