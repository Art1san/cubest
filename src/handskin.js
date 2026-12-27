// One continuous glove over the palm, fingers, thumb and wrist. The left hand is
// reflected after posing, so grip, skin weights and thumb opposition all mirror.
// Bind coordinates below are fitted to the centres of the pads on the CC0
// Godot XR Tools hand (Miodrag Sejic). See tools/pack-hand.cjs for the asset.
const HandSkin = (() => {
  const {sub,add,unit,scale,length,cross,dot,clamp,mix}=HandPose.math;
  // Millimetres in the mesh's rest pose. The fourth point on each digit is
  // the centre of its pad.
  const rest=[
    [[-14,19,-2],[-12,48,-35],[-20,71,-69],[-25.7,81,-86]],
    [[15,25,-80],[18.6,32,-115],[14.2,37,-144],[9.6,40.3,-164]],
    [[13,0,-81],[16,-3,-124],[10.8,-5,-154],[7.3,-6.5,-176]],
    [[11.8,-22,-74],[12,-31,-112],[8,-37,-138],[2.6,-42.7,-162.5]],
    [[2,-42,-66],[1,-52,-95],[-4,-57.5,-110],[-9.8,-62,-125.3]]
  ];
  const widths=[.048,.0435,.0441,.042,.0426];
  // Cross sections are oriented by the dorsal side of each digit. Rotate
  // the thumb into opposition as it crosses the palm.
  function axes(a,b,thumb) {
    const v=sub(b,a), f=unit(v);
    const up=thumb ? [-1,0,0] : [0,1,0];
    const back=unit(cross(f,up)), side=unit(cross(back,f));
    return {f,back,side,len:length(v)};
  }
  const binds=rest.map((points,d)=>points.slice(0,3).map((a,j)=>axes(a,points[j+1],!d)));
  function palmPoint(x,y,z) {
    const t=Math.max(0,z-12);
    // Fill out the back of the hand and the heel without shifting the
    // contact points along the inside of the knuckles.
    const back=.2*clamp((x+15)/28)*clamp((z+86)/35);
    const heel=clamp((z+76)/52);
    return HandRig.fit([3.78+.03*x+.009*Math.max(0,x)+.015*z+.006*t+back+.21*heel,
      -.36+.035*y-.0075*z-.003*t+(.075+.001*y)*heel,2.58-.015*x+.006*y+.032*z-.004*t-.025*heel]);
  }

  // Build the subdivision stencil once. Smooth after skinning so the crease
  // at a bent knuckle stays rounded.
  function subdivision(count,tris) {
    const neighbors=Array.from({length:count},()=>new Set());
    const edges=new Map(), faces=[];
    function edge(i,j,k) {
      const key=Math.min(i,j)*count+Math.max(i,j);
      let e=edges.get(key);
      if (!e) {
        e={id:count+edges.size,i,j,opposite:[]};
        edges.set(key,e); neighbors[i].add(j);neighbors[j].add(i);
      }
      e.opposite.push(k);
      return e.id;
    }
    for (let i=0;i<tris.length;i+=3) {
      const a=tris[i],b=tris[i+1],c=tris[i+2];
      const x=edge(a,b,c),y=edge(b,c,a),z=edge(c,a,b);
      faces.push(a,x,z,b,y,x,c,z,y,x,y,z);
    }
    const indices=[],factors=[],offsets=[0];
    function row(primary,w,others) {
      for (const i of primary) { indices.push(i);factors.push(w/primary.length); }
      for (const i of others) { indices.push(i);factors.push((1-w)/others.length); }
      offsets.push(indices.length);
    }
    neighbors.forEach((links,i)=>row([i],.69,[...links]));
    for (const {i,j,opposite} of edges.values()) row([i,j],opposite.length===2 ? .75 : 1,opposite);
    return {count:offsets.length-1,indices:new Uint16Array(indices),factors:new Float32Array(factors),
      offsets:new Uint32Array(offsets),faces:new Uint16Array(faces)};
  }
  function refine(mesh,src,dest,channels) {
    const {count,indices,factors,offsets}=mesh;
    for (let i=0;i<count;i++) {
      for (let c=0;c<channels;c++) {
        let x=0;
        for (let k=offsets[i];k<offsets[i+1];k++) x+=factors[k]*src[channels*indices[k]+c];
        dest[channels*i+c]=x;
      }
    }
  }

  // Fit a smooth glove around the rest sections. A vertex keeps its angle
  // around the digit while the material follows the bend between bones.
  const ramp=t=>(t=clamp(t),t*t*(3-2*t));
  const capLengths=[13.1,9.4,10.4,9.55,8]; // mm beyond the pad centre
  const sections=rest.map((digit,i)=>{
    const frame=axes(digit[0],digit[3],!i);
    const centre=digit.map(p=>{
      const v=sub(p,digit[0]);
      return [dot(v,frame.f),dot(v,frame.back),dot(v,frame.side)];
    });
    return {...frame,centre};
  });
  function bindSection(sleeve,i,p,d,weight) {
    if (d<0) return;
    const {f,back,side,centre:c,len}=sections[d];
    const v=sub(p,rest[d][0]), t=dot(v,f);
    const w=d ? ramp((t-8)/(c[1][0]-8))*ramp(weight) : ramp((t-7)/40)*ramp(weight/.74);
    if (!w) return;
    const j=t<c[1][0] ? 0 : t<c[2][0] ? 1 : 2;
    const s=(t-c[j][0])/(c[j+1][0]-c[j][0]);
    let a=dot(v,back),b=dot(v,side),radius;
    if (d) {
      a-=c[j][1]+Math.min(1,s)*(c[j+1][1]-c[j][1]);
      b-=c[j][2]+Math.min(1,s)*(c[j+1][2]-c[j][2]);
      radius=HandPose.radii[d]*(1.042+.144*ramp(2.4-j-s));
    } else {
      // The thumb widens into the web at its base.
      a-=3.7-3.7*ramp((t-75)/30);
      b+=7.6-8.2*ramp((t-54)/59);
      radius=.532+.183*ramp((65-t)/28)-.022*ramp((t-64)/40);
    }
    const cap=Math.max(0,(t-len)/capLengths[d]);
    const gain=radius*Math.sqrt(Math.max(.001,1-cap*cap))/Math.max(2,Math.hypot(a,b));
    a*=gain*(d ? .96 : .95);
    b=b*gain+(d ? 0 : .113*ramp((76-t)/37));
    // Round the bend with a quadratic between adjacent bones. One
    // parameter unit spans a phalanx. Let the thumb emerge gradually
    // from the palm to avoid a step at its first joint.
    const web=d ? 0 : .32*ramp((t-5)/32)*ramp((86-t)/33);
    const q=j+s-web,n=q<1.5 ? 0 : 1,x=q-1-n;
    const band=.39,u=clamp(.5+x/(2*band));
    const r=x>band ? x : band*u*u;
    sleeve.push(i*3,w,d*3+n,x-r,r,u,a,b,a*a+b*b);
  }
  function shapeSections({sleeve,raw},bones) {
    for (let k=0;k<sleeve.length;k+=9) {
      const i=sleeve[k],w=sleeve[k+1],j=sleeve[k+2],left=bones[j],right=bones[j+1];
      const l=sleeve[k+3],r=sleeve[k+4],u=sleeve[k+5],a=sleeve[k+6],b=sleeve[k+7];
      const x=(1-u)*(a*left[6]+b*left[9])+u*(a*right[6]+b*right[9]);
      const y=(1-u)*(a*left[7]+b*left[10])+u*(a*right[7]+b*right[10]);
      const z=(1-u)*(a*left[8]+b*left[11])+u*(a*right[8]+b*right[11]);
      // Preserve the thickness of a bent knuckle.
      const scale=Math.min(1.4,Math.sqrt(sleeve[k+8]/(x*x+y*y+z*z+1e-8)));
      raw[i]+=(right[0]+l*left[3]+r*right[3]+x*scale-raw[i])*w;
      raw[i+1]+=(right[1]+l*left[4]+r*right[4]+y*scale-raw[i+1])*w;
      raw[i+2]+=(right[2]+l*left[5]+r*right[5]+z*scale-raw[i+2])*w;
    }
  }

  // Store bone-local coordinates rather than inverting bind matrices per frame.
  function create(bytes) {
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const word=i=>view.getUint16(i,true);
    const count=word(0),corners=word(2);
    const tris=new Uint16Array(corners),start=4+count*14;
    for (let i=0;i<corners;i++) tris[i]=word(start+2*i);
    const mesh=subdivision(count,tris);
    const ends=Array.from({length:5},()=>[]);
    const sleeve=[],smoothing=[],links=[],arm=[],base=new Float32Array(count*4),cuff=new Float32Array(count);
    for (let i=0;i<count;i++) {
      const q=4+14*i;
      const p=[0,2,4].map(j=>view.getInt16(q+j,true)/100);
      const [x,y,z]=p;
      const total=bytes[q+10]+bytes[q+11]+bytes[q+12]+bytes[q+13];
      let fixed=1,soft=0,digit=-1,weight=0;
      for (let k=0;k<4;k++) {
        const bone=bytes[q+6+k];
        let w=bytes[q+10+k]/total;
        if (!w || !bone || bone%5===0) continue;
        const d=Math.floor(bone/5), j=bone%5-1;
        if (j>2) continue;
        if (bone===1) w*=clamp((y-7)/30)*clamp((8-z)/27);
        const b=binds[d][j],delta=sub(p,rest[d][j]);
        const along=dot(delta,b.f);
        // Pads extend beyond the final joint. Keep their length
        // independent of how far the solver reaches or curls a finger.
        if (j===2 && along>0 && w>.08) ends[d].push(3*i,clamp(along/(.64*b.len))*w);
        // Smooth the raised details on the back of each fingertip.
        // The palm side keeps its full contact patch.
        const dorsal=clamp((dot(delta,b.back)+3)/9);
        soft+=w*(j===2 ? .11+.31*dorsal : .15);
        const pad=j===2 ? Math.max(0,along-b.len) : 0;
        // Leave the contact side of the fingers slim where they wrap a
        // corner. Add volume across the knuckles and the base of the thumb.
        const gain=d ? (j===0 ? .11*clamp(x/14)+.09 : 0) : (j===0 ? .32 : j===1 ? .15 : .035);
        const girth=widths[d]*(1+gain);
        links.push(i*3,d*3+j,w,(along-pad)/b.len,
          dot(delta,b.back)*girth,dot(delta,b.side)*girth,pad*(d ? widths[d] : .0395));
        if (digit===d) weight+=w;
        else if (w>weight) { digit=d; weight=w; }
        fixed-=w;
      }
      bindSection(sleeve,i,p,digit,weight);
      const web=clamp((z+101)/28)*clamp((y+20)/33)*clamp((38-z)/28)*clamp((76-y)/31);
      const wrist=clamp((z+42)/33)*clamp((57-z)/31);
      // Ease the folds where the fingers fan out from the palm. Stop
      // short of the thumb tip and pads to keep their full thickness.
      const knuckles=ramp((65-y)/17)*ramp((z+114)/20)*ramp((-z-9)/25);
      const amount=Math.max(web*.445,wrist*.34,soft,knuckles*.88);
      if (amount>0) smoothing.push(i,amount);
      base.set([...scale(palmPoint(x,y,z),fixed),fixed],i*4);
      if (z>-27) {
        const t=clamp((z+27)/46);
        arm.push(3*i,(z+27)*.0416,(x+4)*.052,(y+2)*.053,t*t*(3-2*t)*clamp(fixed*1.15));
      }
      cuff[i]=clamp((119-z)/62);
    }
    mesh.ends=ends.map(a=>new Float32Array(a));
    mesh.arm=new Float32Array(arm);
    mesh.base=base;mesh.links=new Float32Array(links);
    mesh.smoothing=new Float32Array(smoothing);
    mesh.sleeve=new Float32Array(sleeve);
    mesh.raw=new Float32Array(count*3);
    mesh.xyz=new Float32Array(mesh.count*3);
    mesh.normals=new Float32Array(mesh.count*3);
    mesh.cuff=new Float32Array(mesh.count);
    refine(mesh,cuff,mesh.cuff,1);
    return mesh;
  }
  // Round the finger joints and soften the web of the thumb after posing.
  // Reuse the subdivision neighbours, skipping the vertex itself. The
  // output buffer doubles as scratch space until the last pass.
  function smoothGlove(mesh) {
    const {smoothing,indices,offsets,raw,xyz}=mesh;
    for (let pass=0;pass<7;pass++) {
      for (let k=0;k<smoothing.length;k+=2) {
        const i=smoothing[k],start=offsets[i]+1,end=offsets[i+1];
        let x=0,y=0,z=0;
        for (let j=start;j<end;j++) {
          const a=3*indices[j];
          x+=raw[a];y+=raw[a+1];z+=raw[a+2];
        }
        const share=smoothing[k+1]/(end-start),keep=1-smoothing[k+1];
        xyz[3*i]=raw[3*i]*keep+x*share;
        xyz[3*i+1]=raw[3*i+1]*keep+y*share;
        xyz[3*i+2]=raw[3*i+2]*keep+z*share;
      }
      for (let k=0;k<smoothing.length;k+=2) {
        const a=smoothing[k]*3;
        raw[a]=xyz[a];raw[a+1]=xyz[a+1];raw[a+2]=xyz[a+2];
      }
    }
  }
  // Use area-weighted normals so the fine triangles near a tip shade evenly.
  function normals(mesh) {
    const {faces:f,xyz:p,normals:n}=mesh;
    n.fill(0);
    for (let i=0;i<f.length;i+=3) {
      const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3;
      const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
      const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
      const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
      n[a]+=nx;n[a+1]+=ny;n[a+2]+=nz;
      n[b]+=nx;n[b+1]+=ny;n[b+2]+=nz;
      n[c]+=nx;n[c+1]+=ny;n[c+2]+=nz;
    }
  }
  // Find the closest point on the real turning slabs. Resting fingertips
  // get the same treatment as a moving one, including during handovers.
  function contactVector(tip,slab) {
    const {axis,angle,layers}=slab || {axis:0,angle:0,layers:[]};
    let best=Infinity,vector;
    for (let i=-1;i<=1;i++) {
      const turn=layers.includes(i) ? angle : 0;
      const p=turn ? HandPose.rotate(tip,axis,-turn) : tip;
      const delta=p.map((x,k)=>x-(axis===k ? i+Math.min(.5,Math.max(-.5,x-i)) : Math.min(1.5,Math.max(-1.5,x))));
      const d=dot(delta,delta);
      if (d>=best) continue;
      best=d;
      vector=turn ? HandPose.rotate(delta,axis,turn) : delta;
    }
    return vector;
  }
  function seatPads(mesh,h,local) {
    // The animated targets use spheres while the skinned pads are slightly
    // flattened. Align the soft surface to the target without moving a joint.
    const r=mesh.raw;
    for (let d=0;d<5;d++) {
      // A wide pad can be closer to the adjoining layer than to the
      // sticker it is driving. Let the planned contact take precedence.
      const contact=h.contacts?.find(c=>c.digit===d);
      const delta=contact ? sub(h.tips[d],contact.point) : contactVector(h.tips[d],h.slab);
      const dist=length(delta),radius=HandPose.radii[d];
      const weight=clamp(1-(dist-radius-.05)/.22);
      if (!weight || !dist) continue;
      const [x,y,z]=local(h.tips[d]);
      const n=HandPose.roll(scale(delta,1/dist),-h.g);
      const a=n[0]*h.s,b=n[1],c=n[2],end=mesh.ends[d];
      let gap=radius;
      for (let i=0;i<end.length;i+=2) {
        const k=end[i],u=r[k]-x,v=r[k+1]-y,w=r[k+2]-z;
        if (u*u+v*v+w*w>.72*.72) continue;
        gap=Math.min(gap,a*u+b*v+c*w+radius);
      }
      const shift=Math.min(.196,Math.max(-.1,gap+.038+.008*(h.pressure || 0)))*weight*weight*(3-2*weight);
      const touch=contact ? ramp((h.pressure || 0)/.28) : 0;
      const corner=contact && h.slice?.[d] ? .15*ramp(Math.abs(Math.sin(2*h.slab.angle))/.52) : 0;
      for (let i=0;i<end.length;i+=2) {
        const k=end[i];
        // A pad on the middle slice straddles the moving sticker and the
        // fixed layer next to it. Let the side of the pad yield as the
        // corner passes while its centre stays flush with the sticker.
        const side=corner ? Math.abs(r[k]+h.s*h.offset[0]) : 0;
        const tuck=side>.25 ? corner*ramp((side-.25)/.29) : 0;
        const s=end[i+1]*(shift-tuck);
        // Flatten a small pressure patch, leaving the edge of the pad
        // rounded. The last subdivision pass softens its contact rim.
        const u=r[k]-x,v=r[k+1]-y,w=r[k+2]-z;
        const along=a*u+b*v+c*w,clearance=dist+along-s;
        const radial=u*u+v*v+w*w-along*along;
        const press=touch*ramp((.20-clearance)/.14)*ramp((.16-radial)/.14);
        const seat=s+(clearance+.008)*press;
        r[k]-=a*seat; r[k+1]-=b*seat; r[k+2]-=c*seat;
      }
    }
  }
  // Carry a continuous cross section from the heel of the hand towards
  // the elbow. The forearm pronates with the palm but its long axis does
  // not sweep through a quarter circle just because the thumb does.
  function armFrame(mesh,h,palm) {
    const {x,y,z,rotate}=palm;
    const dir=unit(HandPose.roll([1.25,-.45,.85],-h.g));
    const start=rotate(palmPoint(-4,-2,-27));
    const along=unit(add(scale(x,.56),add(scale(y,-.27),scale(z,.83))));
    const bend=3.85;
    const normal=unit(sub(x,scale(along,dot(x,along))));
    const {arm,raw}=mesh;
    for (let i=0;i<arm.length;i+=5) {
      // Extend the forearm beyond the wrist so it blends out past the
      // palm even when looking along the arm from the side.
      const k=arm[i], t=arm[i+1]+Math.max(arm[i+1]-2.2,0)*.56, w=arm[i+4];
      // Integrate a linearly changing tangent, then continue along the arm.
      const u=clamp(t/bend), travel=t*(1-u*.5);
      const l=t>bend ? bend*.5 : travel;
      const centre=add(start,add(scale(along,l),scale(dir,t-l)));
      const tangent=unit(mix(along,dir,u));
      const turn=cross(along,tangent),f=1/(1+dot(along,tangent));
      const a=add(normal,add(cross(turn,normal),scale(cross(turn,cross(turn,normal)),f)));
      const b=cross(tangent,a);
      const p=add(centre,add(scale(a,arm[i+2]),scale(b,arm[i+3])));
      for (let j=0;j<3;j++) raw[k+j]=raw[k+j]*(1-w)+p[j]*w;
    }
  }
  // Transport the skin frame along each digit. Using an independent
  // world-up vector per segment can twist the glove through 180 degrees
  // when the finger points straight up during a push.
  function phalanges(pts,d,palm) {
    let prev=d ? scale(palm.z,-1) : [-1,0,0];
    let side=d ? palm.y : unit([0,-1,.59]);
    const transforms=[];
    for (let j=0;j<3;j++) {
      const a=pts[j],v=sub(pts[j+1],a),f=unit(v);
      const bisector=add(prev,f);
      if (dot(bisector,bisector)>.0001)
        side=sub(side,scale(bisector,dot(side,f)/(1+dot(prev,f))));
      const back=unit(cross(f,side));
      side=unit(cross(back,f));
      transforms.push([...a,...v,...back,...side,1/(length(v)||1)]);
      prev=f;
    }
    return transforms;
  }
  // Return a reusable mesh in local (unrolled right hand) coordinates.
  // The painter consumes it before posing the other hand.
  function pose(mesh,h) {
    const {digits,palm}=HandRig.points(h);
    const {x,y,z,o}=palm;
    const transforms=[];
    const pads=mesh.pads || (mesh.pads=new Float32Array(5*4*4));
    const local=p=>{
      const [x,y,z]=HandPose.roll(sub(p,h.offset),-h.g);
      return [x*h.s,y,z];
    };
    digits.forEach(({chain},d)=>{
      const pts=chain.map(local);
      for (let j=0;j<4;j++) {
        const k=d*16+j*4;
        pads[k]=pts[j][0];pads[k+1]=pts[j][1];pads[k+2]=pts[j][2];
        pads[k+3]=HandPose.radii[d]*(j ? 1 : 1.2);
      }
      transforms.push(...phalanges(pts,d,palm));
    });
    const {links:l,raw}=mesh;
    const a=mesh.base;
    for (let j=0,i=0;j<a.length;j+=4,i+=3) {
      for (let k=0;k<3;k++) raw[i+k]=x[k]*a[j]+y[k]*a[j+1]+z[k]*a[j+2]+o[k]*a[j+3];
    }
    for (let k=0;k<l.length;k+=7) {
      const i=l[k],m=transforms[l[k+1]],w=l[k+2],u=l[k+3]+l[k+6]*m[12],v=l[k+4],t=l[k+5];
      raw[i]+=w*(m[0]+u*m[3]+v*m[6]+t*m[9]);
      raw[i+1]+=w*(m[1]+u*m[4]+v*m[7]+t*m[10]);
      raw[i+2]+=w*(m[2]+u*m[5]+v*m[8]+t*m[11]);
    }
    shapeSections(mesh,transforms);
    armFrame(mesh,h,palm);
    smoothGlove(mesh);
    seatPads(mesh,h,local);
    refine(mesh,raw,mesh.xyz,3);
    normals(mesh);
    return mesh;
  }
  let model;
  function hand(h) {
    if (!model) model=create(Uint8Array.from(atob('/*HAND_MESH*/'),ch=>ch.charCodeAt(0)));
    return pose(model,h);
  }
  return {hand,create,pose};
})();
if (typeof module !== 'undefined') module.exports = HandSkin;
