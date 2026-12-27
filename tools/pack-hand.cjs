// Optional, offline asset preparation. Run node tools/pack-hand.cjs <folder>
// with Hand_Nails_R.gltf from the model directory. Only the geometry and
// joint weights are packed. The app supplies its own smooth glove material.
// Source model by Miodrag Sejic for Godot XR Tools, CC0 1.0
// https://github.com/GodotVR/godot-xr-tools/tree/6fc5361db295c12b5e51ee5b9fee09751a4458e7/addons/godot-xr-tools/hands
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
function source(file, hash) {
  const bytes=fs.readFileSync(path.join(process.argv[2],file));
  if (createHash('sha256').update(bytes).digest('hex')!==hash) throw Error('Unexpected version of '+file);
  return bytes;
}
const gltf=JSON.parse(source('Hand_Nails_R.gltf','88e6d161e997ffb9f8c98d56496671c3811c2e94abaa8d154708ad506db4d96e'));
const bin=Buffer.from(gltf.buffers[0].uri.split(',')[1],'base64');
function attr(i) {
  const a=gltf.accessors[i], v=gltf.bufferViews[a.bufferView];
  const read=({5121:'readUInt8',5123:'readUInt16LE',5126:'readFloatLE'})[a.componentType];
  const size=({VEC3:3,VEC2:2,VEC4:4,SCALAR:1})[a.type];
  const stride=v.byteLength/a.count;
  return Array.from({length:a.count},(_,k)=>Array.from({length:size},(_,n)=>
    bin[read]((v.byteOffset||0)+(k+n/size)*stride)));
}
const [pos,joints,weights,indices]=[0,3,4,5].map(attr);
const map=new Map(), verts=[], faces=[];
const byte=v=>Math.max(0,Math.min(255,Math.round(v)));
// The source repeats vertices along texture seams. Weld them before
// extracting the wrist border so the cuff stays continuous when posed.
const welded=pos.map((p,i)=>{
  const key=p.join(',');
  if (!map.has(key)) {
    map.set(key,verts.length);
    verts.push({p:p.map(n=>n*1000),joints:joints[i],weights:weights[i]});
  }
  return map.get(key);
});
const edge=[];
for (let i=0;i<indices.length;i+=3) {
  const tri=indices.slice(i,i+3).map(([k])=>welded[k]);
  const atEnd=tri.map(k=>verts[k].p[2]>22);
  if (atEnd.every(Boolean)) continue;
  for (let k=0;k<3;k++) if (atEnd[k] && atEnd[(k+1)%3]) edge.push([tri[k],tri[(k+1)%3]]);
  faces.push(...tri);
}
// Extend the open wrist so the viewer can fade it out even in side views.
const roots=new Set(edge.flat());
let last=new Map([...roots].map(k=>[k,k]));
for (const [z,width] of [[36,1],[54,1.08],[82,1.19],[118,1.32]]) {
  const row=new Map();
  for (const k of roots) {
    const v=verts[k], [x,y]=v.p;
    row.set(k,verts.length);
    verts.push({...v,p:[(x+4)*width-4,(y+2)*width-2,z]});
  }
  for (const [i,j] of edge) faces.push(last.get(j),last.get(i),row.get(i),row.get(i),row.get(j),last.get(j));
  last=row;
}
// Two counts, then 14 bytes per vertex (xyz in hundredths of a mm,
// four joint IDs and four weights), then 16-bit triangle indices.
const bytes=Buffer.alloc(4+verts.length*14+2*faces.length);
let n=0;
const short=x=>{ n=bytes.writeUInt16LE(x,n); };
short(verts.length); short(faces.length);
for (const v of verts) {
  for (const x of v.p) n=bytes.writeInt16LE(Math.round(x*100),n);
  v.joints.forEach(j=>bytes[n++]=j);
  v.weights.forEach(w=>bytes[n++]=byte(255*w));
}
faces.forEach(short);
if (n!==bytes.length) throw Error('Bad mesh size');
const out=path.join(__dirname,'../src/vendor/hand.bin');
fs.writeFileSync(out,bytes);
console.log(verts.length+' vertices, '+faces.length/3+' triangles, '+n+' bytes');
