window.WCBeatStage=(()=>{
  'use strict';
  const latency=ctx=>ctx?Math.min(.32,ctx.outputLatency||0):0;
  function dispatchDelay(e){
    const delay=e?.isTrusted?(performance.now()-e.timeStamp)/1000:0;
    return delay>0&&delay<.15?delay:0;
  }
  function sound(bus,page,alive){
    const {ctx,music,fx}=bus||{};
    const sources=new Set(), gains=new Set();
    let clips=null;
    async function prepare(){
      if(!ctx)return;
      clips=await WCScore.excerpt(ctx,page.song,page.start,page.duration,alive);
      // 轻打击乐只进演奏。与原曲共用偏移、暂停点和同一个采样时钟。
      if(page.percussion&&alive()){
        const url=WCAssets.url('assets/audio/beat-'+page.song+'.ogg');
        const bytes=await (await fetch(url)).arrayBuffer();
        if(!alive())return;
        const buffer=await ctx.decodeAudioData(bytes);
        if(buffer.duration+.001<page.start+page.duration)throw Error('节奏声部不完整');
        clips.push({at:0,offset:page.start,length:page.duration,buffer});
      }
    }
    function clean(node){
      sources.delete(node);node.disconnect();
    }
    function watch(node){
      node.onended=()=>clean(node);sources.add(node);
    }
    function stop(){
      for(const node of sources){
        node.onended=null;
        try{node.stop();}catch{}
        clean(node);
      }
      for(const v of gains)v.disconnect();
      gains.clear();
    }
    function tick(at,freq,level,secs=.038,calibration=false){
      if(!ctx||!WCAudio.levels[calibration?'music':'sfx']||WCAudio.muted)return;
      const node=ctx.createOscillator(),v=ctx.createGain();
      node.type='sine';
      node.frequency.setValueAtTime(freq,at);
      node.frequency.exponentialRampToValueAtTime(freq*.62,at+secs);
      v.gain.setValueAtTime(.0001,at);
      v.gain.linearRampToValueAtTime(level,at+.002);
      v.gain.exponentialRampToValueAtTime(.0001,at+secs);
      node.connect(v);v.connect(calibration?music:fx);gains.add(v);
      watch(node);node.onended=()=>{clean(node);v.disconnect();gains.delete(v);};
      node.start(at);node.stop(at+secs);
    }
    function current(){return ctx?ctx.currentTime:performance.now()/1000;}
    function launch(from){
      const lead=page.bar, start=current()+lead+.07;
      if(ctx){
        const master=ctx.createGain();
        master.connect(music);gains.add(master);
        const digitize=t=>Math.round(t*ctx.sampleRate)/ctx.sampleRate;
        master.gain.setValueAtTime(0,start);
        master.gain.linearRampToValueAtTime(1,start+.011);
        const end=start+page.duration-from;
        master.gain.setValueAtTime(1,Math.max(end-.36,start+.012));
        master.gain.linearRampToValueAtTime(.0001,Math.max(end,start+.016));
        for(let j=0;j<page.count;j++){
          const tone=j===page.count-1?1220:j%page.beats===0?970:810;
          tick(start-lead+j*page.beat,tone,.19,.078);
        }
        for(const p of clips){
          if(p.at+p.length<=from)continue;
          const node=ctx.createBufferSource(),skip=Math.max(0,from-p.at);
          node.buffer=p.buffer;node.connect(master);watch(node);
          node.start(digitize(start+p.at+skip-from),p.offset+skip);
          node.stop(digitize(start+p.at+p.length-from));
        }
      }
      // 绘制和输入一起跟随可听见的拍点。设备没有报告输出延迟时可手动校音。
      const lag=latency(ctx);
      return ()=>current()-start-lag;
    }
    return {prepare,launch,stop,tick,hit:(h,high)=>tick(current(),h?1110:825,high?.11:.066)};
  }

  const text={perfect:'PERFECT',good:'GREAT',ok:'GOOD',held:'按住',miss:'MISS',empty:'空按'};
  const keys={KeyD:0,KeyF:0,ArrowLeft:0,KeyK:1,KeyJ:1,ArrowRight:1};
  function start(host,job,page,prefs,handlers){
    const calm=reducedMotion(), level=page.level, mode=page.mode;
    const frames=WCRhythmArt.sequence(page.song,state.life.car);
    const root=document.createElement('div');
    root.id='rhStage';root.dataset.level=level;
    const pc=document.body.classList.contains('desktop');
    const paw='<svg aria-hidden="true" viewBox="0 0 28 24" fill="currentColor"><path d="M4 18c0-3 6-9 10-9s10 6 10 9c0 7-7 3-10 3s-10 4-10-3Z"/><ellipse cx="4" cy="10" rx="3" ry="4"/><ellipse cx="10" cy="5" rx="3" ry="4"/><ellipse cx="18" cy="5" rx="3" ry="4"/><ellipse cx="24" cy="10" rx="3" ry="4"/></svg>';
    root.innerHTML=`<div class="rh-pic"></div>
      <div class="rh-status">
        <div class="rh-score"><small>${mode.name}　·　${WCBeat.songs[page.song].title||WCAudio.tracks[page.song]}</small>
          <strong>0000000</strong></div>
        <div class="rh-metric"><small>连击</small><b>0</b></div>
        <button class="rh-pause" aria-label="暂停演奏"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 3h5v18H5zM14 3h5v18h-5z"/></svg></button>
        <div class="rh-elapsed"><i></i></div>
      </div>
      <div class="rh-grade" hidden></div>
      <div class="rh-field">
        <canvas aria-hidden="true"></canvas>
        <div class="rh-count"><b></b><span></span></div>
        <div class="rh-keys"><button aria-label="左轨 D">${pc?level?'<i>D　↑ F</i>':'<i>D</i>':paw}<span>左</span></button>
          <button aria-label="右轨 K">${pc?level?'<i>K　↑ J</i>':'<i>K</i>':paw}<span>右</span></button></div>
      </div>
      <div class="rh-curtain"><div class="rh-prompt"><small>${WCBeat.songs[page.song].title||WCAudio.tracks[page.song]}</small>
        <strong>准备乐谱中…</strong><span></span>
        <div hidden><button class="rh-go">继续演奏</button><button class="rh-reset">重新开始</button>
        <button class="rh-leave">回到委托</button></div></div></div>`;
    host.replaceChildren(root);
    const $=q=>root.querySelector(q);
    const screen=$('.rh-curtain'),pause=$('.rh-pause'),counter=$('.rh-count'),grade=$('.rh-grade'),
      score=$('.rh-score strong'),combo=$('.rh-metric b'),progress=$('.rh-elapsed i');
    const lanes=$('.rh-field'),pads=[...root.querySelectorAll('.rh-keys button')];
    const events=new AbortController(), signal=events.signal;
    const art=WCRhythmArt.scene($('.rh-pic'),frames[0],calm);
    let phase='loading',clock,from=0,saved=0,raf,autoPause=false,step=-1,notice,ready=false;
    const pointers=new Map(), pressed=[false,false];
    const alive=()=>!signal.aborted;
    const bus=WCAudio.beatBus(),song=sound(bus,page,alive);
    const offset=bus?prefs.offset/1000:0;
    const beat=WCBeat.create(page,onHit),field=WCBeatField($('.rh-field canvas'),page,beat,prefs.speed,calm);
    const on=(node,event,cb,opts)=>node.addEventListener(event,cb,{...opts,signal});
    const playing=()=>phase==='live';
    // from 始终记录原声的播放位置。只有判定和绘制才应用校音值。
    const chartTime=lead=>from+lead-offset;
    const eventLead=e=>clock()-dispatchDelay(e);
    let rejoin=false;
    function resumeHolds(){
      if(!rejoin)return;
      rejoin=false;
      pads.forEach((el,h)=>{
        el.classList.remove('rejoin');
        if(beat.keys[h]&&!pressed[h])beat.up(h,chartTime(0),true);
      });
    }
    function onHit(note,k,s){
      clearTimeout(notice);
      grade.dataset.grade=k;grade.textContent=text[k];grade.hidden=false;
      if(!calm)grade.animate?.([{scale:'1.2',opacity:.75},{scale:'1',opacity:1}],{duration:147});
      notice=setTimeout(()=>grade.hidden=true,395);
      if(k!=='empty')field.hit(note.hand,k);
      const value=WCBeat.tally(page,s);
      score.textContent=String(value.score).padStart(7,'0');
      combo.textContent=s.combo;
      if(k!=='miss'&&k!=='empty'){
        song.hit(note.hand,k==='perfect');
        art.tap();
        if(!calm)combo.animate?.([{scale:'1.27'},{scale:'1'}],{duration:155});
      }
    }
    function backdrop(t){
      // 镜头只跟随音乐乐句。连击和失误均不打断演出。
      const time=Math.max(0,Math.min(t,page.duration));
      const bar=time/page.bar, span=page.bars<=12?2:4;
      const phase=Math.min(Math.floor(bar/span),Math.ceil(page.bars/span)-1);
      if(step!==phase){
        step=phase;
        const finale=bar+span>=page.bars&&phase*span>=page.bars-span;
        const index=finale?frames.length-1:phase%(frames.length-1);
        art.show(frames[index]);
      }
      progress.style.transform='scaleX('+(time/page.duration)+')';
      art.draw((bar-phase*span)/span,t,page.beat);
    }
    function draw(){
      if(!playing())return;
      if(!root.isConnected){destroy();return;}
      const lead=clock(),t=chartTime(lead);
      if(lead<0){
        counter.hidden=false;
        const count=Math.ceil(-lead/page.beat);
        const label=count>page.count?'♪':String(count);
        if(counter.firstElementChild.textContent!==label){
          counter.firstElementChild.textContent=label;
          if(!calm)counter.firstElementChild.animate?.([{scale:'1.3'},{scale:'1'}],{duration:190});
        }
      }else{
        counter.hidden=true;
        resumeHolds();
      }
      const counting=(from>0||rejoin)&&lead<0;
      if(!counting)beat.advance(t);
      const here=counting?chartTime(0):t;
      backdrop(here);
      field.draw(here,pressed);
      if(lead>=0&&t>=page.duration+.32){
        const result=beat.finish();
        destroy();
        handlers.complete(result);
        return;
      }
      raf=requestAnimationFrame(draw);
    }
    function down(hand,id,e){
      if(!playing()||pointers.has(id)||pressed[hand])return;
      const lead=eventLead(e);
      if(lead>=0)resumeHolds();
      if(from&&lead<-.23&&!beat.keys[hand])return;
      const key=typeof id==='string',upstroke=level>0&&(id==='KeyF'||id==='KeyJ');
      const pt={hand,x:e.clientX,y:e.clientY,key};
      pointers.set(id,pt);
      pressed[hand]=true;pads[hand].classList.add('down');
      if(beat.keys[hand]){
        if(upstroke&&beat.keys[hand].kind==='flick')beat.flick(hand,chartTime(Math.max(0,lead)));
        return;
      }
      const here=chartTime(lead);
      if(key&&!upstroke&&beat.keys[1-hand]?.kind==='catch'&&
         [...pointers.values()].some(p=>p.key&&p.hand!==hand)){
        pt.link=beat.keys[1-hand];
        beat.cross(1-hand,here);
      }else beat.down(hand,here,upstroke);
    }
    // Keep pointer ownership with the original lane. A second thumb tapping
    // the destination cannot stand in for moving the first finger across.
    function move(e){
      const pt=pointers.get(e.pointerId);
      if(!pt||!playing())return;
      const lead=eventLead(e),h=pt.hand,note=beat.keys[h];
      if(!note||rejoin&&lead<0)return;
      const box=lanes.getBoundingClientRect();
      const dx=e.clientX-pt.x,dy=pt.y-e.clientY;
      if(note.kind==='flick'&&dy>Math.max(16,Math.min(34,box.height*.057))&&dy>Math.abs(dx)*.9){
        beat.flick(h,chartTime(lead));
      }else if(note.kind==='catch'){
        const toward=h?-1:1,side=toward*(e.clientX-box.left-box.width/2);
        // A small deadband prevents touch jitter along the centre divider.
        if(side>=4&&dx*toward>=Math.min(32,box.width*.075))beat.cross(h,chartTime(lead));
        else if(side<-4&&note.state==='arrived')beat.cross(h,chartTime(lead),false);
      }
    }
    function up(id,e){
      const pt=pointers.get(id);
      if(!pt)return;
      if(e.type==='pointerup')move(e);
      const h=pt.hand;
      pointers.delete(id);
      pressed[h]=false;pads[h].classList.remove('down');
      if(!playing())return;
      const lead=eventLead(e);
      if(rejoin&&lead<0)return;
      if(pt.link&&pt.link===beat.keys[1-h])beat.cross(1-h,chartTime(lead),false);
      beat.up(h,chartTime(lead),e.type==='pointercancel'||e.type==='lostpointercapture');
    }
    function release(){
      pointers.clear();pressed.fill(false);
      pads.forEach(el=>el.classList.remove('down'));
    }
    function halt(error=''){
      if(!alive())return;
      if(playing()){
        const lead=clock();
        saved=Math.min(page.duration,from+Math.max(0,lead));
        const at=chartTime(saved-from);
        // Pausing during the count-in must not judge the first note early.
        if(lead>=0)beat.advance(at);
        // Returning to a slide starts on its original lane.
        for(let h=0;h<2;h++)if(beat.keys[h]?.kind==='catch')beat.cross(h,at,false);
        rejoin=beat.keys.some(Boolean);
        song.stop();cancelAnimationFrame(raf);release();
      }
      phase='paused';
      screen.hidden=false;pause.disabled=true;
      $('.rh-prompt strong').textContent=error?'还没开始':'已暂停';
      $('.rh-prompt span').textContent=error||(rejoin?(beat.keys.some(n=>n?.hold)?'长音未结束，倒数时按住亮起的轨道。':'倒数时按住亮起的轨道。'):'');
      $('.rh-prompt div').hidden=false;
      $('.rh-go').hidden=!!error;
      $('.rh-reset').textContent=error?'重新加载':'重新开始';

    }
    async function launch(){
      if(!ready||!alive()||playing()||phase==='starting')return;
      phase='starting';
      if(bus&&bus.ctx.state!=='running'){
        try{await bus.ctx.resume();}catch{}
        if(phase!=='starting'||!alive())return;
        if(bus.ctx.state!=='running'){halt('设备声音暂不可用，请点重新加载。');return;}
      }
      if(document.hidden){halt();return;}
      from=saved;
      counter.lastElementChild.textContent=rejoin?'按住亮起的轨道':'';
      pads.forEach((el,h)=>el.classList.toggle('rejoin',rejoin&&!!beat.keys[h]));
      clock=song.launch(from);
      phase='live';
      screen.hidden=true;pause.disabled=false;
      draw();
    }
    function destroy(){
      if(!alive())return;
      phase='closed';events.abort();clearTimeout(notice);song.stop();
      field.close();cancelAnimationFrame(raf);release();root.remove();
    }
    function pauseNow(){
      if(!alive())return;
      if(phase==='loading'){autoPause=true;return;}
      if(playing()||phase==='starting')halt();
    }
    function back(){
      if(phase==='paused'&&!$('.rh-go').hidden)launch();
      else pauseNow();
    }
    pause.onclick=pauseNow;
    $('.rh-go').onclick=launch;
    $('.rh-reset').onclick=()=>{destroy();handlers.restart();};
    $('.rh-leave').onclick=()=>{destroy();handlers.leave();};
    on(window,'blur',pauseNow);
    on(window,'pagehide',pauseNow);
    on(document,'visibilitychange',()=>{if(document.hidden)pauseNow();});
    on(lanes,'pointerdown',e=>{
      if(e.button>0)return;
      e.preventDefault();e.stopPropagation();
      const box=lanes.getBoundingClientRect();
      if(lanes.setPointerCapture&&e.isTrusted)lanes.setPointerCapture(e.pointerId);
      down(Number(e.clientX-box.left>=box.width/2),e.pointerId,e);
    });
    on(lanes,'pointermove',move);
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])on(lanes,ev,e=>up(e.pointerId,e));
    on(root,'contextmenu',e=>e.preventDefault());
    on(window,'keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey)return;
      if(e.code==='Escape'){
        e.preventDefault();e.stopImmediatePropagation();
        if(!e.repeat)back();
        return;
      }
      const hand=e.code==='Space'&&!level?0:keys[e.code];
      if(hand==null||!playing())return;
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat)down(hand,e.code,e);
    },{capture:true});
    on(window,'keyup',e=>up(e.code,e),{capture:true});
    backdrop(0);field.draw(-page.bar,pressed);
    Promise.all([song.prepare(),WCRhythmArt.prepare(frames,calm)]).then(()=>{
      if(!alive())return;
      ready=true;
      if(autoPause||document.hidden)halt();
      else launch();
    }).catch(e=>{
      console.warn('乐曲未就绪',e);
      halt('没能读到这段音乐，委托还在。');
    });
    return {back,destroy};
  }
  // 只用听觉给拍点，唱片回弹由玩家的实际按键触发，不用闪光暗示应该何时按。
  function calibrate(host,previous,done){
    const el=document.createElement('div');
    el.id='rhStage';
    const label=value=>(value>0?'+':'')+value+' ms';
    el.innerHTML=`<div class="rh-curtain"><div class="rh-prompt rh-calibration">
        <small>跟拍校准　·　当前 ${label(previous)}</small>
        <strong>听滴声，跟着点</strong>
        <span>先听两声低音，再跟着高音点唱片或按空格。</span>
        <button class="rh-tap" aria-label="跟拍"><b>♪</b></button>
        <div class="rh-samples">${'<i></i>'.repeat(8)}</div>
        <button class="rh-go" hidden>应用</button>
        <button class="rh-reset" hidden>再测一次</button>
        <button class="rh-leave">返回设置</button>
      </div></div>`;
    host.replaceChildren(el);
    const bus=WCAudio.beatBus(),ctx=bus?.ctx,metro=sound(bus),step=WCBeat.beat;
    const $=q=>el.querySelector(q),events=new AbortController(),{signal}=events;
    const tap=$('.rh-tap'),apply=$('.rh-go'),retry=$('.rh-reset');
    const notes=$('.rh-samples').children,hit=new Map();
    let raf,first,offset=null,listening=false;
    function close(value){
      if(signal.aborted)return;
      events.abort();metro.stop();cancelAnimationFrame(raf);el.remove();
      done(value);
    }
    function finish(error){
      listening=false;metro.stop();cancelAnimationFrame(raf);
      offset=error?null:WCBeat.suggestOffset([...hit.values()]);
      tap.hidden=true;apply.hidden=offset==null;retry.hidden=false;
      $('strong').textContent=offset==null?'还没测准':'建议 '+label(offset);
      $('span').textContent=error||(offset==null?'再听一轮，跟着声音匀速点。':'应用后，音符会按这个时间到达判定线。');
      apply.textContent='应用 '+label(offset);
    }
    function read(){
      if(!listening||signal.aborted)return;
      if(ctx.currentTime-first-latency(ctx)>step*9+.3)finish();
      else raf=requestAnimationFrame(read);
    }
    async function run(){
      if(!ctx){finish('设备声音暂不可用，仍可手动调整。');return;}
      if(ctx.state!=='running')try{await ctx.resume();}catch{}
      if(signal.aborted)return;
      if(ctx.state!=='running'){finish('请先恢复设备声音。');return;}
      hit.clear();listening=true;apply.hidden=true;retry.hidden=true;
      tap.hidden=false;tap.firstElementChild.textContent='♪';
      for(const i of notes)i.classList.remove('hit');
      $('strong').textContent='听滴声，跟着点';
      $('span').textContent='先听两声低音，再跟着高音点唱片或按空格。';
      first=ctx.currentTime+.66;
      for(let i=0;i<10;i++)metro.tick(first+i*step,i<2?650:950,.28,.097,true);
      read();
    }
    function press(e){
      if(!listening||e.repeat||signal.aborted)return;
      const elapsed=ctx.currentTime-first-latency(ctx)-dispatchDelay(e);
      const n=Math.round(elapsed/step);
      if(n<2||n>=10||hit.has(n))return;
      hit.set(n,(elapsed-n*step)*1000);
      notes[n-2].classList.add('hit');
      tap.firstElementChild.textContent=hit.size;
      if(!reducedMotion())tap.animate?.([{scale:'.9'},{scale:'1'}],{duration:146});
    }
    window.addEventListener('keydown',e=>{
      if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();return;}
      if(listening&&['Space','KeyD','KeyK','KeyF','KeyJ'].includes(e.code)){
        e.preventDefault();e.stopImmediatePropagation();press(e);
      }
    },{signal,capture:true});
    window.addEventListener('blur',()=>close(),{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)close();},{signal});
    tap.onpointerdown=e=>{if(!e.button){e.preventDefault();press(e);}};
    apply.onclick=()=>close(offset);retry.onclick=run;$('.rh-leave').onclick=()=>close();
    run();
    return {back:()=>close()};
  }
  return {start,calibrate};
})();
