// Optional WebGL 2 compositor for the walkthrough. The cube is drawn by the
// shared 2D painter. Its depth and the nearest layer of each glove are rendered
// separately, so even a folded finger contributes opacity just once.
const HandGL = (() => {
  const depthVertex = `#version 300 es
    layout(location=0) in vec3 point;
    uniform vec2 pixel;
    void main() {
      gl_Position = vec4(point.x*pixel.x-1.,1.-point.y*pixel.y,-point.z/16.,1.);
    }`;
  const depthFragment = `#version 300 es
    precision highp float;
    void main() {}
  `;
  const gloveVertex = `#version 300 es
    layout(location=0) in vec3 point;
    layout(location=1) in vec3 normal;
    layout(location=2) in float cuff;
    uniform mat3 view;
    uniform vec3 offset;
    uniform vec3 projection;
    uniform vec4 pads[20];
    out vec3 N;
    out float ao,fade;
    void main() {
      vec3 eye=view*point+offset;
      gl_Position=vec4(eye.xy*projection.xy+vec2(0.,projection.z),-eye.z/16.,1.);
      vec3 n=normalize(normal);
      N=view*n;
      fade=cuff;
      float sum=0.;
      for (int i=0;i<20;i++) {
        vec3 d=pads[i].xyz-point;
        float r=pads[i].w, d2=dot(d,d);
        float f=max(dot(d,n)+.32*r,0.);
        sum+=f*r*r*max(1.-d2*.285,0.)/(d2*sqrt(d2)+.055);
      }
      // Light reflected from the cube reaches into the shadows at the pads.
      ao=(.85+.15*smoothstep(1.65,3.23,length(eye)))/(1.+.73*sum);
    }`;
  const gloveFragment = `#version 300 es
    precision highp float;
    precision highp sampler2D;
    uniform sampler2D cube;
    in vec3 N;
    in float ao,fade;
    out vec4 colour;
    void main() {
      if (gl_FragCoord.z>=texelFetch(cube,ivec2(gl_FragCoord.xy),0).r) discard;
      // Matte white with broad lighting and a soft edge highlight.
      vec3 n=normalize(N);
      float key=clamp(.42+.58*dot(n,vec3(-.34,.87,.36)),0.,1.);
      float fill=max(dot(n,vec3(.80,.54,-.27)),0.);
      float rim=1.-clamp(n.z,0.,1.);
      float light=(.402+.482*key+.065*fill)*ao;
      float edge=rim*rim*(.28+.06*fill)*(.40+.60*ao);
      float sheen=.069*pow(max(dot(n,vec3(-.206,.527,.824)),0.),12.);
      vec3 hdr=mix(vec3(.75,.83,1.),vec3(1.),light)*light+edge+sheen*ao;
      float alpha=smoothstep(0.,1.,fade);
      colour=vec4(hdr,alpha);
    }`;
  const screenVertex = `#version 300 es
    out vec2 uv;
    void main() {
      uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
      gl_Position=vec4(uv*2.-1.,0.,1.);
    }`;
  const finishFragment = `#version 300 es
    precision highp float;
    precision highp sampler2D;
    uniform sampler2D cube,hand;
    uniform vec2 pixel;
    uniform float zoom,cy,opacity,thickness;
    uniform vec4 tips[10],edges[9];
    uniform int sides;
    in vec2 uv;
    out vec4 colour;
    float edge(sampler2D img,vec2 x,vec2 y,int channel) {
      return texture(img,uv+x)[channel]+texture(img,uv-x)[channel]
        +texture(img,uv+y)[channel]+texture(img,uv-y)[channel];
    }
    void main() {
      vec4 glove=texture(hand,uv);
      float depth=texture(cube,uv).r;
      bool over=depth<1.;
      if (!over && glove.a==0.) {colour=vec4(0.);return;}
      vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
      if (glove.a>0.) {
        glove.rgb/=glove.a;
        // A narrow white rim and the contact shadow keep the silhouette
        // distinct on both light and dark stickers.
        float near=edge(hand,dx*thickness,dy*thickness,3);
        float rim=(1.-opacity)*clamp((4.*glove.a-near)*1.27,0.,1.);
        glove.rgb=mix(glove.rgb,vec3(1.),rim*.82);
        float alpha=opacity;
        if (!over) {
          vec2 p=(gl_FragCoord.xy-vec2(.5/pixel.x,cy))/zoom;
          float gap=100.;
          for (int i=0;i<9;i+=3) {
            if (i>=sides) break;
            float dist=0.;
            for(int j=0;j<3;j++) {
              vec4 e=edges[i+j];
              dist=max(dist,abs(dot(e.xy,p)-e.z)-e.w);
            }
            gap=min(gap,dist);
          }
          float transmission=.42+.24*smoothstep(.56,1.,glove.g);
          alpha+=transmission*(1.-opacity)*smoothstep(0.,.46,gap);
          alpha+=.19*rim;
          // Apply the stage fade to the finished silhouette. Fading each
          // triangle separately leaves seams where a wrist overlaps itself.
          vec2 border=min(uv,1.-uv);
          alpha*=smoothstep(0.,.11,border.x)*smoothstep(0.,.135,border.y);
        } else alpha+=rim*.36;
        colour=vec4(glove.rgb,glove.a*alpha);
      } else {
        // Darken only the part of a sticker beside an actual contact. A
        // passing finger on the far side cannot cast a floating shadow.
        vec3 p=vec3((gl_FragCoord.xy-vec2(.5/pixel.x,cy))/zoom,16.-32.*depth);
        float shade=0.;
        for (int i=0;i<10;i++) {
          vec3 d=tips[i].xyz-p;
          float r=tips[i].w;
          if (r==0.) continue;
          float f=clamp((r*2.36-length(d))/(1.42*r),0.,1.);
          shade=max(shade,f*f*clamp(1.+d.z/r,0.,1.));
        }
        float rim=clamp(edge(hand,dx*thickness,dy*thickness,3),0.,1.);
        colour=vec4(.052,.063,.083,shade*.31+rim*.17*(1.-opacity));
      }
    }`;
  function renderer() {
    const canvas=document.createElement('canvas');
    const gl=canvas.getContext('webgl2',{alpha:true,depth:false,antialias:false,
      premultipliedAlpha:false,failIfMajorPerformanceCaveat:true});
    if (!gl) return null;
    function program(v,f) {
      const p=gl.createProgram();
      for (const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]) {
        const shader=gl.createShader(type);
        gl.shaderSource(shader,src);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(p,shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
      const uniforms={};
      for (let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++) {
        const name=gl.getActiveUniform(p,i).name;
        uniforms[name.split('[')[0]]=gl.getUniformLocation(p,name);
      }
      return {use:()=>gl.useProgram(p),...uniforms};
    }
    function texture() {
      const t=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,t);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      return t;
    }
    function buffer(at,size) {
      const b=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,b);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at,size,gl.FLOAT,false,0,0);
      return b;
    }
    const depth=program(depthVertex,depthFragment);
    const glove=program(gloveVertex,gloveFragment);
    const finish=program(screenVertex,finishFragment);
    const cube=texture(),albedo=texture();
    const mask=gl.createFramebuffer(),layer=gl.createFramebuffer(),z=gl.createRenderbuffer();
    const block=gl.createVertexArray(),hand=gl.createVertexArray();
    gl.bindVertexArray(block);
    const slabs=buffer(0,3);
    const tips=new Float32Array(40);
    let indices,positions,normals,width,height;

    // Both hands share the same topology and cuff fade. Stream just the
    // deformed positions and normals, directly from the rig's buffers.
    function build(mesh) {
      indices=mesh.faces.length;
      gl.bindVertexArray(hand);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.faces,gl.STATIC_DRAW);
      buffer(2,1);
      gl.bufferData(gl.ARRAY_BUFFER,mesh.cuff,gl.STATIC_DRAW);
      positions=buffer(0,3);
      normals=buffer(1,3);
    }
    function resize(w,h) {
      width=canvas.width=w;height=canvas.height=h;
      gl.viewport(0,0,w,h);
      gl.bindFramebuffer(gl.FRAMEBUFFER,mask);
      gl.bindTexture(gl.TEXTURE_2D,cube);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,cube,0);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Cube depth buffer');
      gl.bindFramebuffer(gl.FRAMEBUFFER,layer);
      gl.bindTexture(gl.TEXTURE_2D,albedo);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,albedo,0);
      gl.bindRenderbuffer(gl.RENDERBUFFER,z);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,z);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Glove depth buffer');
    }

    return (w,h,zoom,cy,dpr,view,hands,opacity,triangles,edges)=>{
      if (gl.isContextLost()) return null;
      if (w!==width || h!==height) resize(w,h);
      gl.bindFramebuffer(gl.FRAMEBUFFER,mask);
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.bindVertexArray(block);
      gl.bindBuffer(gl.ARRAY_BUFFER,slabs);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(triangles.flat()),gl.STREAM_DRAW);
      depth.use();
      gl.uniform2f(depth.pixel,2/w,2/h);
      gl.drawArrays(gl.TRIANGLES,0,triangles.length);
      gl.bindFramebuffer(gl.FRAMEBUFFER,layer);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.CULL_FACE);
      // Fade only the end of each forearm into the opposite hand when
      // viewed from the side. Sticker transparency is applied once below.
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(hand);
      glove.use();
      gl.uniform3f(glove.projection,2*zoom/w,2*zoom/h,1-2*cy/h);
      gl.uniform1i(glove.cube,0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,cube);
      tips.fill(0);
      for (const poseHand of hands) {
        const mesh=HandSkin.hand(poseHand);
        if (!indices) build(mesh);
        const {s,g,offset}=poseHand, rotated=v=>Q.rot(view,HandPose.roll(v,g));
        const axes=[...rotated([s,0,0]),...rotated([0,1,0]),...rotated([0,0,1])];
        gl.uniformMatrix3fv(glove.view,false,axes);
        gl.uniform3fv(glove.offset,Q.rot(view,offset));
        gl.uniform4fv(glove.pads,mesh.pads);
        gl.bindBuffer(gl.ARRAY_BUFFER,positions);
        gl.bufferData(gl.ARRAY_BUFFER,mesh.xyz,gl.STREAM_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER,normals);
        gl.bufferData(gl.ARRAY_BUFFER,mesh.normals,gl.STREAM_DRAW);
        gl.frontFace(s>0 ? gl.CCW : gl.CW);
        gl.drawElements(gl.TRIANGLES,indices,gl.UNSIGNED_SHORT,0);
        poseHand.tips.forEach((p,i)=>tips.set([...Q.rot(view,p),HandPose.radii[i]],(s>0?20:0)+4*i));
      }
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.bindVertexArray(null);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D,albedo);
      finish.use();
      gl.uniform1i(finish.cube,0);
      gl.uniform1i(finish.hand,1);
      gl.uniform2f(finish.pixel,1/w,1/h);
      gl.uniform1f(finish.zoom,zoom);
      gl.uniform1f(finish.cy,h-cy);
      gl.uniform1f(finish.opacity,opacity);
      gl.uniform1f(finish.thickness,Math.max(1,Math.round(.89*dpr)));
      gl.uniform4fv(finish.tips,tips);
      gl.uniform4fv(finish.edges,edges);
      gl.uniform1i(finish.sides,edges.length/4);
      gl.drawArrays(gl.TRIANGLES,0,3);
      return gl.isContextLost() ? null : canvas;
    };
  }
  let draw;
  function paint(...args) {
    try {
      if (draw===undefined) draw=renderer();
      return draw?.(...args);
    } catch (e) {
      draw=null;
      console.warn('Using the 2D hand renderer.',e);
      return null;
    }
  }
  return {paint};
})();
