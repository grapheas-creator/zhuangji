// Offline Android export. Keep the editable meshes untouched. Geometry,
// baked light and painted gradients all contribute to the collapse cost.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const [src,dest,ratio='0.31',skin,output]=process.argv.slice(2);
if(!src||!dest||resolve(src)===resolve(dest)||!(ratio>0&&ratio<1)||!!skin!==!!output||
    (skin&&new Set([src,dest,skin,output].map(p=>resolve(p))).size!==4))
  throw Error('Usage: node tools/figure/compact.mjs input.bin client.bin [ratio [bind.json client.rig]]');
const rig=skin?JSON.parse(readFileSync(skin)):null;
if(rig)assert(rig.moves&&rig.fps&&rig.groups.length===3);
const require=createRequire(resolve('package.json'));
const {MeshoptSimplifier:opt}=await import(pathToFileURL(require.resolve('meshoptimizer')));
await opt.ready;
const data=gunzipSync(readFileSync(src));
assert.equal(data.subarray(0,4).toString(),'MJ48');
let cursor=4;
function read(){
  const n=data.readUInt32LE(cursor),count=data.readUInt32LE(cursor+4);
  cursor+=8;
  const v=data.subarray(cursor,cursor+12*n);
  cursor+=12*n;
  const indices=new Uint32Array(count);
  let last=0;
  for(let i=0;i<count;i++,cursor+=2){
    last=(last+data.readUInt16LE(cursor))&65535;
    assert(last<n);
    indices[i]=last;
  }
  return {n,count,v,indices};
}
const groups=[read(),read(),read()];
assert.equal(cursor,data.length);
// The trouser and dress exports share the ankles. Never decimate across
// matching seams independently or a very thin crack will appear when turning.
const key=(v,i)=>v.readUIntLE(i*12,6);
const shared=new Set(Array.from({length:groups[0].n},(_,i)=>key(groups[0].v,i)));
const locked=new Set();
for(const {n,v} of groups.slice(1)){
  for(let i=0;i<n;i++)if(shared.has(key(v,i)))locked.add(key(v,i));
}

const counts=[0,0,0];
function build({n,count,v,indices},g){
  const xyz=new Float32Array(n*3),attrs=new Float32Array(n*6);
  const keep=new Uint8Array(n);
  // The overlapping eyelid rims and the pupils must still meet in every
  // blink. Their displacements refer to the original vertex numbers.
  if(!g&&rig)for(const rows of Object.values(rig.shapes))for(const [i] of rows)keep[i]=1;
  for(let i=0;i<n;i++){
    for(let j=0;j<3;j++){
      xyz[3*i+j]=v.readInt16LE(12*i+j*2)/16384;
      attrs[6*i+j]=v.readInt8(12*i+6+j)/127;
      attrs[6*i+j+3]=v[12*i+9+j]/255;
    }
    if(locked.has(key(v,i)))keep[i]=1;
  }
  // Some lash and mouth surfaces nearly coincide in the rest pose. A
  // position-only weld can drop their moving edges even when locked.
  // Separate the complete morph triangles before mesh simplification.
  const facial=[];
  const rest=[];
  if(!g&&rig){
    for(let i=0;i<count;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2];
      if(keep[a]||keep[b]||keep[c])facial.push(a,b,c);
      else rest.push(a,b,c);
    }
    for(const i of facial)keep[i]=1;
    indices=Uint32Array.from(rest);
  }
  if(rig?.pins)for(const i of rig.pins[g])keep[i]=1;
  const wanted=Math.max(3,Math.floor(count*Number(ratio)/3)*3-facial.length);
  const weights=[.005,.005,.005,.027,.027,.027];
  const [size,error]=opt.simplifyWithUpdate(indices,xyz,3,attrs,6,weights,keep,
    wanted,.005,['RegularizeLight','PreserveFolds']);
  const out=new Uint32Array(size+facial.length);
  out.set(indices.subarray(0,size));
  out.set(facial,size);
  // Re-fit the remaining vertices to the original garment. Never move a
  // shared ankle vertex or let an interpolated colour wrap around on write.
  for(let i=0;i<n;i++)if(!keep[i]){
    const length=Math.hypot(...attrs.subarray(i*6,i*6+3))||1;
    for(let j=0;j<3;j++){
      v.writeInt16LE(Math.round(16384*xyz[3*i+j]),12*i+j*2);
      v.writeInt8(Math.round(127*attrs[6*i+j]/length),12*i+6+j);
      v[12*i+9+j]=Math.max(0,Math.min(255,Math.round(255*attrs[6*i+3+j])));
    }
  }
  // Compact in triangle order. Packed indices stay 16 bit and delta coded.
  const [map,m]=opt.compactMesh(out);
  assert(m>0&&m<=65535&&out.length%3===0);
  if(rig){
    assert.equal(rig.groups[g].length,n);
    const weights=Array(m).fill(null);
    for(let i=0;i<n;i++)if(map[i]<m)weights[map[i]]=rig.groups[g][i];
    assert(weights.every(Boolean));
    rig.groups[g]=weights;
    if(!g)for(const rows of Object.values(rig.shapes))for(const row of rows){
      assert(map[row[0]]<m);
      row[0]=map[row[0]];
    }
  }
  const buf=Buffer.alloc(8+12*m+2*out.length);
  buf.writeUInt32LE(m);
  buf.writeUInt32LE(out.length,4);
  for(let i=0;i<n;i++)if(map[i]<m)v.copy(buf,8+12*map[i],12*i,12*(i+1));
  let at=8+12*m,last=0;
  for(const j of out){
    assert(j<m);
    buf.writeUInt16LE((j-last)&65535,at);
    at+=2;last=j;
  }
  counts[g]=out.length/3;
  console.log(g,count/3,'to',counts[g],'triangles, max error',error.toFixed(6));
  return buf;
}
const packed=gzipSync(Buffer.concat([data.subarray(0,4),...groups.map(build)]),{level:9});
writeFileSync(dest,packed);
if(rig){
  delete rig.pins;
  const meta=gzipSync(JSON.stringify(rig),{level:9});
  writeFileSync(output,meta);
  console.log('Skeleton',rig.bones.length,'bones,',meta.length,'bytes');
}
console.log('Lantern',counts[0]+counts[1],'Pilot',counts[0]+counts[2],packed.length,'bytes');
