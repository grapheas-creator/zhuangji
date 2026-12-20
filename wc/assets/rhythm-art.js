/* 作业台的手绘动画层。坐标沿用 1536 × 1024 原画，叠层与底图使用同一种裁切。 */
window.WCRhythmArt=(()=>{
  'use strict';
  const path=k=>WCAssets.url('assets/rhythm/'+k+'.webp');
  const twopi=Math.PI*2;
  const clamp=x=>Math.max(0,Math.min(1,x));
  // 眼部按行，手部按象限。每一帧的轮廓单独绘制，位置用底图像素表示。
  const frames={
    cpu:{eye:[0,420,354],arm:[0,700,434],
      stars:[[650,516],[934,452]],work:[976,770],target:[994,848]},
    screw:{eye:[1,440,364],arm:[1,59,328],stars:[[946,495]],work:[539,794]},
    card:{eye:[2,494,321],arm:[3,360,461],
      stars:[[759,462],[990,468]],work:[623,860],target:[637,908]},
    wire:{eye:[3,438,302],arm:[2,422,424],
      stars:[[722,460],[926,386]],work:[1020,787],target:[1016,812]},
    ram:{work:[772,380],target:[774,438],detail:0,stars:[[432,406],[1089,408]]},
    ssd:{work:[1061,540],detail:1,stars:[[384,455],[598,472],[1001,610]]},
    dust:{work:[890,455],target:[922,303],detail:2,stars:[[663,407],[1030,177]]},
    light:{eye:[4,237,309],stars:[[509,477],[736,407],[802,228],[833,266]],
      work:[1004,324],on:true},
    office:{stars:[[466,506],[766,416],[803,228]],work:[1004,324],on:true}
  };

  function glow(c,x,y,r,color,alpha){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);
    g.addColorStop(1,'transparent');
    c.save();
    c.globalCompositeOperation='lighter';c.globalAlpha*=clamp(alpha);
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
  }
  function star(c,x,y,r,turn,alpha){
    c.save();c.globalAlpha*=clamp(alpha);
    c.translate(x,y);c.rotate(turn);c.fillStyle='#fffce2';
    c.beginPath();
    c.moveTo(0,-r);
    for(let i=0;i<4;i++){
      c.quadraticCurveTo(r*.11,-r*.09,r*.86,0);
      c.rotate(Math.PI/2);
    }
    c.fill();c.restore();
  }
  // 羽化边缘只计算一次，排除下巴、桌面和不参与动作的手。只缓存当前镜头。
  function cel(image,coords,isEye){
    if(!coords||!image.naturalWidth)return;
    const [i,x,y]=coords,w=isEye?768:822,h=isEye?230:548;
    const cols=isEye?1:2,rows=isEye?5:2;
    const sw=image.naturalWidth/cols,sh=image.naturalHeight/rows;
    const layer=document.createElement('canvas'),ctx=layer.getContext('2d');
    // 预先绘成与游戏叠层相同的密度，避免每帧重新缩放原图。
    layer.width=Math.round(w/2);layer.height=Math.round(h/2);ctx.scale(.5,.5);
    ctx.drawImage(image,i%cols*sw+1,Math.floor(i/cols)*sh+1,sw-2,sh-2,1,1,w-2,h-2);
    ctx.globalCompositeOperation='destination-in';
    function fade(g,lo,hi,edge){
      g.addColorStop(lo,'transparent');g.addColorStop(lo+edge,'black');
      g.addColorStop(hi-edge,'black');g.addColorStop(hi,'transparent');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    }
    const [left,right,top,bottom]=isEye?[i===1?.42:.19,.76,.01,.99]:
      [[.17,.70,.02,.87],[.28,.69,.01,.65],[.10,.9,.02,.78],[0,1,0,.88]][i];
    fade(ctx.createLinearGradient(0,0,w,0),left,right,.06);
    fade(ctx.createLinearGradient(0,0,0,h),top,bottom,isEye?.085:.064);
    ctx.globalCompositeOperation='destination-out';
    if(isEye){
      // 鼻尖和嘴不随眨眼移动。
      const [cx,cy]=[[399,192],[372,175],[353,176],[404,168],[443,168]][i];
      const g=ctx.createRadialGradient(cx,cy,14,cx,cy,50);
      g.addColorStop(0,'black');g.addColorStop(1,'transparent');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    }else{
      // 遮住领口以上与眼部局部重叠的部分。
      const cut=[[.30,.23,.30],[0,0,0],[.31,.22,.66],[.34,.26,.67]][i];
      const g=ctx.createLinearGradient(0,h*cut[1],0,h*(cut[1]+.07));
      g.addColorStop(0,'black');g.addColorStop(1,'transparent');
      ctx.fillStyle=g;
      ctx.fillRect((i===0?0:cut[0])*w,0,(i===0?cut[2]:cut[2]-cut[0])*w,h);
    }
    return {layer,x,y};
  }
  // 三处俯视特写。内存两侧的卡扣同时锁合；清灰时扇叶停转，只有刷子扫过。
  function closeUp(index){
    const source=picture('detail');
    if(!source.naturalWidth)return;
    const ram=!index,ssd=index===1;
    const w=ram?1536:768,h=ram?548:512;
    const layer=document.createElement('canvas'),ctx=layer.getContext('2d');
    // 预先绘成与游戏叠层相同的密度，避免每帧重新缩放原图。
    layer.width=Math.round(w/2);layer.height=Math.round(h/2);ctx.scale(.5,.5);
    ctx.drawImage(source,768*(index%2)+1,512*Math.floor(index/2)+1,
      766,(ram?h/2:512)-2,0,0,w,h);
    ctx.globalCompositeOperation='destination-in';
    const g=ctx.createLinearGradient(0,0,0,h);
    g.addColorStop(0,ssd||ram?'transparent':'black');
    g.addColorStop(.14,'black');g.addColorStop(.92,'black');g.addColorStop(1,'transparent');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    const hEdge=ctx.createLinearGradient(0,0,w,0);
    hEdge.addColorStop(ram?.055:ssd?.31:0,'transparent');
    hEdge.addColorStop(ram?.115:ssd?.41:.10,'black');
    if(ram){hEdge.addColorStop(.885,'black');hEdge.addColorStop(.945,'transparent');}
    ctx.fillStyle=hEdge;ctx.fillRect(0,0,w,h);
    return {layer,x:ram?0:768,y:ssd?310:0};
  }
  function applyCel(c,item){
    if(item)c.drawImage(item.layer,item.x,item.y,item.layer.width*2,item.layer.height*2);
  }
  // 风扇叶轮绕轴转动，轴心的贴纸和外框不跟着动。
  function fan(c,img,t,pulse,calm){
    c.save();
    c.translate(1045,546);c.beginPath();
    c.arc(0,0,99,0,twopi);c.arc(0,0,39,0,twopi);
    c.clip('evenodd');
    const a=calm?0:t*5.8;
    c.rotate(a);
    c.drawImage(img,943,444,204,204,-102,-102,204,204);
    if(!calm){
      c.globalAlpha*=.21;c.rotate(-.072);
      c.drawImage(img,943,444,204,204,-102,-102,204,204);
    }
    c.restore();
    glow(c,1045,546,159,'#8bf5ff',.12+pulse*.14);
    glow(c,1004,324,73,'#ace9ff',.36+pulse*.5);
    for(let i=0;i<2;i++){
      const p=(t*.95+i*.15)%1;
      glow(c,1182+i*20,445+p*187,45,'#c9faff',Math.sin(p*Math.PI)*.65);
    }
  }
  function tools(c,key,t,strength,press){
    const frame=frames[key], [sx,sy]=frame.work, [ex,ey]=frame.target||frame.work;
    const x=sx+(ex-sx)*press,y=sy+(ey-sy)*press;
    const phase=t/.6,cycle=phase%2/2;
    if(key==='screw'){
      // 钢柄上两条高光随转动交替经过，刀尖一直落在十字槽中心。
      c.save();
      const twist=(Math.sin(cycle*twopi-.6)+1)*.5;
      c.beginPath();c.rect(528,631,14,134);c.clip();
      const shine=c.createLinearGradient(528,0,542,0);
      shine.addColorStop(0,'#502740');shine.addColorStop(.1+.73*twist,'#fff5dc');
      shine.addColorStop(1,'#723e50');
      c.fillStyle=shine;c.globalAlpha*=.8;c.fillRect(528,631,14,134);
      c.restore();
      star(c,537,635+119*twist,16,cycle,.62);
      c.save();c.translate(x,y);c.scale(1,.58);c.rotate(twist*2.9);
      c.beginPath();c.arc(0,0,14,0,twopi);
      c.strokeStyle='#ffdda6';c.lineWidth=3;c.setLineDash([8,14]);c.stroke();c.restore();
    }else if(key==='cpu'){
      const p=clamp((cycle-.12)*1.7);
      star(c,x-77+118*p,y-21+19*p,19,p,Math.sin(p*Math.PI));
      glow(c,1001,834,63,'#ffb875',.12+.2*strength);
    }else if(key==='card'){
      star(c,x-89+163*cycle,y-31+42*cycle,13,cycle,Math.sin(cycle*Math.PI));
    }else if(key==='ram'){
      const p=clamp(cycle*1.5);
      star(c,464+615*p,y-62,15,p,Math.sin(p*Math.PI));
      for(const x of [442,1090])glow(c,x,y,58,'#fff6cb',strength*.65);
    }else if(key==='ssd'){
      const p=clamp((cycle-.25)*1.7);
      star(c,498+550*p,453,11,p,Math.sin(p*Math.PI));
      glow(c,x,y,66,'#ffb157',.1+.22*strength);
    }else if(key==='dust'){
      for(let i=0;i<11;i++){
        const u=(cycle+i*.235)%1;
        glow(c,x-147*u+i*6,y-114*u,4+i%4,'#fffcea',Math.sin(u*Math.PI)*.94);
      }
    }else if(key==='wire'){
      const s=clamp((cycle-.2)*1.55);
      star(c,x-160+69*s,y-110+103*s,14,cycle,Math.sin(s*Math.PI));
    }
    if(strength>0){
      glow(c,x,y,95,'#ffce8c',strength*.7);
      for(let i=0;i<6;i++){
        const a=i*2.4, r=38+76*(1-strength);
        star(c,x+r*Math.cos(a),y+r*.7*Math.sin(a),11*strength,a,strength);
      }
    }
  }
  const cache=new Map();
  function picture(key){
    if(!cache.has(key)){
      const image=new Image();image.src=path(key);cache.set(key,image);
    }
    return cache.get(key);
  }

  const cels=new Map();
  function pose(name,k){
    const id=name+'/'+k,frame=frames[name];
    if(!cels.has(id)){
      const sheet=typeof k==='number'?closeUp(k):cel(picture(k),frame[k==='half'||k==='blink'?'eye':'arm'],k==='half'||k==='blink');
      if(sheet)cels.set(id,sheet);
    }
    return cels.get(id);
  }
  function layers(frame){
    const keys=[];
    if(frame.eye)keys.push('half','blink');
    if(frame.arm)keys.push('mid','down');
    if(frame.detail!=null)keys.push(frame.detail);
    if(frame.detail===2)keys.push(3);
    return keys;
  }
  async function prepare(names,calm){
    const images=new Set(names);
    if(!calm)for(const name of names)for(const k of layers(frames[name])){
      if(!cels.has(name+'/'+k))images.add(typeof k==='number'?'detail':k);
    }
    await Promise.allSettled([...images].map(k=>picture(k).decode?.()));
    if(!calm)for(const name of names)for(const k of layers(frames[name]))pose(name,k);
  }
  function cover(name){
    document.getElementById('rhWings')?.style.setProperty('--rh-cover','url("'+path(name)+'")');
  }
  function scene(el,initial,calm=false){
    let key='',kick=-5,last=-1,desired='',epoch=performance.now()/1000;
    let canvas,c;
    el.replaceChildren();
    // 菜单只取当前插图用到的素材。演奏会在数拍前把这一单的所有手绘帧准备好。
    if(!calm)for(const k of layers(frames[initial]))picture(typeof k==='number'?'detail':k);
    function show(name){
      if(name===desired)return;
      desired=name;
      const pic=picture(name);
      const ready=()=>{
        if(desired!==name||!el.isConnected)return;
        const old=el.lastElementChild,next=document.createElement('div');
        next.className='rh-cel';
        const base=pic.cloneNode();
        base.alt='';base.draggable=false;
        canvas=document.createElement('canvas');
        canvas.width=768;canvas.height=512;
        c=canvas.getContext('2d');
        next.append(base,canvas);el.append(next);
        key=name;el.dataset.art=key;cover(name);
        last=-1;draw(0,0);
        // 保留上个镜头的最后一帧，避免切镜时已装上的零件短暂弹回半空。
        if(old){
          const dissolve=!calm&&next.animate?.([{opacity:0},{opacity:1}],{duration:400,easing:'ease-out'});
          if(dissolve)dissolve.finished.then(()=>old.remove(),()=>old.remove());
          else old.remove();
        }
      };
      if(pic.complete&&pic.naturalWidth)ready();
      else pic.addEventListener('load',ready,{once:true});
    }
    function draw(progress,beatTime){
      if(!key||!c||calm&&last>=0)return;
      const now=performance.now()/1000;
      if(last>0&&now-last<.026)return;
      const t=calm?0:now-epoch, frame=frames[key];
      last=now;
      c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);
      c.setTransform(canvas.width/1536,0,0,canvas.height/1024,0,0);
      c.globalAlpha=1;
      const musicTime=beatTime==null?t:Math.max(0,beatTime);
      const pulse=Math.pow(1-musicTime%.6/.6,3),strength=clamp(1-(now-kick)*2.6);
      if(frame.on)fan(c,picture(key),t,pulse,calm);
      if(calm)return;
      const twist=(Math.sin(musicTime*twopi/1.2-1.4)+1)*.5;
      const reach=key==='screw'||key==='dust'?twist:progress==null?
        (.5-.5*Math.cos(t*twopi/4.8)):clamp((progress-.5)*3.4);
      const press=reach>.77?1:reach>.2?.5:0;
      if(frame.arm&&press)applyCel(c,pose(key,press===1?'down':'mid'));
      if(frame.detail!=null&&(key==='dust'?press:press===1)){
        const slot=frame.detail+Number(key==='dust'&&press===1);
        applyCel(c,pose(key,slot));
      }
      tools(c,key,musicTime,strength,press);
      const clock=(t+1)%7.16;
      const blink=Math.max(...[2.31,5.42].map(at=>clamp(1.4-Math.abs(clock-at)*11.5)));
      if(!blink)frame.stars.forEach(([x,y],i)=>{
        const r=.5+.5*Math.cos(4.3*t+i*.74);
        star(c,x,y,10+14*r,t*.27,.42+.48*r);
      });
      if(frame.eye&&blink)applyCel(c,pose(key,blink>.76?'blink':'half'));
      for(let i=0;i<22;i++){
        const u=(i*.618+t*(.079+i%4*.015))%1,side=i%2?1:-1;
        const xx=768+side*(387+(i*169)%390)+Math.sin(u*6+i)*89;
        const yy=u*1152-64;
        c.save();c.translate(xx,yy);c.rotate(u*5+i);
        c.globalAlpha*=Math.sin(Math.PI*u)*.78;
        if(i%3===0){
          c.scale(1,Math.cos(i+u*7));c.fillStyle='#ffdadd';
          c.beginPath();c.moveTo(-16,0);c.bezierCurveTo(0,-11,24,-13,10,0);
          c.bezierCurveTo(15,11,-5,13,-16,0);c.fill();
        }else star(c,0,0,4+i%8,0,.86);
        c.restore();
      }
    }
    show(initial);
    return {show,draw,tap(){kick=performance.now()/1000;}};
  }
  function sequence(song){
    const list={
      title:['screw','wire','office','light'],shop:['wire','screw','card','light'],
      cafe:['screw','office','wire','light'],story:['cpu','screw','wire','office'],
      night:['card','wire','screw','office'],report:['wire','card','screw','light'],
      ticket:['office','screw','card','light'],encore:['screw','office','card','light']
    };
    return list[song];
  }
  return {path,scene,picture,prepare,sequence,cover};
})();
