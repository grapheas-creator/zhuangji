// 柜台陈列静态样品，只为已购款解压模型和创建 WebGL 上下文。
window.WCFigure=(()=>{
  'use strict';
  let current=null;
  const seasons=['pilot','lantern','vr','lamp'];
  const friends=WCFriends;
  const labels={pilot:'飞行夹克',lantern:'灯会裙装',vr:'VR 同游',lamp:'爪印灯',nocturne:'某菇 · 夜曲',wangcai:'旺财 · 下班啦',ama:'不是阿妈 · 偷闲'};
  const businessPrices={pilot:48800,lantern:88800,vr:138800,lamp:228800,nocturne:188800};
  const sayings={
    wangcai:'她说只在门口等五分钟。我把尾巴做成了等不及的样子。',
    ama:'她把两杯奶茶都留在了柜台上。空出来的这只爪子，正好招呼你。',
    pilot:'她说这副风镜是防风的。可她一次也没拉下来过。',
    lantern:'裙子缝了三回。头两回忘了给尾巴留洞。',
    vr:'她说只玩十分钟。天都亮了。',
    lamp:'爪印是旺财的。我只借了个模子。',
    nocturne:'这张唱片我没卖。你要是想听，来找我。'
  };
  const lamp=[-.305,1.015,.236],controller=[-.264,1.182,.209];
  const actions={hello:'招手',laugh:'偷笑',startled:'吓一跳',shy:'委屈'};
  const groups=WCNocturneMotion.groups;
  const listening=Object.assign({},...groups.map(g=>g.items));
  const special=k=>k==='nocturne';
  const character=k=>friends.names[k]||(special(k)?'某菇':'墨桀');
  const caption=k=>seasons.includes(k)?'墨桀 · '+labels[k]:labels[k];
  function available(book,k,rhythm=false){
    if(friends.is(k))return rhythm&&!!book.completed?.mini;
    return special(k)||k==='pilot'||k==='lantern'||(k==='vr'&&book.completed?.quiet)||(k==='lamp'&&book.completed?.lamp);
  }
  const story=k=>k==='vr'||k==='lamp';
  const model=k=>special(k)?'nocturne':story(k)?'figure-story':'figure';
  const still=(key,four=false)=>WCAssets.url(friends.is(key)?'assets/'+friends.path(key,four)+'.webp':special(key)?'assets/nocturne.webp':'assets/mojie-'+key+'.webp');
  const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
  // 软核按故事解锁，即使旧档没有完整的经营日历也能逛店。
  const known=s=>window.WCRhythm?.active&&s===state?!!s.story?.done?.g5:
    WCJournal.enabled(s)&&WCPeople.known(s,'mogu');
  const owns=(s,k)=>s.life?.figures?.[k]===true;
  const portrait=()=>`<i class="friend-face face-mogu"><img alt="" src="${WCPeople.picture('mogu')}"></i>`;
  function addShelf(root,s){
    if(!root||!known(s))return;
    const b=WCJournal.restore(s),visited=!!b.completed.mini;
    const n=seasons.filter(k=>owns(s,k)).length;
    const sub=!visited?'她捎来了一个小盒子。':
      (n===4?'全套收藏':'墨桀 '+n+' / 4')+(owns(s,'nocturne')?' · 夜曲已藏':' · 某菇「夜曲」');
    root.innerHTML=`<button data-figure-shop>${portrait()}<span>某菇的手办铺<small>${sub}</small></span>
      <b>${visited?'逛逛':'拆开看看'} ›</b></button>`;
    root.firstElementChild.onclick=()=>WCJournal.visitFigureShop(s);
  }
  function releaseNote(s,id){
    const k={quiet:'vr',lamp:'lamp'}[id];
    return k&&known(s)?'「生活」里，某菇的手办铺上新了「'+labels[k]+'」。':'';
  }
  function close(){
    if(!current)return false;
    current();
    return true;
  }

  // 由 tools/figure/export.py 生成。三个网格共用头、手、尾巴等细节。
  function readMesh(data){
    const view=new DataView(data);
    if(view.getUint32(0)!==0x4d4a3438)throw Error('手办资源版本不匹配');
    let at=4;
    const parts=[];
    for(let g=0;g<3;g++){
      const n=view.getUint32(at,true),count=view.getUint32(at+4,true);
      at+=8;
      if(!n||n>65535||!count||count%3||at+n*12+count*2>data.byteLength)throw Error('手办资源不完整');
      const pos=new Float32Array(n*3),norm=new Int8Array(n*3),paint=new Uint8Array(n*3);
      for(let i=0;i<n;i++,at+=12){
        for(let j=0;j<3;j++){
          pos[i*3+j]=view.getInt16(at+2*j,true)/16384;
          norm[i*3+j]=view.getInt8(at+6+j);
          paint[i*3+j]=view.getUint8(at+9+j);
        }
      }
      let last=0;
      const faces=new Uint16Array(count);
      for(let i=0;i<count;i++,at+=2){
        last=(last+view.getUint16(at,true))&65535;
        if(last>=n)throw Error('手办模型索引越界');
        faces[i]=last;
      }
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
      geo.setAttribute('normal',new THREE.BufferAttribute(norm,3,true));
      geo.setAttribute('pigment',new THREE.BufferAttribute(paint,3,true));
      geo.setIndex(new THREE.BufferAttribute(faces,1));
      parts.push(geo);
    }
    if(at!==data.byteLength)throw Error('手办资源长度不对');
    return parts;
  }

  function enamel(){
    // sRGB 顶点色已烘焙接触阴影，镜头空间做柔光和轮廓光。
    return new THREE.ShaderMaterial({
      side:THREE.DoubleSide,
      uniforms:{night:{value:0},source:{value:new THREE.Vector3(...lamp)}},
      vertexShader:`attribute vec3 pigment;
        varying vec3 ink, N, P;
        #include <skinning_pars_vertex>
        void main(){
          vec3 transformed=position, objectNormal=normal;
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <skinning_vertex>
          ink=pigment; P=transformed; N=normalMatrix*objectNormal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
        }`,
      fragmentShader:`varying vec3 ink,N,P;
        uniform float night;
        uniform vec3 source;
        void main(){
          vec3 n=normalize(N);
          if(!gl_FrontFacing)n=-n;
          float diffuse=smoothstep(-.68,.92,dot(n,vec3(-.52,.59,.61)));
          vec3 lit=mix(vec3(.745,.73,.805),vec3(1.073,1.051,1.03),diffuse);
          // Preserve the cream muzzle under the key light. The dark hair and
          // jacket pick up a narrow warm edge and a softer cool fill.
          float edge=1.-clamp(n.z,0.,1.);
          float rim=edge*edge*smoothstep(-.18,.85,n.y+.67*n.x);
          float gloss=pow(max(0.,dot(n,vec3(-.275,.312,.909))),31.);
          vec3 paint=ink*lit+(.022*edge+.012)*vec3(.70,.59,1.);
          vec3 shine=vec3(1.,.86,.7)*(.204*rim+.065*gloss);
          vec3 col=paint+shine*(1.-.46*ink);
          if(night>0.){
            vec3 delta=P-source;
            float d=length(delta);
            float glass=1.-smoothstep(.105,.126,length(delta*vec3(1.,1.,2.)));
            float spill=1./(1.+18.*dot(delta,delta));
            vec3 dusk=col*vec3(.69,.65,.87)+vec3(.016,.008,.048);
            dusk+=vec3(1.,.38,.24)*spill*(.075+.74*col);
            dusk+=glass*vec3(.29,.19,.12);
            col=mix(col,dusk,night);
          }
          vec3 over=max(col-.875,vec3(0.));
          gl_FragColor=vec4(col-over+over/(1.+over*4.),1.);
        }`,
    });
  }

  function pedestal(scene){
    const base=new THREE.Group();
    scene.add(base);
    const layers=[[.358,.366,.024,-.012,0xfff2ee],[.368,.371,.011,-.029,0xffc875],
      [.37,.36,.042,-.055,0xe983ab],[.361,.367,.012,-.082,0xffc875],[.367,.367,.009,-.092,0xffe1e6]];
    for(const [a,b,h,y,color] of layers){
      const m=new THREE.Mesh(new THREE.CylinderGeometry(a,b,h,64),new THREE.MeshLambertMaterial({color}));
      m.position.y=y;
      base.add(m);
    }
    const key=new THREE.DirectionalLight(0xfff4ec,2);
    key.position.set(-1,2,2);
    scene.add(new THREE.HemisphereLight(0xfffafa,0xffe6f5,1.9),key);
    // 半透明接触阴影紧贴底座上沿，不使用实时阴影贴图。
    const shadow=new THREE.Mesh(new THREE.PlaneGeometry(.54,.44),new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:'varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 p;void main(){gl_FragColor=vec4(.28,.08,.19,.38*(1.-smoothstep(.12,.5,length(p))));}'
    }));
    shadow.rotation.x=-Math.PI/2;
    shadow.position.set(.013,.0015,.03);
    base.add(shadow);
    return base;
  }

  function decorate(desk,s){
    const rhythm=desk?.id==='rhHome';
    const root=desk?.querySelector(rhythm?'.rh-ticket':'.pd-screen');
    if(!root||desk.classList.contains('film-guide'))return;
    root.querySelector(rhythm?'.rh-figure':'.pd-figure')?.remove();
    const k=s.journal?.figurine;
    if(!s.journal?.completed?.mini||!owns(s,k)||!available(s.journal,k,rhythm)||!known(s))return;
    const btn=document.createElement('button');
    btn.className=rhythm?'rh-figure':'pd-figure';
    btn.setAttribute('aria-label',seasons.includes(k)?'墨桀的手办 · '+labels[k]:labels[k]);
    btn.innerHTML=`<img src="${still(k,friends.form(s,k))}" alt="">`;
    btn.onclick=()=>open(s);
    root.appendChild(btn);
  }

  function open(s,pick){
    if(current||s!==state||!s?.journal?.completed?.mini||!known(s))return;
    const b=s.journal;
    const rhythm=!!window.WCRhythm?.active;
    const prices=rhythm?WCRhythmLife.figurePrices:businessPrices;
    const spot=rhythm?'故事页':'电脑桌面',remove=rhythm?'从故事页收起':'从桌面收起';
    const looks=Object.keys(labels).filter(k=>available(b,k,rhythm));
    let outfit=[pick,owns(s,b.figurine)&&b.figurine,looks.find(k=>owns(s,k)),'pilot'].find(k=>looks.includes(k));
    let four=friends.form(s,outfit),duet=false;
    const poseName=()=>four==='rest'?'rest':four?'four':'standing';
    const pal=()=>friends.is(outfit);
    const mate=()=>pal()&&owned()&&friends.together(s);
    const shortNames={pilot:'飞行',lantern:'灯会',vr:'VR',lamp:'爪印灯'};
    const lookName=k=>friends.names[k]||(special(k)?'某菇':rhythm?shortNames[k]:labels[k]);
    const actionNames={...listening,beat:'踩拍',wink:'眨眼'};
    const el=document.createElement('div');
    el.id='figureView';
    el.setAttribute('role','dialog');
    el.setAttribute('aria-modal','true');
    el.setAttribute('aria-label','某菇的手办铺');
    el.innerHTML=`<div class="fig-room">
      <div class="fig-head"><button data-back>‹ 返回</button><b>某菇的手办铺</b><button data-zoom>近看</button></div>
      <div class="fig-stage"><div class="fig-halo"></div><img alt="墨桀的手办" draggable="false"><img class="fig-friend" draggable="false" alt="" hidden><canvas hidden></canvas></div>
      <section class="fig-ticket" aria-live="polite" hidden>
        <div class="fig-paper">
          <div class="fig-edition"><b></b><small></small></div>
          <p></p>
          <div class="fig-sign"><span></span><em>某菇</em></div>
        </div>
        <button data-family hidden>四季同框 · 查看纪念照　›</button>
        <div class="fig-receive"><button data-keep>收好</button><button data-display>摆到桌面</button></div>
      </section>
      <div class="fig-repertoire" hidden>
        <div role="group" aria-label="切换动作组">
          ${groups.map(({title},i)=>`<button data-group="${i}" aria-pressed="false">${title}</button>`).join('')}
        </div>
        <button data-concert aria-pressed="false">♫ 夜曲 · 24 秒</button>
      </div>
      <div class="fig-forms" role="group" aria-label="手办造型" hidden>
        <button data-form="standing" aria-pressed="false">站姿</button>
        <button data-form="four" aria-pressed="false">四足</button>
        <button data-form="rest" aria-pressed="false">坐姿</button>
        <button data-duet aria-pressed="false">同框</button>
      </div>
      <div class="fig-actions" role="group" aria-label="墨桀的动作" hidden>
        ${Object.entries(actionNames).map(([k,text])=>`<button data-act="${k}" aria-pressed="false">${text}</button>`).join('')}
        <button data-hold aria-pressed="false">定格</button>
      </div>
      <div class="fig-live" hidden>
        <b>♫　夜曲</b><progress max="24" value="0" aria-label="夜曲演出进度"></progress>
        <button data-freeze>暂停</button><button data-stop>结束</button>
      </div>
      <div class="fig-strip"><button data-spin hidden aria-pressed="false">转一圈</button>
        <span role="status">正在打开手办柜…</span><button data-light hidden>点灯</button><button data-reset hidden>回正</button></div>
      <div class="fig-clothes collection${looks.length>=5?' full':''}${rhythm?' neighbors':''}">${looks.map(k=>
        `<button ${special(k)?'data-nocturne':'data-suit="'+k+'"'} data-style="${k}"><i><img src="${still(k)}" alt=""></i><span>${lookName(k)}</span></button>`).join('')}</div>
      <div class="fig-counter" aria-live="polite">
        <div class="fig-price"><strong></strong><small></small></div>
        <button data-card hidden>收藏卡</button>
        <button data-buy-figure>买下</button><button data-place hidden></button>
      </div>
    </div>
    <div class="fig-confirm" role="alertdialog" aria-modal="true" aria-labelledby="figQuestion" hidden>
      <div><img alt=""><h3 id="figQuestion"></h3><p></p><aside hidden></aside>
      <div><button data-cancel>再看看</button><button data-pay>确认购买</button></div></div>
    </div>`;
    const $=sel=>el.querySelector(sel);
    const stage=$('.fig-stage'),img=stage.querySelector('img'),canvas=$('canvas'),note=$('[role=status]');
    const guestPoster=$('.fig-friend');
    const spin=$('[data-spin]'),reset=$('[data-reset]'),zoom=$('[data-zoom]'),place=$('[data-place]');
    const light=$('[data-light]'),packs=new Map();
    const ticket=$('.fig-ticket'),buy=$('[data-buy-figure]'),counter=$('.fig-counter');
    const title=$('.fig-head b'),card=$('[data-card]'),family=$('[data-family]'),keep=$('[data-keep]');
    const display=$('[data-display]'),clothes=$('.fig-clothes'),strip=$('.fig-strip');
    const confirm=$('.fig-confirm'),pay=$('[data-pay]'),room=$('.fig-room');
    const owned=()=>owns(s,outfit);
    const forms=$('.fig-forms'),pair=$('[data-duet]'),poses=forms.querySelectorAll('[data-form]');
    const valid=()=>!disposed&&el.isConnected&&s===state&&s.journal===b&&known(s)&&
      b.completed?.mini&&available(b,outfit,rhythm);
    let pending='',purchased=false,receiving=false;
    let renderer,scene,base,paint,glow,camera,raf=0,disposed=false,playing=false,ready=false;
    const reactions=$('.fig-actions'),hold=$('[data-hold]'),buttons=el.querySelectorAll('[data-act]');
    const repertoire=$('.fig-repertoire'),concert=$('[data-concert]'),live=$('.fig-live'),timeline=live.querySelector('progress');
    const groupTabs=repertoire.querySelectorAll('[data-group]'),freeze=$('[data-freeze]');
    let chapter=0,onStage=false,targetPoint;
    let portraitView=false,detail=false,lit=false,request=0,actor=null,held=false,gesture='',tapped=null,nextAction=0;
    let motionClock=0,elapsed=0;
    let last=0,turn=0,yaw=-.27,pitch=.105,scale=1,focus=.736;
    const points=new Map();
    const active=document.activeElement;
    function draw(){
      if(disposed||!ready||document.hidden)return;
      const width=stage.clientWidth,height=stage.clientHeight;
      if(!width||!height)return;
      const aspect=width/height;
      if(pal()){
        scene.rotation.y=0;
        const shot=actor.frame(yaw);
        const full=Math.max(shot.radius,shot.width/aspect);
        if(portraitView)scale=clamp(full/Math.max(shot.close,shot.close/aspect),1.08,3.65);
        const half=full/scale,wide=half*aspect;
        const point=portraitView?actor.head():null;
        const mid=point?point.y+focus-.736:shot.center+focus-.736;
        const shift=point?point.x:0;
        const dip=(point?point.z*Math.sin(pitch):0);
        Object.assign(camera,{top:half-dip,bottom:-half-dip,right:wide+shift,left:-wide+shift});
        camera.position.set(0,mid+3*Math.sin(pitch),3*Math.cos(pitch));
        camera.lookAt(0,mid,0);
        camera.updateProjectionMatrix();
        renderer.render(scene,camera);
        return;
      }
      const isMogu=special(outfit);
      const move=isMogu&&actor?.shot;
      const guided=move&&!portraitView&&!detail&&scale<=1.05&&!points.size;
      const angle=guided?yaw+move.pan:yaw;
      const side=Math.sin(angle),front=Math.cos(angle);
      scene.rotation.y=angle;
      const full=Math.max(isMogu ? .907 : .94,(story(outfit) ? .534 : isMogu ? .421 : .505)/aspect);
      // 近看时也给招手的指尖和耳朵留出位置，手动双指放大不受限制。
      const margin=outfit==='vr' ? .406 : outfit==='lamp' ? .428 : isMogu ? .237 : .45;
      if(portraitView)scale=Math.min(isMogu?3.06:2.33,full*aspect/margin);
      const half=full/(guided?1+move.dolly:scale);
      const wide=half*aspect;
      const point=move&&detail?actor.locate('Treasure',8,-.023,.95,.139,targetPoint):
        move&&portraitView?actor.locate('Head',2,0,1.244,.074,targetPoint):null;
      const centerY=point?point.y+focus-(detail ? .956 : 1.252):guided?focus+move.raise:focus;
      const mid=clamp(centerY,Math.min(half-.165,.736),Math.max(.736,1.623-half));
      // Reframe the tail on narrow screens. When inspecting a prop, track
      // that point through a full turn so it never slides out of the frame.
      const target=isMogu?[-.023,.955,.14]:outfit==='lamp'?lamp:controller;
      let tx=target[0],tz=target[2];
      if(actor&&story(outfit)){
        const p=actor.follow(outfit==='lamp'?'Lantern':'HandArcade.R',target,paint.uniforms.source.value);
        tx=p.x;tz=p.z;
        if(outfit==='lamp')glow.position.copy(p);
      }
      const offset=isMogu?0:story(outfit)?-.071*side:-.125*side**5;
      const center=isMogu?-.012*front-.015*side:story(outfit)?(outfit==='lamp'?-.014:0):-.01*front+.11*clamp(side,-.3,.3);
      const shift=point?point.x:guided ? .11*move.pan : detail?tx*front+tz*side:portraitView?center:
        offset*clamp((.661-wide)/.127,0,1)*clamp(3-2*scale,0,1);
      const viewPitch=pitch+(guided?move.rollIn:0);
      const rise=Math.max(0,viewPitch-.21)*.34/scale;
      Object.assign(camera,{top:half-rise,bottom:-half-rise,right:wide+shift,left:-wide+shift});
      camera.position.set(0,mid+3*Math.sin(viewPitch),3*Math.cos(viewPitch));
      camera.lookAt(0,mid,0);
      camera.updateProjectionMatrix();
      renderer.render(scene,camera);
    }
    function resize(){
      if(!ready)return;
      renderer.setSize(stage.clientWidth,stage.clientHeight,false);
      draw();
    }
    function render(){
      const near=scale>1.05;
      const lampOn=ready&&owned()&&outfit==='lamp'&&lit;
      zoom.textContent=!near?'近看':ready&&!detail&&special(outfit)?'看唱片':ready&&story(outfit)&&!detail?(outfit==='lamp'?'看灯':'看手柄'):'全身';
      img.style.transform=near?'scale(2.08)':'';
      stage.classList.toggle('lit',lampOn);
      light.hidden=!ready||!owned()||outfit!=='lamp';
      note.hidden=!light.hidden;
      light.textContent=lampOn?'熄灯':'点灯';
      light.setAttribute('aria-pressed',String(lampOn));
      if(!ready)return;
      const which=(outfit==='lantern'||outfit==='lamp')?1:2;
      base.visible=!pal();
      for(const [name,pack] of packs){
        const visible=pal()?actor.includes(pack.animated):name===model(outfit);
        if(pack.animated)pack.animated.root.visible=visible;
        pack.meshes?.forEach((obj,i)=>obj.visible=visible&&(i===0||i===which));
      }
      glow.visible=lampOn;
      paint.uniforms.night.value=lampOn?1:0;
      note.textContent=near?'拖动查看细节':pal()?(duet?'轻触两只，看看回应':'轻触互动 · 拖动旋转'):special(outfit)?'轻点兜帽、耳机或唱片':actor?'轻触互动 · 拖动旋转':'拖动旋转 · 双指缩放';
      draw();
    }
    function updateShelf(){
      const price=prices[outfit],mine=owned(),placed=mine&&b.figurine===outfit;
      for(const btn of el.querySelectorAll('[data-style]')){
        const k=btn.dataset.style;
        btn.classList.toggle('collected',owns(s,k));
        btn.setAttribute('aria-label',labels[k]+(owns(s,k)?'，已收藏':'，'+money(prices[k])));
        btn.setAttribute('aria-pressed',String(k===outfit));
      }
      room.classList.toggle('fig-sample',!mine);
      room.classList.toggle('fig-pal',pal());
      room.classList.toggle('fig-pair',duet);
      forms.hidden=!pal()||!mine||receiving;
      for(const btn of poses){
        btn.hidden=outfit!=='ama';
        btn.setAttribute('aria-pressed',String(btn.dataset.form===poseName()));
      }
      pair.disabled=!mate();
      forms.hidden||=outfit==='wangcai'&&!mate();
      pair.setAttribute('aria-pressed',String(duet));
      pair.textContent=duet?'取消同框':'同框';
      pair.title=pair.disabled?'集齐旺财和不是阿妈后开放同框':'';
      pair.setAttribute('aria-label',pair.title||pair.textContent);
      room.classList.toggle('fig-opened',receiving);
      title.textContent=receiving?(family.hidden?character(outfit)+'的收藏卡':'全套收藏'):pal()?(duet?'旺财和不是阿妈':labels[outfit]):'某菇的手办铺';
      reactions.setAttribute('aria-label',character(outfit)+'的动作');
      selectGroup(chapter);
      ticket.hidden=!receiving;
      clothes.hidden=counter.hidden=receiving;
      reactions.hidden=!mine||!actor||receiving;
      repertoire.hidden=!special(outfit)||reactions.hidden;
      zoom.hidden=strip.hidden=receiving||!mine;
      counter.querySelector('.fig-price').hidden=mine;
      card.hidden=!mine;
      card.textContent=b.completed.quartet&&seasons.includes(outfit)?'典藏卡':'收藏卡';
      counter.classList.toggle('fig-paid',mine);
      buy.hidden=mine;
      place.hidden=!mine;
      place.textContent=placed?remove:'放到'+spot;
      buy.disabled=!(s.cash>=price);
      buy.textContent=buy.disabled?'还差 '+money(price-s.cash):'买下 · '+money(price);
      counter.querySelector('strong').textContent=pal()?(buy.disabled?'售价 '+money(price):outfit==='ama'?'三种造型':'旺财 · 站姿'):mine?(placed?(rhythm?'故事页展示中':'桌面展示中'):'已收藏'):buy.disabled?'售价 '+money(price):special(outfit)?labels[outfit]:'墨桀 · 样品';
      counter.querySelector('small').textContent='现金 '+money(s.cash);
    }
    function cardView(first=false){
      if(!valid()||!owned()||pending)return;
      if(onStage)endShow(true);
      const n=seasons.filter(k=>owns(s,k)).length;
      const serial='0'+(seasons.indexOf(outfit)+1);
      const stamp=s.life.figureDates?.[outfit];
      family.hidden=!seasons.includes(outfit)||!b.completed.quartet;
      family.textContent=first&&b.completed.quartet?.last===outfit?'已集齐四款 · 收到纪念照　›':'四季同框 · 查看纪念照　›';
      $('.fig-edition b').textContent=labels[outfit];
      $('.fig-edition small').textContent=pal()?(outfit==='ama'?'双造型':'站姿'):special(outfit)?'特别款 · 01':'No. '+serial+'  /  04';
      $('.fig-paper p').textContent=sayings[outfit];
      $('.fig-sign span').textContent=(stamp?stamp+' 入手　':'')+(pal()?(mate()?'两只可以同框了':outfit==='ama'?'站姿 · 四足 · 坐姿':'下班啦'):special(outfit)?'':'收藏 '+n+' / 4');
      display.textContent=b.figurine===outfit?remove:'摆到'+spot;
      keep.textContent=first?'收下':'回展柜';
      receiving=true;
      if(first)room.classList.add('fig-fresh');
      stage.inert=true;
      updateShelf();
      keep.focus({preventScroll:true});
      if(!first){home(initialAngle(outfit));render();resize();}
    }
    function putAway(){
      receiving=false;
      stage.inert=false;
      room.classList.remove('fig-fresh');
      updateShelf();render();resize();
      card.focus({preventScroll:true});
    }
    card.onclick=()=>cardView();
    keep.onclick=putAway;
    family.onclick=()=>{
      if(valid()&&receiving&&b.completed.quartet)PeopleBook.view(s,'quartet');
    };
    display.onclick=()=>{
      if(!valid()||!receiving||!owned())return;
      putAway();
      place.click();
    };
    function cancelBuy(){
      pending='';
      confirm.hidden=true;
      room.inert=false;
      if(!buy.hidden)buy.focus({preventScroll:true});
    }
    buy.onclick=()=>{
      if(!valid()||pending||owned()||!(s.cash>=prices[outfit]))return;
      stop();
      pending=outfit;
      const price=prices[pending];
      confirm.querySelector('img').src=still(pending);
      $('#figQuestion').textContent='买下「'+labels[pending]+'」？';
      const left=yuan(s.cash-price);
      confirm.querySelector('p').textContent='支出 '+money(price)+'，还剩 '+money(left)+'。';
      const caution=confirm.querySelector('aside');
      const need=rhythm?0:yuan(WCEconomy.bill(s).total+(s.arrears||0)-left);
      caution.hidden=false;
      if(pal())caution.textContent=(outfit==='ama'?'包含站姿、四足和坐姿。':'旺财 · 站姿。')+'集齐旺财和不是阿妈，还能一起同框。';
      else if(need>0)caution.textContent='买完后，现有现金离付清下次月账和欠款还差 '+money(need)+'。';
      else if(!rhythm&&left<WCEconomy.reserve)caution.textContent='买完后，店里的周转金就不到 '+money(WCEconomy.reserve)+' 了。';
      else caution.hidden=true;
      room.inert=true;
      confirm.hidden=false;
      $('[data-cancel]').focus({preventScroll:true});
    };
    $('[data-cancel]').onclick=cancelBuy;
    pay.onclick=()=>{
      if(!pending||confirm.hidden||pending!==outfit||!valid())return;
      const price=prices[outfit];
      cancelBuy();
      // 自己的存档、当前款式、余额和所有权在确认时再检查一次。
      if(owned()||!(s.cash>=price)){updateShelf();return;}
      WCEconomy.post(s,-price);
      s.life=s.life||{};
      s.life.figures=s.life.figures||{};
      s.life.figures[outfit]=true;
      s.life.figureDates=s.life.figureDates||{};
      s.life.figureDates[outfit]=s.date;
      if(seasons.includes(outfit)&&seasons.every(k=>owns(s,k))&&!b.completed.quartet)
        b.completed.quartet={day:s.day,date:s.date,last:outfit};
      save();
      purchased=true;
      renderAll();
      const cash=document.querySelector('#pcDesk #pdCash');
      if(cash)cash.textContent='现金 '+money(s.cash);
      cardView(true);
      dress(outfit,true);
    };
    function initialAngle(key){return friends.is(key)?(duet?0:four==='rest'?-.452:four?-.755:-.22):special(key) ? .04 : story(key) ? .09 : -.27;}
    function home(angle=0){
      stop();points.clear();tapped=null;
      yaw=angle;pitch=.105;scale=1;focus=.736;portraitView=detail=false;
    }
    async function friend(key,serial){
      const four=friends.form(s,key);
      const name=friends.path(key,four);
      if(!packs.has(name)){
        const pack=WCAssets.pack('assets/'+name+'.bin');
        if(!pack?.stream||!window.DecompressionStream)throw Error('没有手办数据');
        const bytes=await new Response(pack.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        if(disposed||serial!==request)return;
        if(!renderer&&!init())throw Error('无法打开手办柜');
        const animated=await friends.read(bytes,key,four,base);
        if(disposed||serial!==request||!renderer){
          freeFriend(animated);return;
        }
        animated.root.visible=false;
        scene.add(animated.root);
        packs.set(name,{animated,pal:true});
      }
      return packs.get(name).animated;
    }
    function freeFriend(a){
      a.root.removeFromParent();
      a.dispose();
      a.model.traverse(disposeMesh);
    }
    async function dress(key,first=false){
      if(onStage)endShow(false);
      const serial=++request;
      if(outfit!==key)duet=false;
      outfit=key;chapter=0;
      four=owns(s,key)&&friends.form(s,key);
      if(!mate())duet=false;
      home(initialAngle(key));
      img.src=still(outfit,four);
      stage.classList.remove('fig-both');
      guestPoster.hidden=true;
      ready=false;lit=false;actor=null;nextAction=0;
      cancelAnimationFrame(raf);raf=motionClock=elapsed=0;
      updateShelf();
      img.hidden=false;canvas.hidden=spin.hidden=reset.hidden=true;
      note.textContent='正在打开手办柜…';
      img.alt=caption(outfit)+(four==='rest'?' · 坐姿':four?' · 四足':'');
      render();
      // 停止上一款的动画，不为样品读取网格或动作。柜内切换时保留已创建的上下文。
      if(!owned()){note.textContent='';return;}
      try{
        const which=model(key);
        if(pal()){
          // 只有一套造型会同时显示；切换时及时归还另一套的显存。
          for(const [name,p] of packs)if(p.pal&&p.animated.four!==friends.form(s,p.animated.k)){
            freeFriend(p.animated);packs.delete(name);
          }
          const primary=await friend(key,serial);
          if(!primary||disposed||serial!==request)return;
          const guest=duet?await friend(friends.other(key),serial):null;
          if(disposed||serial!==request||!renderer||duet&&!guest)return;
          actor=friends.arrange(primary,guest);
        }else if(!packs.has(which)){
          const path='assets/'+which+'.bin';
          const pack=WCAssets.pack(path);
          if(!window.THREE||!pack?.stream||!window.DecompressionStream){fallback();return;}
          const bytes=await new Response(pack.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
          if(disposed||serial!==request)return;
          if(!renderer&&!init()){fallback();return;}
          if(special(key)){
            const animated=WCNocturne.create(bytes);
            scene.add(animated.root);
            packs.set(which,{animated});
          }else{
            let rig;
            if(renderer.capabilities.isWebGL2&&window.WCGestures){
              const file=WCAssets.pack(path.replace('.bin','-rig.bin'));
              if(file?.stream){
                try{
                  rig=await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).json();
                }catch(e){rig=null;}
                if(disposed||serial!==request||!renderer)return;
              }
            }
            const parts=readMesh(bytes);
            let animated;
            if(rig)try{
              animated=WCGestures.create(rig,parts,paint);
            }catch(e){console.warn('手办动作加载失败',e);}
            const meshes=animated?.meshes||parts.map(geo=>new THREE.Mesh(geo,paint));
            if(animated)scene.add(animated.root);
            scene.add(...meshes);
            packs.set(which,{meshes,animated});
          }
        }
        if(!pal())actor=packs.get(which).animated;
        reactions.hidden=receiving||!actor;
        repertoire.hidden=!special(key)||reactions.hidden;
        actor?.dress(outfit);
        setGesture('idle');
        setHeld(false);
        glow.position.set(...lamp);
        paint.uniforms.source.value.set(...lamp);
        canvas.hidden=spin.hidden=reset.hidden=false;
        img.hidden=true;
        ready=true;
        if(first){
          lit=outfit==='lamp';
          react(pal()?'hello':{pilot:'hello',lantern:'laugh',vr:'startled',lamp:'shy',nocturne:'hide'}[outfit]);
        }
        render();resize();schedule();
        markPair();
      }catch(e){
        if(!disposed&&serial===request){
          if(pal())console.warn('手办切换为展示图',e);
          fallback();
        }
      }
    }
    function selectGroup(i){
      chapter=i;
      for(const tab of groupTabs)tab.setAttribute('aria-pressed',String(Number(tab.dataset.group)===i));
      hold.style.order=pal()?'9':'';
      const show=pal()?friends.actions(outfit,four,duet):special(outfit)?groups[i].items:actions;
      for(const btn of buttons){
        const label=show[btn.dataset.act];
        btn.style.order=pal()?String(friends.keys.indexOf(btn.dataset.act)):'';
        btn.hidden=!label;
        if(label&&btn.textContent!==label)btn.textContent=label;
      }
    }
    function setGesture(key,repeat=false){
      if(gesture===key&&!repeat)return;
      if(special(outfit)&&key!=='idle'){
        const index=groups.findIndex(g=>g.items[key]);
        if(index>=0&&chapter!==index)selectGroup(index);
      }
      gesture=key;
      for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.act===key));
    }
    function stageAudio(){
      if(onStage)el.dataset.stage=held?'held':'play';
      else delete el.dataset.stage;
      WCAudio.figureStage();
    }
    function endShow(reset){
      if(!onStage)return;
      onStage=false;
      stageAudio();
      live.hidden=true;
      concert.setAttribute('aria-pressed','false');
      if(reset&&ready){
        actor.dress(outfit);setHeld(false);setGesture('idle');
        home(initialAngle(outfit));render();resize();
        concert.focus({preventScroll:true});
      }
    }
    concert.onclick=()=>{
      if(!actor||!ready||!special(outfit)||!owned()||receiving||onStage)return;
      home(initialAngle(outfit));
      onStage=true;
      timeline.value=0;
      live.hidden=false;
      concert.setAttribute('aria-pressed','true');
      actor.dress(outfit);actor.play('concert');
      setGesture('concert');setHeld(false);
      resize();freeze.focus({preventScroll:true});
    };
    freeze.onclick=()=>{if(onStage)setHeld(!held);};
    $('[data-stop]').onclick=()=>endShow(true);
    for(const tab of groupTabs)tab.onclick=()=>selectGroup(Number(tab.dataset.group));
    function setHeld(flag){
      held=flag;
      hold.textContent=held?'继续':'定格';
      hold.setAttribute('aria-pressed',String(held));
      if(onStage){freeze.textContent=held?'继续':'暂停';stageAudio();}
      motionClock=elapsed=0;
      schedule();
    }
    function react(key){
      if(!ready||!actor||pending||!owned()||onStage)return;
      actor.play(key);
      setGesture(key,true);
      setHeld(false);
    }
    function stop(){
      playing=false;
      spin.textContent='转一圈';
      spin.setAttribute('aria-pressed','false');
    }
    function schedule(){
      if(!raf&&!disposed&&ready&&!document.hidden&&(playing||actor&&!held))
        raf=requestAnimationFrame(tick);
    }
    function tick(time){
      raf=0;
      if(!ready||disposed||document.hidden)return;
      let dirty=false;
      if(playing){
        const step=Math.min(2*Math.PI-turn,(last?Math.min(67,time-last):0)*Math.PI/4000);
        turn+=step;
        yaw+=step;
        last=time;
        dirty=true;
        if(turn>=2*Math.PI-1e-6)stop();
      }
      if(actor&&!held){
        elapsed+=motionClock?Math.min(onStage?1000:100,Math.max(0,time-motionClock)):0;
        motionClock=time;
        // 抬爪、落地、抬手和收手时跟上 60 Hz 屏幕，静站仍用原来的低频刷新。
        if(elapsed>=((four||special(outfit))&&gesture!=='idle' ? 15 : 32)){
          const action=actor.advance(elapsed,onStage?WCAudio.figureTime:null);
          elapsed=0;dirty=true;
          if(onStage){
            timeline.value=actor.time;
            if(action==='idle')endShow(true);
          }
          setGesture(action);
        }
      }
      if(dirty)draw();
      schedule();
    }
    function disposeMesh(obj){
      obj.geometry?.dispose();
      if(obj.material)for(const mat of [obj.material].flat()){
        mat.map?.dispose();mat.dispose();
      }
    }
    function release(){
      ++request;
      if(onStage)endShow(false);
      stop();ready=false;actor=null;reactions.hidden=true;repertoire.hidden=true;
      cancelAnimationFrame(raf);raf=motionClock=elapsed=0;
      canvas.removeEventListener('webglcontextlost',fallback);
      scene?.traverse(disposeMesh);
      for(const {animated} of packs.values())animated?.dispose?.();
      packs.clear();
      renderer?.dispose();
      renderer?.forceContextLoss();
      renderer=null;
      scene=base=camera=paint=glow=null;
    }
    function markPair(){
      if(!valid()||!mate()||!duet||!friends.form(s,'ama')||s.life.catTogether)return;
      s.life.catTogether=true;
      save();
      if(b.completed.seat)note.textContent='回忆里多了一篇番外';
      WCRhythm.refresh();
    }
    function fallback(){
      if(disposed)return;
      canvas.hidden=spin.hidden=reset.hidden=true;
      img.hidden=false;
      note.textContent='手办展示图';
      if(duet){
        guestPoster.src=still(friends.other(outfit),friends.form(s,friends.other(outfit)));
        guestPoster.alt=caption(friends.other(outfit));
        guestPoster.hidden=false;
        stage.classList.add('fig-both');
        markPair();
      }
      release();render();
      if(pal())zoom.hidden=true;
    }
    function visibility(){
      motionClock=elapsed=0;
      if(document.hidden){
        stop();
        cancelAnimationFrame(raf);raf=0;
      }else{draw();schedule();}
    }
    const observer=window.ResizeObserver?new ResizeObserver(resize):null;
    current=()=>{
      if(onStage){endShow(true);return;}
      if(pending){cancelBuy();return;}
      if(receiving){putAway();return;}
      current=null;
      disposed=true;
      observer?.disconnect();
      window.removeEventListener('resize',resize);
      document.removeEventListener('visibilitychange',visibility);
      release();
      el.remove();
      // 归还生活页时刷新现金、账单和收藏数。电脑桌面打开的手办不切走当前页面。
      if(purchased&&s===state&&document.querySelector('#mask.life-open.on #lifeFigures'))openLife();
      if(active?.isConnected)active.focus({preventScroll:true});
    };
    document.body.appendChild(el);
    $('[data-back]').onclick=close;
    zoom.onclick=()=>{
      if(!owned()||receiving)return;
      stop();
      if(scale<=1.05){
        portraitView=true;scale=2.25;focus=pal()?.736:special(outfit)?1.252:1.23;pitch=.035;
      }else if(ready&&(story(outfit)||special(outfit))&&!detail){
        portraitView=false;detail=true;scale=3.25;
        focus=special(outfit) ? .956 : outfit==='lamp'?1.096:1.15;
        yaw=0;pitch=0;
      }else home(yaw);
      render();
    };
    light.onclick=()=>{if(owned()){lit=!lit;render();}};
    reset.onclick=()=>{home();render();};
    for(const btn of buttons)btn.onclick=()=>react(btn.dataset.act);
    hold.onclick=()=>{if(owned())setHeld(!held);};
    spin.onclick=()=>{
      if(!ready||!owned()||receiving)return;
      if(playing){stop();return;}
      playing=true;last=turn=0;
      spin.textContent='暂停';
      spin.setAttribute('aria-pressed','true');
      schedule();
    };
    place.onclick=()=>{
      if(pending||!valid()||!owned())return;
      if(b.figurine===outfit)delete b.figurine;
      else b.figurine=outfit;
      save();
      decorate(document.getElementById(rhythm?'rhHome':'pcDesk'),s);
      updateShelf();
    };
    for(const btn of poses)btn.onclick=()=>{
      if(pending||receiving||!valid()||outfit!=='ama'||!owned())return;
      const pose=btn.dataset.form;
      if(pose===poseName())return;
      (s.life.figureForms||={})[outfit]=pose;
      save();dress(outfit);
      if(b.figurine===outfit)decorate(document.getElementById('rhHome'),s);
    };
    pair.onclick=()=>{
      if(!pending&&!receiving&&valid()&&mate()){duet=!duet;dress(outfit);}
    };
    for(const btn of el.querySelectorAll('[data-style]'))btn.onclick=()=>{
      const key=btn.dataset.style;
      if(!pending&&!receiving&&looks.includes(key)&&key!==outfit)dress(key);
    };
    const gap=()=>{
      const [a,b]=points.values();
      return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;
    };
    stage.onpointerdown=e=>{
      if(!ready||receiving||onStage||points.size>=2)return;
      stop();
      tapped=points.size?null:{x:e.clientX,y:e.clientY,id:e.pointerId};
      stage.setPointerCapture(e.pointerId);
      points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    };
    stage.onpointermove=e=>{
      const p=points.get(e.pointerId);
      if(!p||!ready)return;
      if(tapped){
        if(Math.hypot(e.clientX-tapped.x,e.clientY-tapped.y)<7)return;
        tapped=null;
      }
      const before=gap(),dx=e.clientX-p.x,dy=e.clientY-p.y;
      p.x=e.clientX;p.y=e.clientY;
      if(points.size===2){
        portraitView=false;
        if(before>4)scale=clamp(scale*gap()/before,1,3.65);
        if(scale<1.65)detail=false;
      }else{
        yaw+=dx*5/stage.clientWidth;
        if(scale>1.05)focus=clamp(focus+dy*1.85/(stage.clientHeight*scale),0,1.56);
        else pitch=clamp(pitch+dy*.004,-.08,.36);
      }
      render();
    };
    stage.onpointerup=e=>{
      if(points.delete(e.pointerId)&&tapped?.id===e.pointerId&&actor&&!held){
        if(actor.hit){
          const r=stage.getBoundingClientRect();
          react(actor.hit(camera,(e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height));
        }else{
          const names=Object.keys(actions);
          react(names[nextAction++%names.length]);
        }
      }
      tapped=null;
    };
    stage.onpointercancel=stage.onlostpointercapture=e=>{
      points.delete(e.pointerId);tapped=null;
    };
    function init(){
      const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})||canvas.getContext('webgl',{alpha:true,antialias:true});
      if(!gl)return false;
      renderer=new THREE.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
      renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
      camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,7);
      scene=new THREE.Scene();
      targetPoint=new THREE.Vector3();
      paint=enamel();
      base=pedestal(scene);
      const halo=document.createElement('canvas');
      halo.width=halo.height=128;
      const ctx=halo.getContext('2d');
      const gradient=ctx.createRadialGradient(64,64,0,64,64,64);
      gradient.addColorStop(0,'#ff947db0');
      gradient.addColorStop(.35,'#ff516452');
      gradient.addColorStop(1,'#ff426700');
      ctx.fillStyle=gradient;
      ctx.fillRect(0,0,128,128);
      glow=new THREE.Sprite(new THREE.SpriteMaterial({
        map:new THREE.CanvasTexture(halo),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending
      }));
      glow.scale.setScalar(.63);
      glow.position.set(...lamp);
      scene.add(glow);
      canvas.addEventListener('webglcontextlost',fallback);
      observer?.observe(stage);
      window.addEventListener('resize',resize);
      document.addEventListener('visibilitychange',visibility);
      return true;
    }
    dress(outfit);
  }
  return {open,close,decorate,addShelf,releaseNote};
})();
