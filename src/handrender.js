// Composite one visible glove surface per pixel. A pad can be translucent over
// a sticker while the other fingers behind that same sticker remain hidden.
const HandRender = (() => {
  const {clamp}=HandPose.math;
  const buffers=new WeakMap();
  const normals=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  function border(size,radius) {
    const edge=new Float32Array(size);
    for (let i=0;i<size;i++) {
      const t=clamp(Math.min(i,size-1-i)/radius);
      edge[i]=t*t*(3-2*t);
    }
    return edge;
  }
  function surface(cv,width,height) {
    let buf=buffers.get(cv);
    if (!buf || buf.width!==width || buf.height!==height) {
      const overlay=document.createElement('canvas');
      overlay.width=width;overlay.height=height;
      const pen=overlay.getContext('2d'), pixels=pen.createImageData(width,height);
      buf={width,height,overlay,pen,pixels,edgeX:border(width,width*.11),edgeY:border(height,height*.135),
        depth:new Float32Array(width*height),cube:new Float32Array(width*height)};
      buffers.set(cv,buf);
    }
    buf.depth.fill(-100);
    buf.pixels.data.fill(0);
    return buf;
  }
  // Orthographic barycentric rasterisation. The cube first writes depth only.
  // Colour and opacity are interpolated on the frontmost glove triangles.
  function triangle(buf,a,b,c,side=0) {
    const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1],det=bx*cy-by*cx;
    if (side*det>0 || Math.abs(det)<.0001) return;
    const {width:w,height:h,depth,cube,pixels}=buf,rgba=pixels.data;
    const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0]))), x1=Math.min(w-1,Math.floor(Math.max(a[0],b[0],c[0])));
    const y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1]))), y1=Math.min(h-1,Math.floor(Math.max(a[1],b[1],c[1])));
    if (x1<x0 || y1<y0) return;
    const dx=cy/det,ex=-by/det;
    for (let y=y0;y<=y1;y++) {
      let u=(x0-a[0])*dx-(y-a[1])*cx/det,v=(x0-a[0])*ex+(y-a[1])*bx/det;
      for (let x=x0,p=y*w+x;x<=x1;x++,p++,u+=dx,v+=ex) {
        const t=1-u-v;
        if (u<-.00001 || v<-.00001 || t<-.00001) continue;
        const z=a[2]*t+b[2]*u+c[2]*v;
        if (z<depth[p]) continue;
        depth[p]=z;
        if (!side) continue;
        const q=p*4;
        const back=(1-(a[8]*t+b[8]*u+c[8]*v))*rgba[q+3];
        const r=rgba[q],g=rgba[q+1],blue=rgba[q+2];
        rgba[q]=a[3]*t+b[3]*u+c[3]*v;
        rgba[q+1]=a[4]*t+b[4]*u+c[4]*v;
        rgba[q+2]=a[5]*t+b[5]*u+c[5]*v;
        const k=cube[p]>-99 ? 7 : 6;
        const alpha=a[k]*t+b[k]*u+c[k]*v;
        if (back>0) {
          const weight=back/(back+alpha);
          rgba[q]+=weight*(r-rgba[q]);
          rgba[q+1]+=weight*(g-rgba[q+1]);
          rgba[q+2]+=weight*(blue-rgba[q+2]);
        }
        rgba[q+3]=alpha+back;
      }
    }
  }
  // Soft contact shadows in the gaps between adjacent fingers. Approximate
  // the solid angle of nearby knuckles over the outward hemisphere.
  function occlusion(pads,x,y,z,nx,ny,nz) {
    let sum=0;
    for (let i=0;i<pads.length;i+=4) {
      const a=pads[i]-x,b=pads[i+1]-y,c=pads[i+2]-z;
      const r=pads[i+3],f=a*nx+b*ny+c*nz+.32*r;
      if (f<0) continue;
      const d=a*a+b*b+c*c;
      if (d>3.5) continue;
      sum+=f*r*r*(1-d*.285)/(d*Math.sqrt(d)+.055);
    }
    return 1/(1+sum*.73);
  }
  // Match the matte glove lighting in the WebGL path.
  function shade(buf,h,view,zoom,cy,opacity) {
    const {count,faces,xyz,normals:n,cuff,pads}=HandSkin.hand(h);
    if (!buf.projected) buf.projected=Array.from({length:count},()=>new Float32Array(9));
    const screen=buf.projected;
    const edges=buf.edges;
    const basis=v=>Q.rot(view,HandPose.roll(v,h.g));
    const x=basis([h.s,0,0]),y=basis([0,1,0]),z=basis([0,0,1]),o=Q.rot(view,h.offset);
    for (let i=0,a=0;i<count;i++,a+=3) {
      const v=screen[i],u=xyz[a],p=xyz[a+1],q=xyz[a+2];
      const vx=u*x[0]+p*y[0]+q*z[0]+o[0], vy=u*x[1]+p*y[1]+q*z[1]+o[1];
      const vz=u*x[2]+p*y[2]+q*z[2]+o[2];
      v[0]=buf.width/2+vx*zoom;v[1]=cy-vy*zoom;v[2]=vz;
      const s=n[a],t=n[a+1],r=n[a+2];
      const len=1/(Math.sqrt(s*s+t*t+r*r)||1);
      const nx=(s*x[0]+t*y[0]+r*z[0])*len,ny=(s*x[1]+t*y[1]+r*z[1])*len,nz=(s*x[2]+t*y[2]+r*z[2])*len;
      const key=clamp(.42+.58*(-.34*nx+.87*ny+.36*nz)),rim=1-clamp(nz);
      const fill=clamp(.80*nx+.54*ny-.27*nz);
      const dist=Math.sqrt(vx*vx+vy*vy+vz*vz);
      const d=clamp((dist-1.65)/1.58);
      const ao=occlusion(pads,u,p,q,s*len,t*len,r*len)*(.85+.15*d*d*(3-2*d));
      const light=(.402+.482*key+.065*fill)*ao;
      const edge=rim*rim*(.28+.06*fill)*(.40+.60*ao);
      const sheen=.069*Math.pow(clamp(-.206*nx+.527*ny+.824*nz),12);
      const highlight=edge+sheen*ao;
      v[3]=255*clamp((.75+.25*light)*light+highlight);
      v[4]=255*clamp((.83+.17*light)*light+highlight);
      v[5]=255*clamp(light+highlight);
      // Keep the selected opacity over the cube and recover the brighter
      // parts of the glove gradually just outside its silhouette.
      const alpha=cuff[i];
      const fade=255*alpha*alpha*(3-2*alpha);
      let gap=Infinity;
      for (let j=0;j<edges.length;j+=12) {
        let d=0;
        for (let k=j;k<j+12;k+=4) d=Math.max(d,Math.abs(edges[k]*vx+edges[k+1]*vy-edges[k+2])-edges[k+3]);
        gap=Math.min(gap,d);
      }
      const away=clamp(gap/.46);
      const sheenMix=clamp((v[4]/255-.56)/.44);
      const transmission=.42+.24*sheenMix*sheenMix*(3-2*sheenMix);
      v[6]=fade*(opacity+transmission*(1-opacity)*away*away*(3-2*away));
      v[7]=fade*opacity;v[8]=fade/255;
    }
    for (let i=0;i<faces.length;i+=3) {
      triangle(buf,screen[faces[i]],screen[faces[i+1]],screen[faces[i+2]],h.s);
    }
  }
  // Thin transmitted rim and a contact shadow help a hand stand out against
  // pale stickers. Work only at the silhouette, leaving the centre transparent.
  function silhouette(buf,dpr,opacity) {
    const {width:w,height:h,cube,depth,pixels,edgeX,edgeY}=buf,rgba=pixels.data;
    // Fade the edge of a cropped palm once, after all triangles are drawn.
    for (let y=0,i=0;y<h;y++) for (let x=0;x<w;x++,i++) {
      if (cube[i]<-99 && rgba[4*i+3]) rgba[4*i+3]*=edgeX[x]*edgeY[y];
    }
    if (opacity===1) return;
    const dx=Math.ceil(.81*dpr),dy=dx*w;
    const k=1-opacity;
    for (let y=dx;y<h-dx;y++) for (let i=y*w+dx,end=(y+1)*w-dx;i<end;i++) {
      const q=i*4;
      if (depth[i]>cube[i]) {
        if (depth[i-dx]>cube[i-dx] && depth[i+dx]>cube[i+dx] &&
            depth[i-dy]>cube[i-dy] && depth[i+dy]>cube[i+dy]) continue;
        const over=cube[i]>-99;
        const rim=over ? k*.82 : k*rgba[q+3]/255;
        rgba[q]+=(255-rgba[q])*rim;
        rgba[q+1]+=(255-rgba[q+1])*rim;
        rgba[q+2]+=(255-rgba[q+2])*rim;
        rgba[q+3]+=over ? k*92 : rim*59;
      } else if (cube[i]>-99 && (depth[i-dx]>cube[i-dx] || depth[i+dx]>cube[i+dx] ||
                 depth[i-dy]>cube[i-dy] || depth[i+dy]>cube[i+dy])) {
        rgba[q]=15;rgba[q+1]=18;rgba[q+2]=25;rgba[q+3]=k*74;
      }
    }
  }
  function draw(canvas,state,view,anim,pose,detail,opacity=.35,quality=1) {
    const w=canvas.clientWidth || 480, h=canvas.clientHeight || w*.62;
    const dpr=Math.min(2,Math.max(1,window.devicePixelRatio || 1)*1.55,900/w)*quality;
    const width=Math.round(w*dpr),height=Math.round(h*dpr);
    // The first finger releases below the cube during a double M flick.
    // Leave room for it throughout the move, without shifting mid-stroke.
    const zoom=detail ? Math.min(width/7.3,height/(pose.slice ? 6.35 : 5.75)) : Math.min(width/9.7,height/6.35);
    const cy=height*(detail ? pose.slice ? .445 : .5 : .48);
    paint(canvas,state,view,anim,{width,height,scale:zoom,cy});
    const triangles=[];
    const vertex=p=>{
      const [x,y,z]=Q.rot(view,p);
      return [x*zoom+width/2,cy-y*zoom,z];
    };
    const quad=(a,b,c,d)=>triangles.push(a,b,c,a,c,d);
    // The projected box has up to three pairs of parallel sides. Its
    // signed distance lets the opacity recover gradually beyond the cube.
    const edges=[];
    function boundary(spin,center,half) {
      const axes=AXES.map(n=>Q.rot(view,spin(n)));
      const p=Q.rot(view,spin(center));
      for (const [x,y] of axes) {
        const len=Math.hypot(x,y)||1;
        const a=-y/len,b=x/len;
        const r=axes.reduce((m,v,i)=>m+half[i]*Math.abs(a*v[0]+b*v[1]),0);
        edges.push(a,b,a*p[0]+b*p[1],r);
      }
    }
    function occlude(k,angle) {
      const axis=anim?.axis || 0, spin=p=>angle ? HandPose.rotate(p,axis,angle) : p;
      const center=[0,0,0], half=[1.54,1.54,1.54];
      if (k!=null) { center[axis]=k;half[axis]=.52; }
      boundary(spin,center,half);
      for (const n of normals) {
        if (Q.rot(view,spin(n))[2]<=0) continue;
        const [u,v]=tangents(n);
        const point=(a,b)=>vertex(spin(center.map((x,i)=>x+half[i]*(n[i]+u[i]*a+v[i]*b))));
        quad(point(-1,-1),point(1,-1),point(1,1),point(-1,1));
      }
    }
    if (!anim) occlude(null,0);
    else for (const k of [-1,0,1]) occlude(k,anim.ang[k] || 0);

    // Paint the farther arm first so a fading cuff can reveal it.
    const hands=Q.rot(view,AXES[0])[2]<0 ? pose.hands.slice().reverse() : pose.hands;
    let overlay=HandGL.paint(width,height,zoom,cy,dpr,view,hands,opacity,triangles,edges);
    if (!overlay) {
      const buf=surface(canvas,width,height);
      for (let i=0;i<triangles.length;i+=3) triangle(buf,triangles[i],triangles[i+1],triangles[i+2]);
      buf.cube.set(buf.depth);
      buf.edges=edges;
      for (const h of hands) shade(buf,h,view,zoom,cy,opacity);
      silhouette(buf,dpr,opacity);
      buf.pen.putImageData(buf.pixels,0,0);
      overlay=buf.overlay;
    }
    const ctx=canvas.getContext('2d');
    ctx.setTransform(1,0,0,1,0,0);
    ctx.drawImage(overlay,0,0);
    // A rear contact can be invisible in the solver view. Outline its true
    // projected position and trace the remaining travel of just this flick.
    if (pose.trace) {
      const {start,axis,turn,u,tip}=pose.trace;
      const pr=t=>vertex(HandPose.rotate(start,axis,t*turn));
      // During a handover the pad has already begun to leave the sticker.
      const [x,y,z]=tip ? vertex(tip) : pr(u), r=zoom*.207;
      // Test just this ray against the same slabs. The glove over the active
      // thumb must never make its own ring appear hidden.
      let hidden=false;
      for (let i=0;i<triangles.length;i+=3) {
        const a=triangles[i],b=triangles[i+1],c=triangles[i+2];
        const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1];
        const det=bx*cy-by*cx;
        if (Math.abs(det)<.0001) continue;
        const l=((x-a[0])*cy-(y-a[1])*cx)/det,m=(bx*(y-a[1])-by*(x-a[0]))/det;
        if (l>=0 && m>=0 && l+m<=1 && z+.36<a[2]*(1-l-m)+b[2]*l+c[2]*m) hidden=true;
      }
      const line=(size,col)=>{ctx.lineWidth=dpr*size;ctx.strokeStyle=col;ctx.stroke();};
      ctx.save();
      ctx.lineCap='round';ctx.lineJoin='round';
      if ((detail || hidden) && u<.78) {
        const pts=Array.from({length:14},(_,i)=>pr(u+(1-u)*i/13));
        ctx.beginPath();
        let began=false;
        for (const pt of pts) {
          if (!began && Math.hypot(pt[0]-x,pt[1]-y)<r*1.45) continue;
          if (began) ctx.lineTo(pt[0],pt[1]); else ctx.moveTo(pt[0],pt[1]);
          began=true;
        }
        if (began) {
          const [a,b]=pts.at(-1), [c,d]=pts.at(-3), dir=Math.atan2(b-d,a-c);
          const len=Math.min(10*dpr,r*.76);
          for (const f of [-.65,.65]) {
            ctx.moveTo(a,b);ctx.lineTo(a-Math.cos(dir+f)*len,b-Math.sin(dir+f)*len);
          }
          line(4.3,'#162454');line(1.7,'#fff');
        }
      }
      ctx.beginPath();
      ctx.arc(x,y,r,0,2*Math.PI);
      line(3.5,'#14234eba');
      if (hidden) ctx.setLineDash([r*.5,r*.2854]);
      line(1.6,'#fff');
      ctx.restore();
    }
  }
  return {draw};
})();
