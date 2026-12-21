// 某菇 · 夜曲。Blender 烘焙呼吸和表情，手机实时计算手臂、手指和唱片的姿势。
// 二进制格式与 tools/figure/nocturne.mjs 成对维护，解压和显存分配仅在购入后发生。
window.WCNocturne=(()=>{
  'use strict';
  function lacquer(rig,hand=false){
    return new THREE.ShaderMaterial({
      defines:hand?{ARTICULATED_HAND:1}:{},
      side:THREE.DoubleSide,
      uniforms:{blush:{value:0},realQ:{value:rig.real},dualQ:{value:rig.dual},light:{value:0},
        release:{value:0},spread:{value:0},seam:{value:rig.seam},liftArm:{value:0}},
      vertexShader:`attribute vec3 pigment;
        attribute vec2 varnish;
        attribute vec3 binding;
        uniform vec4 realQ[32],dualQ[32];
        #ifdef ARTICULATED_HAND
          attribute vec4 more;
          attribute vec4 seamRest;
          attribute vec3 seamMix;
          uniform mat4 seam;
          uniform float liftArm;
          uniform float release,spread;
        #endif
        vec3 rotateBy(vec4 r,vec3 p){return p+2.*cross(r.xyz,cross(r.xyz,p)+r.w*p);}
        varying vec3 ink,N;
        varying vec2 finish;
        void main(){
          int i=int(binding.x),j=int(binding.y);
          float k=binding.z;
          vec4 r0=realQ[i],r1=realQ[j];
          float f=dot(r0,r1)<0.?-k:k;
          float w=1.-k;
          #ifdef ARTICULATED_HAND
            w-=more.y+more.w;
          #endif
          vec4 r=w*r0+f*r1;
          vec4 d=w*dualQ[i]+f*dualQ[j];
          #ifdef ARTICULATED_HAND
            if(more.y>0.){
              int a=int(more.x),b=int(more.z);
              float x=dot(r0,realQ[a])<0.?-more.y:more.y;
              float y=dot(r0,realQ[b])<0.?-more.w:more.w;
              r+=x*realQ[a]+y*realQ[b];
              d+=x*dualQ[a]+y*dualQ[b];
            }
          #endif
          float norm=inversesqrt(dot(r,r));
          r*=norm;
          d*=norm;
          vec3 point=rotateBy(r,position)+2.*(r.w*d.xyz-d.w*r.xyz+cross(r.xyz,d.xyz));
          N=normalMatrix*rotateBy(r,normal);
          ink=pigment;
          #ifdef ARTICULATED_HAND
            if(seamRest.w>0.){
              vec3 current=rotateBy(r,seamRest.xyz)+2.*(r.w*d.xyz-d.w*r.xyz+cross(r.xyz,d.xyz));
              vec3 next=(seam*vec4(seamMix,1.)).xyz;
              point+=(next-current)*(seamRest.w*liftArm);
              // Keep the soft cloth just outside the record jacket, even
              // while the hands carry it towards the viewer.
              vec4 album=realQ[8],ad=dualQ[8];
              vec3 origin=2.*(album.w*ad.xyz-ad.w*album.xyz+cross(album.xyz,ad.xyz));
              vec3 nearCase=rotateBy(vec4(-album.xyz,album.w),point-origin);
              vec3 u=vec3(.978,-.209,-.023),v=vec3(.206,.974,-.177),f=vec3(.059,.166,.984);
              vec3 gap=vec3(dot(nearCase,u)+.318,dot(nearCase,v)-.798,.294-dot(nearCase,f));
              float k=smoothstep(.01,.614,seamMix.y);
              vec3 dir=normalize(vec3(1.-k,3.05*k*(1.-k)+.19,k*k));
              vec3 cut=gap/max(dir,vec3(.008));
              float depth=min(cut.x,min(cut.y,cut.z));
              float hem=clamp(depth,0.,.060)*min(1.,1.45*seamRest.w)*(1.-smoothstep(.645,.89,seamMix.y));
              point+=rotateBy(album,dir.z*f-dir.x*u-dir.y*v)*hem;
            }
            // Lift the baked shadow cast by the other sleeve as the palm opens.
            if(i>=15&&varnish.y<.14){
              float shadow=1.-smoothstep(.45,.83,ink.r);
              ink=mix(ink,vec3(.975,.803,.783),shadow*release*.71);
              // Unfold the palm pad under the middle knuckles. Do this in
              // palm space so changing the wrist angle cannot pull the cuff.
              if(spread>0.){
                vec4 hand=realQ[15],h=dualQ[15];
                vec3 anchor=2.*(hand.w*h.xyz-h.w*hand.xyz+cross(hand.xyz,h.xyz));
                vec3 local=rotateBy(vec4(-hand.xyz,hand.w),point-anchor);
                vec3 v=(local-vec3(.037,.862,.175))/vec3(.016,.026,.014);
                float pad=spread*exp(-dot(v,v));
                point+=rotateBy(hand,vec3(-.005,0.,.0065)*pad);
              }
            }
          #endif
          finish=varnish;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
        }`,
      fragmentShader:`uniform float blush,light;
        varying vec3 ink,N;
        varying vec2 finish;
        void main(){
          vec3 n=normalize(N);
          if(!gl_FrontFacing)n=-n;
          vec3 base=mix(ink,vec3(.99,.41,.48),finish.x*blush*.32);
          float soft=smoothstep(-.69,.91,dot(n,vec3(-.46,.59,.66)));
          vec3 lit=mix(vec3(.748,.735,.814),vec3(1.069,1.048,1.031),soft);
          float edge=1.-clamp(n.z,0.,1.);
          float rim=edge*edge*smoothstep(-.17,.85,n.y+.75*n.x);
          float glaze=pow(max(0.,dot(n,vec3(-.245,.311,.918))),mix(19.,67.,finish.y));
          vec3 shine=vec3(.67,.72,1.)*(.011+.028*edge)+
            vec3(1.,.82,.71)*(.205*rim+(.022+.241*finish.y)*glaze);
          vec3 col=base*lit+shine*(1.-.46*base);
          col+=light*(rim*vec3(.41,.18,.28)+.043*vec3(.95,.5,.87));
          vec3 over=max(col-.875,vec3(0.));
          gl_FragColor=vec4(col-over+over/(1.+over*4.),1.);
        }`
    });
  }
  function create(buffer){
    const data=new DataView(buffer);
    const check=valid=>{if(!valid)throw Error('某菇模型数据不完整');};
    check(data.getUint32(0)===0x4d473033);
    const size=data.getUint32(4,true);
    const {groups,keys,fps,length,fingers,weights}=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,size)));
    check(groups.length===18&&keys.length===12&&keys[11]==='Warmth'&&fps===15&&length===180);
    check(fingers.length===15&&weights>0&&fingers.every(f=>f.length===6&&f.every(Number.isFinite)));
    let at=8+size;
    const i16=()=>{const n=data.getInt16(at,true);at+=2;return n;};
    const u32=()=>{const n=data.getUint32(at,true);at+=4;return n;};
    // 两段各 12 秒，最后一帧复制首帧，方便在循环交界处插值。
    const start=groups.length*7,stride=start+keys.length;
    const track=new Float32Array(2*(length+1)*stride);
    for(let i=0;i<track.length;i++)track[i]=i16()/32767;
    const moves=WCNocturneMotion,rig=moves.make(fingers);
    const material=lacquer(rig),limbs=lacquer(rig,true),root=new THREE.Group();
    const parts=groups.map(name=>{
      const n=u32(),count=u32(),shapes=u32();
      check(n>0&&n<65536&&count%3===0&&at+15*n+2*count+9*shapes<=data.byteLength);
      const xyz=new Float32Array(n*3),normal=new Int8Array(n*3);
      const rgb=new Uint8Array(n*3),finish=new Uint8Array(n*2),binding=new Float32Array(n*3);
      const cuff=name==='FoldedArms';
      const seamRest=cuff?new Float32Array(n*4):null,seamMix=cuff?new Float32Array(n*3):null;
      for(let i=0;i<n;i++){
        for(let j=0;j<3;j++)xyz[i*3+j]=i16()/16384;
        for(let j=0;j<3;j++)normal[i*3+j]=data.getInt8(at++);
        for(let j=0;j<3;j++)rgb[i*3+j]=data.getUint8(at++);
        finish[i*2]=data.getUint8(at++);
        finish[i*2+1]=data.getUint8(at++);
        const code=data.getUint8(at++);
        check(code<=169);
        if(cuff){
          const arc=moves.sleeveGuide(code);
          if(arc){seamRest.set(arc.slice(0,4),i*4);seamMix.set(arc.slice(4),i*3);}
        }
        binding.set(moves.binding(name,code,xyz[i*3],xyz[i*3+1],xyz[i*3+2]),i*3);
      }
      const indices=new Uint16Array(count);
      for(let i=0,last=0;i<count;i++){
        last=(last+i16())&65535;
        check(last<n);
        indices[i]=last;
      }
      const geometry=new THREE.BufferGeometry(),position=new THREE.BufferAttribute(xyz,3);
      geometry.setAttribute('position',position);
      if(cuff){
        geometry.setAttribute('seamRest',new THREE.BufferAttribute(seamRest,4));
        geometry.setAttribute('seamMix',new THREE.BufferAttribute(seamMix,3));
      }
      geometry.setAttribute('binding',new THREE.BufferAttribute(binding,3));
      geometry.setAttribute('normal',new THREE.BufferAttribute(normal,3,true));
      geometry.setAttribute('pigment',new THREE.BufferAttribute(rgb,3,true));
      geometry.setAttribute('varnish',new THREE.BufferAttribute(finish,2,true));
      geometry.setIndex(new THREE.BufferAttribute(indices,1));
      const mesh=new THREE.Mesh(geometry,name==='FoldedArms'?limbs:material);
      mesh.name=name;
      mesh.frustumCulled=false;
      root.add(mesh);
      if(!shapes)return {mesh};
      position.setUsage(THREE.DynamicDrawUsage);
      const base=xyz.slice(),vertex=new Uint32Array(shapes),key=new Uint8Array(shapes);
      const delta=new Float32Array(shapes*3);
      for(let i=0;i<shapes;i++){
        vertex[i]=(i16()&65535)*3;
        key[i]=data.getUint8(at++);
        check(vertex[i]<xyz.length&&key[i]<keys.length-1);
        for(let j=0;j<3;j++)delta[i*3+j]=i16()/131072;
      }
      // 只有头部含有形变。其余 17 组在动画期间不回传顶点。
      function deform(pose){
        xyz.set(base);
        for(let i=0;i<shapes;i++){
          const weight=pose[start+key[i]];
          if(!weight)continue;
          const v=vertex[i],d=i*3;
          xyz[v]+=delta[d]*weight;
          xyz[v+1]+=delta[d+1]*weight;
          xyz[v+2]+=delta[d+2]*weight;
        }
        position.needsUpdate=true;
      }
      return {mesh,deform};
    });
    // Only the fingers use more than two influences. All other mesh blocks
    // keep the cheaper two-bone shader and need no additional attributes.
    check(at+7*weights===data.byteLength);
    const lock=root.getObjectByName('Side_R');
    const arm=root.getObjectByName('FoldedArms').geometry;
    const bind=arm.getAttribute('binding'),more=new THREE.BufferAttribute(new Float32Array(bind.count*4),4);
    const bone=n=>n?16+n:15;
    for(let k=0;k<weights;k++){
      const i=data.getUint16(at,true);at+=2;
      check(i<bind.count&&bind.getX(i)===15);
      const ab=data.getUint8(at++),cd=data.getUint8(at++);
      const b=data.getUint8(at++),c=data.getUint8(at++),d=data.getUint8(at++);
      check(b+c+d<=255&&b>=c&&c>=d);
      bind.setXYZ(i,bone(ab>>4),bone(ab&15),b/255);
      more.setXYZW(i,bone(cd>>4),c/255,bone(cd&15),d/255);
    }
    arm.setAttribute('more',more);
    const stage=WCNocturneStage.make(root,root.getObjectByName('Treasure'));
    const pose=new Float32Array(stride),from=pose.slice();
    const clips={hello:[60,96],laugh:[90,139],startled:[11,60],shy:[0,length]};
    const ease=x=>x*x*(3-2*x);
    let idle=0,action='idle',time=0;
    let current=moves.sample('idle',0),prior=null,blendTime=0,bridge='',source='';
    function sample(frame,mix){
      const n=Math.floor(frame),f=frame-n,a=stride*n;
      for(let i=0;i<stride;i++){
        const v=track[a+i]*(1-f)+track[a+i+stride]*f;
        pose[i]+=(v-pose[i])*mix;
      }
    }
    function expression(a){
      const strength=(channel,amount)=>{pose[start+channel]=Math.max(pose[start+channel],Math.min(1,amount));};
      strength(3,a.down);
      strength(1,a.glance);
      strength(2,-a.glance);
      strength(7,a.smile);
      strength(9,a.shape);
      strength(11,a.blush);
      if(a.blink>0){
        const b=Math.min(1,a.blink);
        const triangle=(u,w)=>Math.max(0,1-Math.abs(b-u)/w);
        const f=b<.32?b/.32:1;
        pose[start+4]=(1-f)*pose[start+4]+(b<.32?b/.32:triangle(.32,.36));
        pose[start+5]=(1-f)*pose[start+5]+(b>.68?(1-b)/.32:triangle(.68,.36));
        pose[start+6]=(1-f)*pose[start+6]+Math.max(0,(b-.68)/.32);
      }
    }
    function advance(ms,clock){
      idle=(idle+ms*fps/1000)%length;
      time=Number.isFinite(clock)?Math.max(time,clock):time+ms/1000;
      if(time>=moves.durations[action]){action='idle';prior=null;}
      sample(idle,1);
      const a=moves.sample(action,time);
      source=action==='concert'?'phones':action;
      const clip=clips[action];
      if(clip){
        const [first,last]=clip,step=time*fps;
        sample(length+1+first+Math.min(last-first-.00001,step),ease(Math.min(1,Math.max(0,(last-first-step)/6))));
      }
      if(prior){
        const blend=ease(Math.min(1,time/blendTime));
        if(blend<1){
          if(bridge){
            // Follow the authored return arc until the next gesture can take over.
            const back=moves.returnArc(bridge,prior.arc,time);
            const release=ease(Math.min(1,time/.30));
            const arrive=ease(Math.max(0,(time/blendTime-.49)/.51));
            // Another tap during the return still belongs to the outgoing arm.
            if(arrive<.5)source=bridge;
            for(const k in a){
              const out=prior[k]+(back[k]-prior[k])*release;
              a[k]=out+(a[k]-out)*arrive;
            }
          }else{
            const withdraw=Math.abs(a.release-prior.release);
            for(const k in a)a[k]=prior[k]*(1-blend)+a[k]*blend;
            a.handZ+=.285*blend*(1-blend)*withdraw;
            const turn=prior.palm*blend*(1-blend);
            a.handPitch-=.8*turn;
            a.handYaw+=.32*turn;
          }
          for(let i=0;i<stride;i++)pose[i]=from[i]*(1-blend)+pose[i]*blend;
        }else prior=null;
      }
      current=a;
      expression(a);
      for(let i=0;i<parts.length;i++){
        const {mesh,deform}=parts[i],k=7*i;
        mesh.position.fromArray(pose,k);
        mesh.quaternion.fromArray(pose,k+3).normalize();
        if(deform)deform(pose);
      }
      rig.poseFrame(a);
      const pin=rig.hair.base;
      lock.position.add(pin.clone().sub(pin.clone().applyQuaternion(rig.hair.pull)).applyQuaternion(lock.quaternion));
      lock.quaternion.multiply(rig.hair.pull);
      root.rotation.y=a.spin;
      stage.update(a,time,rig.joints[9]);
      material.uniforms.blush.value=pose[stride-1];
      limbs.uniforms.release.value=a.release;
      limbs.uniforms.liftArm.value=ease(Math.min(1,Math.hypot(a.handX,a.handY,a.handZ)/.134));
      limbs.uniforms.spread.value=a.spread;
      limbs.uniforms.light.value=material.uniforms.light.value=Math.min(1,a.glow);
      return action;
    }
    function dress(){idle=time=0;prior=null;action='idle';advance(0);}
    function play(key){
      if(!Object.prototype.hasOwnProperty.call(moves.durations,key))return;
      prior={...current};
      prior.orbit=Math.atan2(Math.sin(prior.orbit),Math.cos(prior.orbit));
      // A floating record and a fully extended hand need time to travel home.
      blendTime=.31+.13*Math.abs(prior.spin)+.06*Math.abs(prior.palm)+.14*prior.release+.14*prior.open+
        .18*prior.part+.09*prior.vinyl+.34*Math.abs(prior.lift);
      bridge=prior.arc>.19&&moves.gestures[source]?source:'';
      if(bridge){
        const handTime=moves.gestures[key] ? .82 : .12+prior.arc*moves.gestures[bridge].fall;
        blendTime=Math.max(blendTime,handTime);
      }
      from.set(pose);time=0;action=key;
    }
    // Locate the same point after its armature transform, the original breathing track and camera rotation.
    function locate(name,joint,x,y,z,out){
      const T=rig.joints[joint];
      return root.getObjectByName(name).localToWorld(out.set(x,y,z).applyQuaternion(T.r).add(T.t));
    }
    function hit(camera,x,y){
      const p=new THREE.Vector3();
      let best=1,action='hello';
      for(const [key,name,joint,px,py,pz,r]of [
        ['phones','Headphones',1,0,1.106,.083,.105],['orbit','Treasure',8,-.025,.966,.13,.105],
        ['offer','FoldedArms',12,-.109,.95,.143,.06],
        ['cheer','FoldedArms',15,.025,.855,.189,.085],['hide','Hood',2,0,1.392,0,.23],
        ['laugh','Head',2,0,1.242,.116,.124],['turn','Cape',5,0,.55,0,.318],
        ['bow','Skirt',0,0,.193,0,.234]
      ]){
        locate(name,joint,px,py,pz,p).project(camera);
        // The hood and face overlap. Use the closest target in projection,
        // even when the player is inspecting the face or turning the stand.
        const d=Math.hypot((p.x-x)*(camera.right-camera.left),(p.y-y)*(camera.top-camera.bottom))/(2*r);
        if(d<best){best=d;action=key;}
      }
      return action;
    }
    return {root,dress,play,advance,locate,hit,get shot(){return current;},get time(){return time;}};
  }
  return {create};
})();
