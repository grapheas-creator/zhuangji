/* Use the shipped stage, including its pointer capture paths and key bindings.
   Replace only the muted clock, so 168 performances need not play in real time. */
async ({full=false,keyboard=false}={})=>{
  if(!WCAudio.muted)WCAudio.toggleMute();
  const raf=()=>new Promise(r=>requestAnimationFrame(r));
  const host=document.createElement('div');
  host.id='rhHome';
  host.style.cssText='position:fixed;z-index:100000;inset:0;display:block';
  document.body.appendChild(host);
  let now=performance.now(),count=0;
  const stats={};
  const ensure=(ok,msg)=>{if(!ok)throw Error(msg)};
  performance.now=()=>now;
  try{
    const songs=full?Object.keys(WCBeat.songs):['title','switch','watch','butter'];
    for(const song of songs)for(let level=0;level<4;level++){
      const page=WCBeat.sheet(song,level),base=now+(page.bar+.07)*1000;
      const prefs={speed:1,offset:0};
      let result;
      WCBeatStage.start(host,{},page,prefs,{complete:x=>result=x});
      for(let i=0;i<240&&!host.querySelector('.rh-curtain[hidden]');i++)await raf();
      ensure(host.querySelector('.rh-curtain[hidden]'),'未开始 '+song);
      const field=host.querySelector('.rh-field'),box=field.getBoundingClientRect();
      const queue=[];
      const add=(t,type,hand,lane=hand,rise=0)=>queue.push([t,type,hand,lane,rise]);
      for(const n of page.notes){
        const {kind,hand,at,end}=n;
        stats[kind]=(stats[kind]||0)+1;
        if(keyboard){
          const code=kind==='flick'?(hand?'KeyJ':'KeyF'):(hand?'KeyK':'KeyD');
          add(at,'keydown',code);
          add(end+(kind==='lift'?0:.034),'keyup',code);
          continue;
        }
        if(kind==='catch')continue;
        add(at,'pointerdown',hand);
        if(kind==='slide'){
          add((at+end)/2,'pointermove',hand,1-hand);
          add(end+.025,'pointerup',hand,1-hand);
        }else if(kind==='flick'){
          add(at+.054,'pointermove',hand,hand,40);
          add(at+.078,'pointerup',hand,hand,52);
        }else{
          add(end+(kind==='lift'?0:.033),'pointerup',hand);
        }
      }
      queue.sort(([a],[b])=>a-b);
      for(const [time,type,hand,lane,rise] of queue){
        now=base+time*1000;
        if(keyboard)window.dispatchEvent(new KeyboardEvent(type,{code:hand,bubbles:true}));
        else field.dispatchEvent(new PointerEvent(type,{
          pointerId:hand+3,pointerType:'touch',clientX:box.left+box.width*(lane?.77:.23),
          clientY:box.top+box.height*.8-rise,bubbles:true,cancelable:true
        }));
      }
      now=base+(page.duration+.6)*1000;
      await raf();await raf();
      ensure(result?.grade==='AP',song+' '+level+' '+JSON.stringify(result));
      ensure(!host.querySelector('#rhStage'),'演奏舞台未清理');
      count++;
    }
    return {count,stats};
  }finally{delete performance.now;host.remove();}
}
