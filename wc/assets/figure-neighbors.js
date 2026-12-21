// 节奏物语 · 街坊手办。每个角色共用一张收藏卡，各造型有各自的骨架和动作。
window.WCFriends=(()=>{
  'use strict';
  const names={wangcai:'旺财',ama:'不是阿妈'};
  const verbs={
    wangcai:['挥手','偷笑','吓一跳','低头','踩拍','眨眼','欢呼'],
    ama:['招呼','抿嘴笑','吓一跳','害羞','摇摆','眨眼','加油'],
    ama4:['抬爪','眯眼笑','弓背','舔爪','踩拍','眨眼','跳跃'],
    'ama-rest':['轻招','浅笑','回眸','舔爪','踩奶','眨眼','扑光'],
    pair:['问好','偷笑','吓一跳','躲一躲','合拍','暗号','欢呼']
  };
  const keys=['hello','laugh','startled','shy','beat','wink','cheer'];
  const is=k=>k==='wangcai'||k==='ama';
  const other=k=>k==='ama'?'wangcai':'ama';
  const variant=(k,four)=>k==='ama'&&four?(four==='rest'?'ama-rest':'ama4'):k;
  const path=(k,four)=>'figure-'+variant(k,four);
  // 保留旧档的 four 和 standing。坐姿同属一件收藏品。
  function form(s,k){
    if(k!=='ama')return false;
    const pose=s.life?.figureForms?.ama;
    return pose==='rest'?'rest':pose==='four';
  }
  const actions=(k,four,pair)=>Object.fromEntries(keys.map((x,i)=>[x,verbs[pair?'pair':variant(k,four)][i]]));
  const together=s=>Object.keys(names).every(k=>s.life?.figures?.[k]===true);
  // 世界静止坐标，跟踪前转换到各个头部骨骼的局部坐标。
  const framing={
    wangcai:{face:[0,1.13,.06],center:.731,radius:.94,width:.61,close:.435},
    ama:{face:[0,1.262,.063],center:.731,radius:.94,width:.555,close:.354},
    ama4:{face:[0,.989,.478],center:.601,radius:.834,width:.55,close:.416},
    'ama-rest':{face:[.036,.976,.411],center:.608,radius:.844,width:.68,close:.434}
  };
  // 只从资源清单已经验过的 GLB 加载，不让手办发起外部请求。
  async function read(bytes,k,four,base){
    const T=window.THREE;
    const manager=new T.LoadingManager();
    manager.setURLModifier(uri=>{
      if(!uri.startsWith('blob:')&&!uri.startsWith('data:'))throw Error('手办需要内嵌资源');
      return uri;
    });
    const {scene:model,animations}=await new WCGLTFLoader(manager).parseAsync(bytes,'');
    const mixer=new T.AnimationMixer(model),clips=new Map();
    const id=variant(k,four),fr=framing[id],root=new T.Group();
    const focus=model.getObjectByName('Head')||model;
    model.updateMatrixWorld(true);
    const pivot=focus.worldToLocal(new T.Vector3(...fr.face));
    root.add(model);
    const stand=base.clone();
    stand.visible=true;
    if(four==='rest')stand.scale.set(1.26,1,1.40);
    else if(four)stand.scale.set(1.19,1,1.72);
    else if(k==='wangcai')stand.scale.set(1.085,1,1.085);
    root.add(stand);
    for(const clip of animations){
      const action=mixer.clipAction(clip);
      if(clip.name!=='idle'){
        action.setLoop(T.LoopOnce,1);
        action.clampWhenFinished=true;
      }
      clips.set(clip.name,action);
    }
    if(!['idle',...keys].every(name=>clips.has(name)))throw Error(id+' 缺少动作');
    let current,gesture,queued='',blendUntil=0;
    function play(name){
      const next=clips.get(name);
      if(!next)return;
      if(four&&current){
        // 同一动作不从头抽回前爪。连点只保留最后一次切换，等双爪落地再接动作。
        queued='';
        if(next===current)return;
        const phase=current.time/current.getClip().duration;
        const aloft=four==='rest' ? gesture==='cheer'&&phase>.18&&phase<.75
          : gesture==='cheer'&&phase>.22&&phase<.59;
        if(mixer.time<blendUntil||aloft){
          queued=name;
          return;
        }
      }
      const fade=current&&current!==next;
      const midway=four&&fade&&gesture!=='idle'&&current.time<current.getClip().duration-.145;
      const seconds=midway ? .375 : .145;
      if(fade)current.fadeOut(seconds);
      next.reset().setEffectiveWeight(1);
      if(fade)next.fadeIn(seconds);
      blendUntil=mixer.time+(fade?seconds:0);
      next.play();current=next;gesture=name;
    }
    function reset(){
      mixer.stopAllAction();current=null;queued='';blendUntil=0;
      play('idle');mixer.update(0);
    }
    function advance(seconds){
      mixer.update(seconds);
      if(queued&&mixer.time>=blendUntil)play(queued);
      else if(gesture!=='idle'&&current.time>=current.getClip().duration-.145)play('idle');
      return queued||gesture;
    }
    function dispose(){
      mixer.stopAllAction();mixer.uncacheRoot(model);
      model.traverse(o=>o.skeleton?.dispose());
    }
    return {root,model,stand,k,four,fr,play,advance,reset,dispose,head:v=>focus.localToWorld(v.copy(pivot))};
  }

  // 第一只做起手，第二只稍后回应。两个底座各自旋转，侧面不会互相挡住。
  function arrange(primary,guest){
    const figures=guest?[primary,guest]:[primary];
    const {fr}=primary;
    const four=figures.some(f=>f.four);
    const gap=guest?(four ? .596 : .528):0;
    const reply={hello:'hello',laugh:'shy',startled:'laugh',shy:'wink',beat:'beat',wink:'wink',cheer:'cheer'};
    let current='idle',wait=0,answer='',touch=0;
    const target=new THREE.Vector3();
    function dress(){
      current='idle';answer='';wait=touch=0;
      for(const f of figures)f.reset();
    }
    function play(what){
      if(!keys.includes(what))return;
      current=what;
      primary.play(what);
      if(guest){
        answer=reply[what];
        wait=what==='beat'?0:what==='cheer'?.145:.38;
        if(!wait){guest.play(answer);answer='';}
        else guest.play('idle');
      }
    }
    function advance(ms){
      const dt=ms/1000;
      let busy=primary.advance(dt)!=='idle';
      if(guest){
        if(answer&&(wait-=dt)<=0){guest.play(answer);answer='';}
        busy=guest.advance(dt)!=='idle'||busy;
      }
      if(!busy&&!answer)current='idle';
      return current;
    }
    function hit(camera,x,y){
      if(y>.16)return touch++%2?'wink':'laugh';
      if(y<-.38)return touch++%2?'cheer':'beat';
      if(guest)return x<0?'hello':'startled';
      return ['hello','shy','startled','cheer'][touch++%4];
    }
    function frame(angle){
      let width=0;
      for(const f of figures){
        const side=f===primary?-1:1;
        const yaw=angle-(guest?side*(f.four ? .5 : .21):0);
        f.root.position.x=side*gap;
        f.root.rotation.y=yaw;
        const edge=f.four==='rest' ? Math.max(f.fr.width,Math.hypot(.52*Math.cos(yaw),.725*Math.sin(yaw))+.1)
          : f.four ? Math.max(.5,Math.hypot(.48*Math.cos(yaw),.86*Math.sin(yaw))+.07) : f.fr.width;
        width=Math.max(width,gap+edge);
      }
      return {width,radius:guest?.954:fr.radius,center:guest?.719:fr.center,close:fr.close};
    }
    return {dress,play,advance,hit,frame,head:()=>primary.head(target),includes:o=>figures.includes(o)};
  }
  return {names,is,keys,other,path,form,actions,together,read,arrange};
})();
