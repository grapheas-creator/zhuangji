// 墨桀手办的动作。父子骨骼的原点在同一套 Y 轴向上的模型坐标里。
// 只在打开手办柜时构造骨架，关闭时连同骨骼纹理一起释放。
window.WCGestures=(()=>{
  'use strict';

  function create(data,parts,paint){
    const {groups,bones,shapes,moves,fps}=data;
    if(!moves||!bones.length||!fps||groups.length!==parts.length)throw Error('动作包不完整');
    const all=[],origin=new Map(),byName=new Map();
    for(const [name,parent,x,y,z] of bones){
      const joint=new THREE.Bone();
      joint.name=name;
      const pivot=new THREE.Vector3(x,y,z);
      origin.set(joint,pivot);
      byName.set(name,joint);
      joint.position.copy(pivot);
      if(parent>=0){
        joint.position.sub(origin.get(all[parent]));
        all[parent].add(joint);
      }
      all.push(joint);
    }
    const root=all[0],hips=byName.get('Hips'),restHip=hips.position.clone();
    root.updateMatrixWorld(true);
    const skeleton=new THREE.Skeleton(all);
    const meshes=parts.map((geo,g)=>{
      const n=geo.getAttribute('position').count;
      if(groups[g].length!==n)throw Error('骨骼与网格版本不符');
      const joints=new Uint8Array(n*4),weights=new Uint8Array(n*4);
      for(let i=0;i<n;i++){
        const [a,b,w]=groups[g][i];
        joints[4*i]=a;joints[4*i+1]=b;
        weights[4*i]=w;weights[4*i+1]=255-w;
      }
      geo.setAttribute('skinIndex',new THREE.BufferAttribute(joints,4));
      geo.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4,true));
      const obj=new THREE.SkinnedMesh(geo,paint);
      obj.frustumCulled=false;
      obj.bind(skeleton,new THREE.Matrix4());
      return obj;
    });

    // Only the vertices under the lashes and around the mouth change
    // shape. Skinning still runs on the GPU for all three meshes.
    const pos=parts[0].getAttribute('position');
    pos.setUsage(THREE.DynamicDrawUsage);
    const face=Object.entries(shapes);
    let begin=pos.array.length,end=0;
    for(const [,rows] of face)for(const [i] of rows){
      begin=Math.min(begin,i*3);end=Math.max(end,i*3+3);
    }
    if(end>pos.array.length||begin>=end)throw Error('表情索引越界');
    const rest=pos.array.slice(begin,end);
    const shift=all.length*3,eyes=shift+3;
    const slots=new Map([['Shift',shift]]);
    all.forEach((bone,i)=>slots.set(bone.name,i*3));
    face.forEach(([name],i)=>slots.set(name,eyes+i));
    const applied=new Float32Array(eyes+face.length),previous=applied.slice(),next=applied.slice();
    const library={};
    for(const [look,actions] of Object.entries(moves)){
      library[look]={};
      for(const [name,clip] of Object.entries(actions)){
        const curves=Object.entries(clip.curves).map(([k,keys])=>{
          const offset=slots.get(k);
          if(offset==null||keys.length<2)throw Error('动作曲线不完整');
          return {offset,keys};
        });
        library[look][name]={n:clip.n,curves};
      }
    }
    let clips,action,time,blend;
    function apply(){
      next.fill(0);
      for(const {offset,keys} of clips[action].curves){
        let lo=0,hi=keys.length-1;
        while(hi-lo>1){
          const mid=(hi+lo)>>1;
          if(keys[mid][0]>time)hi=mid;
          else lo=mid;
        }
        const a=keys[lo],b=keys[hi],t=(time-a[0])/(b[0]-a[0]);
        for(let j=1;j<a.length;j++)next[offset+j-1]=a[j]+(b[j]-a[j])*t;
      }
      if(blend<1){
        const t=blend*blend*(3-2*blend);
        for(let i=0;i<next.length;i++)next[i]=previous[i]+(next[i]-previous[i])*t;
      }
      const rad=Math.PI/180;
      for(let j=0,k=0;j<all.length;j++,k+=3){
        all[j].rotation.set(next[k]*rad,next[k+1]*rad,next[k+2]*rad,'XYZ');
      }
      hips.position.fromArray(next,shift).add(restHip);
      let changed=false;
      for(let i=eyes;i<next.length;i++)if(next[i]!==applied[i]){changed=true;break;}
      if(changed){
        const xyz=pos.array;
        xyz.set(rest,begin);
        for(let i=0;i<face.length;i++){
          const amount=next[eyes+i]/32768;
          if(!amount)continue;
          for(const [index,x,y,z] of face[i][1]){
            xyz[index*3]+=amount*x;
            xyz[index*3+1]+=amount*y;
            xyz[index*3+2]+=amount*z;
          }
        }
        if(pos.clearUpdateRanges&&pos.addUpdateRange){
          pos.clearUpdateRanges();pos.addUpdateRange(begin,end-begin);
        }
        pos.needsUpdate=true;
      }
      applied.set(next);
    }

    function dress(look){
      clips=library[look]||library.base;
      action='idle';time=0;blend=1;
      apply();
    }
    function play(key){
      if(!clips[key])return;
      previous.set(applied);
      action=key;time=blend=0;
    }
    function advance(ms){
      time+=ms*fps/1000;
      blend=Math.min(1,blend+ms/260);
      if(time>=clips[action].n){
        time-=clips[action].n;
        action='idle';
      }
      apply();
      return action;
    }
    // Keep the point light and the close-up camera on the moving prop.
    function follow(name,anchor,out){
      out.fromArray(anchor);
      for(let b=byName.get(name);b&&b!==root;b=b.parent){
        const p=origin.get(b);
        out.sub(p).applyQuaternion(b.quaternion).add(p);
      }
      return out.add(hips.position).sub(restHip);
    }
    return {root,meshes,dress,play,advance,follow,dispose:()=>skeleton.dispose()};
  }
  return {create};
})();
