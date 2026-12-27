// Kinematics for the walkthrough. Positions are in cubie widths in the same
// right-handed frame as Cube. No screen-space points are used for the grip.
const HandPose = (() => {
  const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const scale = (a,k) => [a[0]*k,a[1]*k,a[2]*k];
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const length = v => Math.sqrt(dot(v,v));
  const unit = v => scale(v,1/(length(v)||1));
  const clamp = t => Math.max(0,Math.min(1,t));
  const mix = (a,b,t) => add(scale(a,1-t),scale(b,t));
  const smooth = t => (t=clamp(t), t*t*(3-2*t));
  // Minimum-jerk reaches stop without a sudden change of acceleration.
  const reach = t => (t=clamp(t),t*t*t*(10+t*(6*t-15)));
  // Ease into a reach, use the middle of the movement to cover distance
  // and slow down at the new grip. Avoid a late sprint back to the cube.
  function travel(x) {
    const t=clamp(x),r=.27;
    if (t<r) return t*t/(2*r*(1-r));
    if (t>1-r) return 1-(1-t)*(1-t)/(2*r*(1-r));
    return (t-r*.5)/(1-r);
  }
  const impulse = t => (t=clamp(t),smooth(t+.51*t*t*(1-t)));
  const quarter = Math.PI / 2;
  // Pad centres rest just beyond the sticker. Use the same offset for a
  // loaded finger, a resting grip and the start of its on-screen trace.
  const cushion = .04;
  const radii = [.49,.415,.433,.401,.34];
  const depth = radii.map(r=>1.5+cushion+r);
  const thumbPoint = (s,wide) => [s*(wide ? .52 : 1.04),wide ? 0 : -.29,depth[0]];
  const indexPoint = s => [s*1.04,.895,-depth[1]];
  function rotate([x,y,z],axis,a) {
    const c=Math.cos(a),s=Math.sin(a);
    if (axis===0) return [x,c*y-s*z,s*y+c*z];
    if (axis===1) return [c*x+s*z,y,c*z-s*x];
    return [c*x-s*y,s*x+c*y,z];
  }
  const roll = (p,g) => rotate(p,0,-quarter*g);
  const pad = (i,p,n) => add(p,scale(n,radii[i]+cushion));
  function grip(s,g,wide) {
    const tips = [thumbPoint(s,wide),indexPoint(s),[s*(wide ? .12 : 1.04),.03,-depth[2]],
      [s*1.15,-.845,-depth[3]],[s*1.65,-1.86,-1.32]].map(p=>roll(p,g));
    return {s,g,tips,active:[],offset:[0,0,0],contacts:[]};
  }
  // In the supporting grip, bring the thumb towards the centre and
  // open the palm so the middle and ring fingers wrap around the back.
  function support(h) {
    const s=h.s;
    h.lowGrip=true;
    h.offset=[s*1.02,-1.46,-.22];
    h.fan=.19;
    h.pivot=.108;
    h.yaw=.225;
    h.tips[0]=[s*.574,-.535,depth[0]];
    h.tips[1]=[s*1.06,.936,-depth[1]];
    h.tips[2]=[s*.635,-.05,-depth[2]];
    h.tips[3]=[s*.79,-.96,-depth[3]];
    h.tips[4]=[s*1.17,-1.735,-1.827];
  }
  // The palm comes up from below the cube. Keep the wrist to the side
  // while the opposed pads travel on the turning layer. Offsets are in
  // cubie widths and the three local palm angles are in radians.
  function wristGrip(h) {
    const {s,g}=h, curl=smooth(Math.abs(g));
    const high=g>0;
    h.lowGrip=!g;
    h.offset=mix([s*1.04,-1.34,-.15],high ? [s*1.16,-.37,-.19] : [s*.90,-.36,.12],curl);
    h.yaw=.15+(high ? .05 : .055)*curl;
    h.fan=.19*(1-curl)+(high ? -.23 : .1)*curl;
    h.pivot=.106*(1-curl)+(high ? .025 : .012)*g;
  }
  // Share the entry and exit poses of a pinch with the adjacent R/L
  // turns so preparation and release follow the same wrist path.
  function pinchGrip(h,z,w=1) {
    const end=[h.s*(1.01-.35*z+.15*Math.sin(Math.PI*z)),-.18,.876*z-.116];
    h.offset=mix(h.offset,end,w);
    h.fan=(h.fan || 0)*(1-w)-.143*w;
    h.yaw=(h.yaw || 0)*(1-w)+.035*w;
    h.pivot=(h.pivot || 0)*(1-w)+.39*w;
  }
  // Free fingers follow the hand without being clamped to the moving face.
  function follow(h) {
    const {s,g,tips,slab}=h;
    const w=smooth(Math.abs(g)), arc=4*w*(1-w);
    const release=(i,p,f=w)=>{
      const end=mix(tips[i],p,f);
      end[0]+=s*arc*(i===1 ? .12 : .32);
      if (i!==4 || g<0) end[2]-=.58*arc;
      tips[i]=clearance(end,radii[i]+.04,slab);
    };
    if (g>0) {
      // Leave the index near the back for the next flick.
      release(1,[s*(1.04+.14*w),.895-1.44*w,-depth[1]],1);
      release(4,roll([s*1.32,-1.665,-1.85],g));
      h.pivot+=.043*arc;
      h.offset[0]+=s*.24*arc;
      h.offset[1]-=.11*arc;
    } else if (g<0) {
      // The last two fingers trail the pair on the upper edge.
      release(3,[s*1.15,.49,-1.965]);
      release(4,[s*1.26,-.43,-1.901]);
    }
  }
  // Return to the relaxed grip when the last move finishes.
  function home(s,g) {
    const h=grip(s,g,false);
    if (!g) support(h);
    else { wristGrip(h); follow(h); }
    return h;
  }
  // Clear stationary fingers from the turning layer. The other fingers and the
  // opposite hand continue to brace the fixed layers.
  function prepare(h,step) {
    const {s,g,tips:t} = h, {face,side,wide} = step;
    const acting = side === s;
    if (g) { wristGrip(h); follow(h); }
    if (step.brace===s) {
      // The thumb and index keep their M grip while the opposite
      // hand turns U. The free fingers settle against the back.
      h.offset=[s*.88,-1.40,-.21]; h.fan=.18; h.yaw=.15; h.pivot=.085;
      t[0]=[s*1.04,-.31,depth[0]];
      t[1]=[s*1.15,.25,-depth[1]];
      t[2]=[s*1.07,-.6,-2.01];
      t[3]=[s*1.23,-1.42,-2.02];
      t[4]=[s*1.63,-2.26,-1.6];
      return;
    }
    if (step.axis === 1 && !wide) {
      if (face === 'U') {
        if (acting && step.style==='push') {
          h.g=-.18;
          t[0]=[s*.71,-.1,depth[0]];
          t[3]=[s*1.28,-.8,-2.18];
          t[4]=[s*1.4,-1.95,-1.42];
        }
        if (!g) {
          if (!acting) support(h);
          else if (step.style!=='push') {
            t[0]=[s*.79,-.34,depth[0]];
            if (!step.twice) t[2]=[s*1.26,.02,-depth[2]];
            t[3]=[s*1.23,-.94,-depth[3]];
            t[4]=[s*1.34,-1.81,-.94];
          }
          // The resting index clears the turning upper layer.
          t[1]=[s*1.31,.87,-2.24];
        }
        if (g===1) t[0]=[s*1.06,2.105,.22];
        if (g===-1) { t[1]=[s*1.28,2.09,1.02]; t[3]=[s*1.17,.48,-2.2]; }
      } else {
        if (!g) {
          h.offset=[s*.96,-.91,-.185]; h.fan=.16; h.yaw=.105; h.pivot=.046;
          t[0]=[s*.76,-.025,depth[0]];
          t[3]=[s*1.48,-1.02,-2.21];
          t[4]=acting ? [s*1.71,-2.84,-.32] : [s*1.73,-1.92,-2.1];
        }
        if (g===-1) t[0]=[s*1.04,-2.1,-.02];
        if (g===1) { t[1]=[s*1.4,-2.13,-1.08]; t[2]=[s*1.37,-2.21,-.08]; t[3]=[s*1.38,-2.09,.95];t[4]=[s*1.67,-1.73,1.78]; }
        if (acting && step.twice) t[2]=[s*1.02,.12,-depth[2]];
      }
    } else if (step.axis === 1) {
      const y=face==='u' ? 1 : -1, support=y>0 ? 3 : 1;
      h.offset=[s*.67,-.64,-.12]; h.fan=.13;
      t[0]=[s*.99,-y*1.1,depth[0]];
      t[support]=[s*(acting && y>0 ? 1.26 : 1),-y,-depth[support]];
      t[y>0 ? 1 : 3]=[s*1.59,y*1.21,-2.22];
      t[2]=[s*1.63,0,-2.18];
      if (y<0) t[4]=[s*2.06,-2.28,.52];
    } else if (face==='F' || face==='f') {
      if (acting && step.style==='thumb') {
        // Reach up from below with the thumb. Keep all four
        // fingers behind the cube, clear of the rotating front corner.
        h.g=-.45;
        h.lowGrip=true;
        h.fan=.19;
        t[1]=[s*1.09,1.35,-depth[1]];
        t[2]=[s*1.21,.48,-depth[2]];
        t[3]=[s*1.18,-.41,-depth[3]];
        t[4]=[s*1.4,-1.19,-depth[4]];
      } else if (wide && !acting) {
        // Pinch the stationary back layer vertically.
        h.g=-.95;
        h.offset=[0,-.23,-.46];
        t[0]=[s*1.17,-depth[0],-1.04];
        t[1]=[s*.73,1.89,-.91];
        t[2]=[s*.91,1.04,-1.91];
        t[3]=[s*1.11,.08,-depth[3]];
        t[4]=[s*1.31,-.82,-1.83];
      } else if (!g) {
        if (acting) {
          h.g=wide || step.twice ? -.94 : -.73;
          h.fan=.11;
          t[0]=wide ? [s*1.25,-depth[0],-.98] : [s*1.12,-depth[0],-.08];
          t[2]=[s*1.15,1.02,-depth[2]];
          t[3]=[s*1.14,.11,-depth[3]];
          t[4]=[s*1.32,-.67,-1.8];
        } else {
          support(h);
          t[0]=[s*.13,0,depth[0]];
        }
      } else if (g===-1) {
        t[1]=[s*1.18,2.18,1.44];
        t[0]=[s*1.05,-depth[0],-.36];
      }
      else if (g===1) { t[3]=[s*1.24,-2.21,1.45];t[4]=[s*1.72,-1.5,1.81]; }
    } else if (face==='B') {
      if (!g) {
        h.g=.66;
        h.offset=[s*.65,-.42,.37]; h.fan=-.1;
        t[0]=[s*1.13,depth[0],.61];
        t[1]=[s*1.64,-1.82,-1.99];
        t[2]=[s*1.15,-1.9,.02];
        t[3]=[s*1.12,-1.9,.85];
        t[4]=[s*1.58,-1.12,2.06];
      }
    } else if (face==='S') {
      if (!g) {
        if (acting) h.g=-.54; else wristGrip(h);
        t[4]=[s*1.52,-2.02,-.87];
      }
      else t[2]=[s*1.65,-g*2.23,-.08];
    } else if (face==='M' && !acting && !g) {
      wristGrip(h);
      t[4]=[s*1.31,-1.755,-1.83];
    } else if (face==='M' && acting) {
      h.offset=[s*.24,-.65,-.083]; h.fan=.121; h.yaw=.055; h.pivot=.03;
      t[1]=[s*1.15,.25,-depth[1]];
      t[2]=[s*1.23,-.62,-1.95];
      t[0]=[s*1.04,-.31,depth[0]];
      h.slice=[0,0,step.twice ? 1 : 0,1];
      t[4]=[s*.97,-2.29,-1.72];
      if (step.twice) t[2]=[s*1.12,-.64,-1.95];
    }
  }

  function position(step,t) {
    const {kind,side,before,wide,angle,axis,twice} = step;
    const hands = [-1,1].map((s,k)=>grip(s,before[k],kind==='roll' && s===side && wide));
    const active = hands[side===1 ? 1 : 0];
    let u = kind==='flick' ? impulse((t-.049)/.882) : smooth((t-.022)/.959);
    let beat=0, moving=angle*u;
    if (kind==='roll') {
      for (const h of hands) if (!side || h.s===side) {
        h.g += step.delta*u;
        h.tips=h.tips.map(p=>rotate(p,axis,moving));
        h.active=[0,2];
        for (const digit of h.active) {
          const normal=roll([0,0,digit ? -1 : 1],h.g);
          const point=sub(h.tips[digit],scale(normal,depth[digit]-1.5));
          h.contacts.push({digit,normal,point});
        }
        h.wrist=true;
        wristGrip(h);
        if (wide) { h.offset[0]-=h.s*.52; h.offset[1]+=.31; }
      } else if (!h.g && !wide) support(h);
      else { wristGrip(h); follow(h); }
    } else if (kind==='yaw') {
      for (const h of hands) {
        const s=h.s, z=s*Math.sign(angle);
        h.tips = [rotate([s,-depth[0],z],axis,moving),rotate([s,depth[1],z],axis,moving),
          [s*2.37,1.41,-.77],[s*2.51,.65,-.97],[s*2.47,-.12,-.97]];
        h.g=-.63;
        h.active=[0,1];
        h.offset=[s*.22,.22,z*(.5-u)*.66];
      }
    } else {
      for (const h of hands) prepare(h,step);
      const {strokes} = step;
      if (twice) {
        beat = t<.48 ? 0 : 1;
        u = impulse((t-(beat ? .54 : .045))/.40);
        moving = (beat+u)*angle/2;
      }
      const spin = angle/strokes.length;
      // One finger releases before the second pad takes over, on the new
      // corner. A 180-degree sweep by the first finger is not a double flick.
      for (let j=0;j<strokes.length;j++) for (const {digit,point,normal} of strokes[j]) {
        const a=(j===beat ? u : j<beat ? 1 : 0)*spin;
        const n = rotate(normal,axis,a), q = rotate(point,axis,a);
        let goal = pad(digit,q,n);
        if (twice && j===1 && t<.54) {
          const k=smooth((.54-t)/.32);
          const rest = step.face==='M' ? [side*.81,-.49,-2.08] :
            step.face==='D' ? [side*1.42,-.51,-2.33] :
            step.face==='F' ? [side*1.26,2.05,.08] : [side*1.32,point[1]*.23,-2.35];
          goal=mix(goal,rest,k);
        }
        if (twice && j===0 && t>.445) {
          const k=smooth((t-.445)/.28);
          const rest = step.face==='M' ? [side*.96,-3.02,1.41-.67*reach((t-.74)/.26)] :
            step.face==='D' ? [side*1.69,-2.76,.35] :
            step.face==='F' ? [side*2.2,-.86,1.86] : [side*1.81,1.98,.95-1.39*reach((t-.69)/.31)];
          goal=mix(goal,rest,k);
        }
        active.tips[digit]=goal;
        if (j===beat) {
          active.active.push(digit);
          if (!twice || t<=.445 || t>=.54) active.contacts.push({digit,point:q,normal:n});
        }
      }
      const sweep = moving/angle;
      if (step.face!=='M') {
        active.guide=[];
        for (const stroke of strokes) for (const {digit} of stroke) {
          if (!digit) continue;
          const x=active.tips[digit][0]*side;
          const outward=smooth((x-1.1)/1.02);
          const spread=.54+outward*.96;
          const edge=side*(.95+outward*.47);
          if (axis===1) {
            const up=step.face.toUpperCase()==='U' ? 1 : -1;
            const push=step.style==='push';
            if (step.face==='U' && !push) {
              // The pulling index curls around the back corner in a shallow
              // arc. On a double flick only lift it clear of the middle pad.
              const rise=digit===2 ? .03 : (twice ? .38 : .2)+.06*outward;
              active.guide[digit]=[edge,rise,-1.87];
            } else if (push) {
              // Keep the index in front of the corner during a push.
              active.guide[digit]=[side*1.18,.57,1.98];
            } else {
              const fan=wide && digit===2 ? .16 : twice && digit===2 ? spread*.39 : spread;
              active.guide[digit]=[edge,up*fan,-1.59+outward*.67];
            }
          } else if (step.face==='S') {
            // Reach behind the thumb without flipping the hinge mid-turn.
            active.guide[digit]=[side*2.1,1.4,1.25];
          } else {
            const back=step.face==='B';
            active.guide[digit]=[edge,1.97+.29*outward,(back ? -1 : 1)*spread];
          }
        }
      }
      if (axis===1) {
        const top=step.face.toUpperCase()==='U' ? 1 : -1;
        const z=step.style==='push' ? 1-sweep : sweep;
        if (step.style==='pinch') {
          pinchGrip(active,z);
          active.tips[0]=rotate([side*.99,depth[0],-.42],axis,moving);
        } else if (step.face==='U' && (step.style==='pull' || twice)) {
          // Keep the palm beside the cube while the rear fingers brace it.
          active.offset=[side*(1.02+.19*Math.sin(Math.PI*z)-.22*z),-1.27+.61*z,.61*z-.06];
          active.lowGrip=true;
          active.fan=.18-.12*z;
          active.pivot=.094;
          active.yaw=.13*(1-z);
          active.pullDigit=twice ? 2 : 1;
        } else if (step.style==='push') {
          // Reach from a low palm. A high wrist folds the index back
          // onto the knuckle before the push even starts.
          active.offset=[side*(1.14+.43*Math.sin(Math.PI*z)),-1.26+.27*z,.49*z-.19];
          active.lowGrip=true;
          active.fan=.185;
          active.pivot=.085;
          active.yaw=.13;
        } else {
          const forward=wide ? 1.08 : top<0 ? .62 : .83;
          active.offset=[side*(.22+.45*Math.sin(Math.PI*z)+(wide && top>0 ? .15 : .2)*z),top*.1,forward*z];
        }
        if (wide) active.pivot=.47*top*z;
        if (top<0 && !active.g) {
          active.offset[0]+=side*(wide ? .42 : .24);
          active.offset[1]-=wide ? .76 : .51;
          if (!wide) { active.fan=.11; active.pivot=.02; }
        }
        if (top<0 && !twice) active.guide[4]=[side*.81,-2.22,-.63];
      } else if (step.face==='S') {
        active.standingSlice=true;
        active.offset=[side*(.31+.35*Math.sin(Math.PI*sweep)),.33-.23*sweep,-.68];
      } else if (step.face==='M') {
        active.offset[1]-=.23*Math.sin(Math.PI*sweep);
        // The little finger follows the ring around the bottom edge.
        // Curl it in towards the ring before clearing the second flick.
        const trail=smooth((step.angle>0 ? 1-sweep : sweep)*(twice ? 2.7 : 1.35));
        active.tips[4]=mix(active.tips[4],[side*1.75,-3.84,-.36],trail);
        active.tips[4][0]-=side*2.52*trail*(1-trail);
      } else if (step.face==='F' || step.face==='f') {
        if (step.style==='thumb') {
          active.g+=.35*sweep;
          active.offset=[side*(.87+.18*Math.sin(Math.PI*sweep)),-.69+.29*sweep,-.235];
        } else active.offset=[side*(.61+.25*Math.sin(Math.PI*sweep)+.12*sweep),-.14-.39*sweep,wide ? -.18 : .13];
      }
    }
    const slab={axis,angle:moving,layers:step.layers};
    for (const h of hands) {
      h.slab=slab;
      // A rotating corner needs the most clearance halfway through a turn.
      // Ease the palm away while keeping its bracing pads in place.
      if (axis!==0 && h.s!==side) {
        const room=axis===1 ? .115 : h.g ? .11 : .22;
        h.offset[0]+=h.s*room*Math.sin(2*moving)**2;
      }
      h.tips=h.tips.map((p,i)=>h.active.includes(i) ? p : clearance(p,radii[i]+.035,slab));
    }
    const origin=step.strokes?.[beat][0];
    let trace=origin ? {start:pad(origin.digit,origin.point,origin.normal),tip:active.tips[origin.digit],
      axis,turn:angle/step.strokes.length,u} : null;
    if (kind==='roll' && side) {
      // Place the ring between the joint centre and the pressing skin.
      const start=roll(sub(thumbPoint(side,wide),[0,0,.19]),before[side>0 ? 1 : 0]);
      trace={start,axis,turn:angle,u};
    }
    return {hands,angle:moving,beat,trace,slice:step.face==='M'};
  }

  // Use the surface of a rounded box to lift a free digit on its way to
  // the next contact. The wrist turns about the cube, never through it.
  function clearance(p,r,slab) {
    if (!slab || Math.abs(slab.angle%quarter)<.00001) return outside(p,r);
    const {axis,angle,layers}=slab;
    let v=p;
    for (let k=-1;k<=1;k++) {
      const turned=layers.includes(k);
      const u=turned ? rotate(v,axis,-angle) : v;
      const q=u.map((x,i)=>i===axis ? k+Math.max(-.5,Math.min(.5,x-k)) : Math.max(-1.5,Math.min(1.5,x)));
      const d=sub(u,q), gap=length(d);
      if (gap>=r || gap<.00001) continue;
      const safe=add(q,scale(d,r/gap));
      v=turned ? rotate(safe,axis,angle) : safe;
    }
    return v;
  }
  function outside(p,r) {
    const q=p.map(v=>Math.max(-1.5,Math.min(1.5,v)));
    const d=sub(p,q), l=length(d);
    if (l>=r) return p;
    if (l>.001) return add(q,scale(d,r/l));
    const m=Math.max(...p.map(Math.abs)), k=p.findIndex(x=>Math.abs(x)===m);
    q[k]=(p[k]<0 ? -1 : 1)*(1.5+r);
    return q;
  }
  // Interpolate around a rounded cube. Projection along the radius is
  // continuous across the bisector of two faces, unlike snapping a pad to
  // whichever face happens to be closer midway through a long reach.
  function around(p,r) {
    const gap=k=>Math.hypot(...p.map(x=>Math.max(0,Math.abs(x)*k-1.5)));
    if (gap(1)>=r) return p;
    let lo=1, hi=(1.5+r)/Math.max(.001,...p.map(Math.abs));
    for (let j=0;j<11;j++) {
      const mid=(lo+hi)/2;
      if (gap(mid)<r) lo=mid; else hi=mid;
    }
    return scale(p,hi);
  }
  function transition(from,to,k,order) {
    const hands=from.hands.map((a,index)=>{
      const b=to.hands[index], j=order.indexOf(a.s);
      const phase=clamp(j<0 ? k : k*order.length-j);
      const t=travel(phase);
      if (!t || t===1) return {...(t ? b : a),active:[],contacts:[]};
      const g=a.g+(b.g-a.g)*t;
      const lift=.26*Math.sin(Math.PI*t);
      let open=0;
      const tips=a.tips.map((v,i)=>{
        const end=b.tips[i];
        const distance=length(sub(v,end));
        if (distance<.001) return v;
        // Release the travelling pad first. The grip follows from index to
        // little finger with a short delay. Pads on the same face can slide.
        const lead=a.active.includes(i), lag=lead ? 0 : [.055,.028,.079,.12,.15][i];
        // Start opening the little finger early so the ring can swing under.
        const drop=i===4 && b.slice?.[3] && b.tips[3][2]>0;
        const u=drop ? travel(phase/.78) : travel((phase-.61*lag)/.9085);
        const p=roll(mix(roll(v,-a.g),roll(end,-b.g),u),a.g+(b.g-a.g)*u);
        const air=Math.sin(Math.PI*u)*clamp((distance-.52)/1.88);
        // Open the palm to give a returning finger space to uncurl.
        if (i && !a.slice && !b.slice && (lead || b.active.includes(i))) open=Math.max(open,air);
        if (drop) {
          p[0]+=a.s*.2*air;
          p[1]-=.8*Math.sin(Math.PI*u);
        }
        // Uncurl the middle finger underneath the returning index after U2.
        if (i===2 && a.guide?.[1] && a.guide[2] && !a.g && !b.g) p[1]-=.55*air;
        // Approach a forward M push from below the cube.
        if (b.slice?.[i] && end[2]>0) p[1]-=.46*air;
        else p[0]+=a.s*air*(lead ? .54 : .32);
        // Return from below the cube in separate arcs. The middle finger
        // leads and the ring stays below it until both clear the corner.
        if (i>1 && a.slice && (a.slice[i] || i===4)) {
          p[0]+=a.s*(i===3 ? -.73 : i===4 ? .32 : -.55)*air;
          p[1]-=(i===2 ? .33 : i===3 ? .48 : .81)*Math.sin(Math.PI*u);
        }
        return around(p,radii[i]+.037+air*(lead ? .29 : .19));
      });
      // Fan the free fingers on the return stroke, especially after M2.
      for (let i=1;i<tips.length;i++) for (let j=0;j<i;j++) {
        const delta=sub(tips[i],tips[j]), gap=length(delta);
        const space=(radii[i]+radii[j]-.015-gap)*Math.sin(t*Math.PI);
        if (space>.0001) tips[i]=around(add(tips[i],scale(unit(delta),space)),radii[i]+.04);
      }
      // Keep the returning fingers clear of the lower corner as the
      // palm settles into a low grip after an underhand or slice move.
      const rise=b.lowGrip ? (a.slice ? .335 : .49*clamp(-a.g)) : 0;
      const offset=add(mix(a.offset,b.offset,t),[
        a.s*(.36*open+(j<0 ? 0 : lift*.63)),rise*Math.sin(Math.PI*t),0
      ]);
      const changing=order[Math.min(order.length-1,Math.floor(k*order.length))];
      return {s:a.s,g,tips,active:changing ? changing===a.s ? [0] : [] : a.active,
        wrist:changing ? changing===a.s : a.wrist,
        slice:tips.map((_,i)=>(a.slice?.[i] || 0)*(1-t)+(b.slice?.[i] || 0)*t),
        blend:{a,b,t},
        yaw:(a.yaw || 0)*(1-t)+(b.yaw || 0)*t,
        fan:(a.fan || 0)*(1-t)+(b.fan || 0)*t,
        pivot:(a.pivot || 0)*(1-t)+(b.pivot || 0)*t,
        contacts:[],offset};
    });
    return {...from,hands,trace:null};
  }
  // The index is free during a side turn. Let it travel around the corner
  // while the thumb and middle finger hold the turning layer. A pinch can
  // start as R finishes, without forcing the index under the cube and back.
  function perform(plan,i,t) {
    const step=plan[i],next=plan[i+1],prev=plan[i-1];
    const pose=position(step,t);
    const side=step.side;
    if (step.kind==='roll') {
      for (const h of pose.hands) if (h.wrist) follow(h);
    }
    if (!side || step.kind!=='roll' || step.twice || step.wide) return pose;
    const hand=pose.hands[side>0 ? 1 : 0];
    const lift=prev?.style==='pinch' && prev.side===side && !step.regrip.length;
    const ready=next?.face==='U' && next.style==='pinch' && next.side===side && !next.regrip.length;
    if (!ready && !lift) return pose;
    const u=lift ? reach((t-.04)/.87) : reach(t/.98);
    const move=lift ? 1-u : u;
    const arch=4*u*(1-u);
    const start=indexPoint(side),end=[side*1.04,1,-depth[1]];
    const tip=lift ? mix([side*(depth[1]+.195),1.115,.60],start,u) : mix(start,end,u);
    tip[0]+=side*arch*(lift ? .42 : .19);
    tip[1]+=arch*(lift ? .36 : .16);
    // On release the index first moves sideways, then sweeps behind the
    // rising corner. Bias the rearward clearance towards the end of the reach.
    tip[2]-=arch*(lift ? .47+1.28*u*u*u : .42);
    hand.tips[1]=clearance(tip,radii[1]+.038,hand.slab);
    pinchGrip(hand,lift ? 1 : 0,move);
    if (move) hand.guide=[null,scale(lift ? [side*1.45,.43,-1.75] : [side*.95,.2,-1.87],move)];
    return pose;
  }
  // Small counter-rotation of the object in the supporting hand. This
  // follows the load, including both impulses of a double, and returns
  // to exactly zero. Manual scrubbing yields the same motion as playback.
  function loadGrip(step,pose,t) {
    const roll=step.kind==='roll', double=step.strokes?.length===2;
    const phase=double ? t<.48 ? t/.48 : (t-.48)/.52 : t;
    const load=Math.sin(Math.PI*phase)**2;
    const push=load*Math.cos(Math.PI*(phase-.29)), sign=Math.sign(step.angle);
    const amount=roll ? 3.45 : double ? 1.46 : 2.04;
    const lean=[0,0,0];
    lean[step.axis]=-sign*push*amount;
    lean[(step.axis+2)%3]=step.side*load*(roll ? 1.21 : .74);
    lean[(step.axis+1)%3]=-.72*load;
    pose.lean=lean;
    for (const h of pose.hands) {
      const own=!step.side || h.s===step.side;
      // The palm takes up slack without sliding the bracing pads.
      const take=own ? .064 : .048;
      h.offset=add(h.offset,[-h.s*take*load,.044*push,own ? -.06*load : .041*push]);
      h.pivot=(h.pivot || 0)+(own ? -.042 : .027)*push;
      h.pressure=load*(own ? 1 : .58);
    }
    return pose;
  }
  function sample(plan,i,f,repeat=false) {
    const step=plan[i], next=plan[i+1];
    if (!step) return {hands:plan.at(-1).after.map((g,i)=>home(i===0 ? -1 : 1,g)),angle:0,beat:0,complete:true};
    const run=step.duration-step.transition;
    const time=clamp(f)*(repeat ? run : step.duration);
    const end=run*(repeat ? .90 : step.stroke);
    const pose=perform(plan,i,Math.min(1,time/end));
    if (time>end && !repeat) {
      const target=next ? perform(plan,i+1,0) : {hands:step.after.map((g,j)=>home(j ? 1 : -1,g))};
      const k=(time-end)/(step.duration-end);
      const rest=transition(pose,target,k,step.transfer);
      const changing=step.transfer[Math.min(step.transfer.length-1,Math.floor(k*step.transfer.length))];
      if (next?.regrip.includes(changing)) rest.regrip=changing;
      else if (changing) rest.transfer=changing;
      return rest;
    }
    return loadGrip(step,pose,Math.min(1,time/end));
  }
  return {sample,position,home,radii,roll,rotate,outside,clearance,math:{add,sub,scale,mix,length,unit,dot,cross,clamp}};
})();
if (typeof module !== 'undefined') module.exports = HandPose;
