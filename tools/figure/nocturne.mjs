// Package the animated collectible in fixed-size mesh blocks for the APK.
// Run from a directory with meshoptimizer 0.25.0 installed.
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const [dir,out,baker]=process.argv.slice(2);
if(!dir||!out||!baker)throw Error('Usage: node nocturne.mjs build-directory output.bin ./occlusion');
const require=createRequire(resolve('package.json'));
const {MeshoptSimplifier:opt}=await import(pathToFileURL(require.resolve('meshoptimizer')));
await opt.ready;
const file=name=>readFileSync(resolve(dir,name));
const {parts,groups,keys,fps,length,fingers}=JSON.parse(file('layout.json'));
const digitSource=file('digits.raw'),hand=[];
assert.equal(fingers.length,15);
assert.equal(digitSource.length,parts.find(p=>p.name==='FoldedArms_skin').n*5);
const data=file('mesh.raw'),motion=file('motion.raw');
const ticks=(length+1)*2,stride=groups.length*7+keys.length;
assert.equal(motion.length,ticks*stride*4);
let offset=0,total=0;
function next(Type,n){
  const a=new Type(data.buffer,data.byteOffset+offset,n);
  offset+=n*4;
  return a;
}
for(const p of parts){
  p.start=total;total+=p.n;
  p.xyz=next(Float32Array,3*p.n);
  p.norm=next(Float32Array,3*p.n);
  p.rgb=next(Float32Array,3*p.n);
  p.warm=next(Float32Array,p.n);
  p.tri=next(Uint32Array,p.count);
  p.deltas=p.keys.map(name=>({id:keys.indexOf(name),values:next(Float32Array,3*p.n)}));
}
assert.equal(offset,data.length);
// Ray-trace the cloth and skin contact once. The blinking eyelids and iris
// decals are too close to the skin to provide a useful self-shadow.
const mask=parts.filter(p=>!p.keys.length||p.name==='Mogu · face');
const bytes=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength);
const input=Buffer.concat([
  bytes(Uint32Array.of(total,mask.reduce((a,p)=>a+p.count/3,0))),
  ...parts.map(p=>bytes(p.xyz)),...parts.map(p=>bytes(p.norm)),
  ...mask.map(p=>bytes(p.tri.map(i=>i+p.start)))
]);
const ao=execFileSync(resolve(baker),['48'],{
  input,maxBuffer:64<<20,env:{...process.env,OMP_NUM_THREADS:'2'}
});
assert.equal(ao.length,total);
console.log('Baked',total);
const clip=x=>Math.round(255*Math.min(1,Math.max(0,x)));
// The two continuous sleeves are authored as 83 rings of 42 vertices.
// Record their longitudinal position before simplification. Spatial guesses
// would switch left and right at the crossing, especially inside the cuffs.
function control(part,i){
  switch(part.name){
    case 'FoldedArms_cloth':
      assert.equal(part.n,2*83*42);
      return Math.floor(i/42);
    case 'FoldedArms_skin':
      assert.equal(part.n,51284);
      return i<24998?166:167;
    case 'FoldedArms_leather':return i<336||i>=672&&i<840?166:167;
    case 'FoldedArms_silk':
    case 'FoldedArms_metal':
    case 'FoldedArms_light':return i<part.n/2?166:167;
    case 'Treasure_wax':
    case 'Treasure_metal':return 168;
    case 'Headphones_leather':return i>=2504?169:0;
    default:
      assert.notEqual(part.group,'FoldedArms',part.name);
      return 0;
  }
}
function compact(p){
  const {n,xyz,rgb,norm,warm,material,tri,deltas}=p;
  const attr=new Float32Array(n*6);
  const skin=/skin|Porcelain/.test(material);
  const gloss=/gold|metal|wax|Nacre|silk|Light|light|irises/.test(material);
  const face=p.name==='Mogu · face';
  const eyes=deltas.length&&!face;
  const weight=skin?.38:eyes?.065:.27;
  const lock=new Uint8Array(n);
  for(let i=0;i<n;i++){
    for(let j=0;j<3;j++){
      attr[i*6+j]=norm[i*3+j];
      attr[i*6+j+3]=rgb[i*3+j]*(1-weight*ao[p.start+i]/255);
    }
    // Keep every lip vertex when reducing the cheeks.
    if(face&&deltas.some(d=>Math.abs(d.values[i*3+1])>.00005))lock[i]=1;
  }
  const rate=face?.225:p.name==='FoldedArms_skin'?.24:/Foot_skin/.test(p.name)?.074:
    eyes?(/Iris/.test(p.name)?.11:.65):n<180?1:n<900?.46:.155;
  const target=3*Math.min(tri.length/3,Math.max(40,Math.floor(tri.length*rate/3)));
  let indices=tri,error=0;
  if(target<tri.length){
    [indices,error]=opt.simplifyWithAttributes(tri,xyz,3,attr,6,
      [.004,.004,.004,.021,.021,.021],lock,target,.012,['Regularize']);
  }
  const [map,m]=opt.compactMesh(indices);
  assert(m>0&&indices.length>0,p.name);
  const buf=Buffer.alloc(m*15),morph=[],skinWeights=[];
  for(let i=0;i<n;i++){
    if(i>=map.length||map[i]>=m)continue;
    const k=map[i]*15;
    buf[k+14]=control(p,i);
    if(p.name==='FoldedArms_skin'&&digitSource[i*5]){
      assert.equal(buf[k+14],167);
      skinWeights.push([map[i],digitSource.subarray(5*i,5*i+5)]);
    }
    for(let j=0;j<3;j++){
      buf.writeInt16LE(Math.round(16384*xyz[3*i+j]),k+2*j);
      buf.writeInt8(Math.round(127*attr[i*6+j]),k+6+j);
      buf[k+9+j]=clip(attr[i*6+3+j]);
    }
    buf[k+12]=clip(warm[i]);
    buf[k+13]=skin?28:gloss?228:eyes?40:96;
    for(const d of deltas){
      const x=Math.round(d.values[i*3]*131072),y=Math.round(d.values[i*3+1]*131072),z=Math.round(d.values[i*3+2]*131072);
      if(x||y||z)morph.push([map[i],d.id,x,y,z]);
    }
  }
  if(p.n>6000)console.log(p.name,p.n,m,indices.length/3,error.toFixed(4),morph.length);
  return {m,indices,buf,morph,skinWeights};
}
let vertices=0,faces=0,shapes=0;
function group(name){
  const meshes=parts.filter(p=>name===p.group).map(compact);
  const nv=meshes.reduce((n,m)=>n+m.m,0);
  const ni=meshes.reduce((n,m)=>n+m.indices.length,0);
  const nd=meshes.reduce((n,m)=>n+m.morph.length,0);
  assert(nv&&nv<65536&&ni%3===0);
  vertices+=nv;faces+=ni/3;shapes+=nd;
  const buf=Buffer.alloc(ni*2+nd*9);
  let last=0,base=0,at=0,shape=ni*2;
  for(const mesh of meshes){
    for(const [index,digits]of mesh.skinWeights){
      assert.equal(name,'FoldedArms');
      const binding=Buffer.alloc(7);
      binding.writeUInt16LE(base+index,0);digits.copy(binding,2);
      hand.push(binding);
    }
    for(const index of mesh.indices){
      assert(index<mesh.m);
      const i=base+index;
      buf.writeUInt16LE((i-last)&65535,at);
      at+=2;last=i;
    }
    for(const [index,key,x,y,z]of mesh.morph){
      buf.writeUInt16LE(index+base,shape);
      buf[shape+2]=key;
      buf.writeInt16LE(x,shape+3);buf.writeInt16LE(y,shape+5);buf.writeInt16LE(z,shape+7);
      shape+=9;
    }
    base+=mesh.m;
  }
  assert.equal(shape,buf.length);
  return Buffer.concat([bytes(Uint32Array.of(nv,ni,nd)),...meshes.map(m=>m.buf),buf]);
}
const blocks=groups.map(group);
const track=Buffer.alloc(motion.length/2);
for(let i=0;i<motion.length;i+=4)track.writeInt16LE(Math.round(32767*motion.readFloatLE(i)),i/2);
assert(hand.length>500);
const header=Buffer.from(JSON.stringify({groups,keys,fps,length,fingers,weights:hand.length}));
const raw=Buffer.concat([Buffer.from('MG03'),bytes(Uint32Array.of(header.length)),header,track,...blocks,...hand]);
const packed=gzipSync(raw,{level:9});
writeFileSync(out,packed);
console.log('RESULT',vertices,faces,shapes,packed.length);
