/* 安卓客户端混音。长曲从已校验的本地 Blob 流式播放，短音效共用一个解码缓冲。
   只在标题出现后启用。即使设备没有音频解码器也不阻塞游戏启动。 */
(function(){
  'use strict';
  const byId=id=>document.getElementById(id);
  const read=key=>{try{return localStorage.getItem(key);}catch(e){return null;}};
  const write=(key,value)=>{try{localStorage.setItem(key,value);}catch(e){}};
  const clamp=v=>Math.min(1,Math.max(0,v));
  const levels={music:.8,sfx:.8,voice:1};
  try{
    const saved=JSON.parse(read('pcbs_vol'));
    for(const k of Object.keys(levels))if(Number.isFinite(saved?.[k]))levels[k]=clamp(saved[k]);
  }catch(e){}
  let muted=read('pcbs_audio_muted')==='1',coachOn=read('pcbs_coach_voice')!=='0';
  let ready=false,hidden=document.hidden,hold=true,theme='title',record=null;
  let ctx,master,musicGain,effectsGain,voiceGain,bank,bankTask,deck,retired,voice;
  let activePreview='',pendingCue=null,scoreSerial=0,lastAction=-Infinity;
  const streamOnly=new Set();
  const sounds=new Map(),last=new Map(),rounds=new Map();
  const sceneEffects=['shutter','knock','tea'];
  const enabled=()=>ready&&!hidden&&!muted;
  const canRecord=()=>enabled()&&!hold&&levels.music>0&&activePreview!=='music';
  const asset=name=>WCAssets.url('assets/audio/'+name+'.ogg');

  function gain(bus,value,seconds=.025){
    if(!bus)return;
    const t=ctx.currentTime;
    bus.gain.cancelScheduledValues(t);
    if(seconds&&value>0)bus.gain.setTargetAtTime(value,t,seconds);
    else bus.gain.setValueAtTime(value,t);
  }
  function route(to,amount=1){
    const node=ctx.createGain();
    node.gain.value=amount;
    node.connect(to);
    return node;
  }
  function decodeBank(){
    if(!ctx||bank||bankTask)return;
    bankTask=fetch(asset('cues')).then(r=>r.arrayBuffer()).then(ab=>ctx.decodeAudioData(ab))
      .then(buffer=>{bank=buffer;}).catch(()=>{bankTask=null;});
  }
  function wake(){
    if(!enabled())return;
    if(!ctx){
      const Context=window.AudioContext||window.webkitAudioContext;
      if(Context)try{
        ctx=new Context({latencyHint:'interactive'});
        const limiter=ctx.createDynamicsCompressor();
        limiter.threshold.value=-5;limiter.knee.value=4;limiter.ratio.value=9;
        limiter.attack.value=.002;limiter.release.value=.15;
        limiter.connect(ctx.destination);
        master=route(limiter,.93);
        musicGain=route(master,levels.music);
        effectsGain=route(master,levels.sfx);
        voiceGain=route(master,levels.voice);
      }catch(e){ctx=null;}
    }
    if(ctx&&ctx.state!=='running')ctx.resume().catch(()=>{});
    decodeBank();
  }
  // 录音以约 -20 LUFS 为目标。压低的是配乐和唱片，语音滑块不会改动其他声道。
  const voiceTrim={
    accept:1.19,cpu_ig:1.3,cpu_target:1.15,cpu_slider:1.19,'buy:mb':1.2,'install:mb':1.29,
    'buy:cpu':1.3,'install:cpu':1.56,'buy:ram':1.27,'install:ram':1.17,'buy:cooler':1.24,
    'install:cooler':1.11,'buy:disk':1.15,'install:disk':1.32,'buy:psu':1.22,'install:psu':1.1,
    'buy:case':1.08,'install:case':1.11,'install:gpu':1.33,paste:1.36,paste2:1.36,
    checks:1.27,deliver:1.29,close:1.1,install2:1.23,gotoInv:1.41
  };
  const duck=()=>voice?.playing ? .32 : 1;
  function mix(){
    const m=levels.music*duck();
    gain(master,enabled() ? .93 : 0,.009);
    gain(musicGain,m,voice?.playing ? .026 : .16);
    gain(effectsGain,levels.sfx*(voice?.playing ? .42 : 1));
    gain(voiceGain,levels.voice);
    for(const channel of [deck,record]){
      if(channel&&!channel.bus)channel.el.volume=clamp(m*channel.trim);
    }
    if(voice?.el&&!voice.bus)voice.el.volume=clamp(levels.voice*voice.trim);
  }
  function channel(el,to,trim=1){
    let bus,source;
    if(ctx&&to)try{
      bus=route(to,trim);
      source=ctx.createMediaElementSource(el);
      source.connect(bus);
    }catch(e){bus=null;}
    return {el,bus,source,trim};
  }
  function dispose(ch){
    if(!ch)return;
    clearTimeout(ch.timeout);
    ch.el.onplaying=ch.el.onended=ch.el.onerror=null;
    ch.el.pause();
    ch.source?.disconnect();
    ch.bus?.disconnect();
    if(!ch.clock){
      ch.el.removeAttribute('src');
      ch.el.load();
    }
  }
  function usableMusic(){
    return enabled()&&levels.music>0&&!record&&activePreview!=='music';
  }
  function pauseScore(){
    dispose(retired);retired=null;
    if(deck){
      deck.el.pause();
      gain(deck.bus,0,0);
    }
  }
  function startScore(){
    if(!usableMusic()){pauseScore();return;}
    if(deck?.name!==theme){
      dispose(retired);
      retired=deck;
      if(retired){
        const out=retired;
        if(out.bus&&!out.el.paused){
          // 收住旧曲的鼓点再带入新曲，避免两个不同拍位的节奏叠在一起。
          out.bus.gain.cancelScheduledValues(ctx.currentTime);
          out.bus.gain.setTargetAtTime(.00001,ctx.currentTime,.031);
          out.timeout=setTimeout(()=>{if(retired===out){dispose(out);retired=null;}},192);
        }else{dispose(out);retired=null;}
      }
      if(ctx&&window.WCScore&&window.WC_SCORE?.[theme]&&!streamOnly.has(theme)){
        const bus=route(musicGain,0);
        deck={bus,trim:1,clock:true,el:WCScore(ctx,bus,theme,asset(theme))};
      }else{
        const el=new Audio();
        el.loop=true;
        deck=channel(el,musicGain);
        el.src=asset(theme);
      }
      scoreSerial++;
      deck.name=theme;
      if(deck.bus)gain(deck.bus,0,0);
      else deck.el.volume=levels.music*duck();
      const current=deck,el=current.el;
      if(current.clock)el.onerror=()=>{
        if(deck!==current)return;
        // 个别旧 WebView 不支持独立解码 Opus，回落到原始的整首本地文件。
        streamOnly.add(current.name);
        dispose(current);deck=null;
        startScore();
      };
      el.onplaying=()=>{
        if(deck!==current||!usableMusic()){el.pause();return;}
        if(current.bus){
          const t=ctx.currentTime;
          current.bus.gain.cancelScheduledValues(t);
          current.bus.gain.setTargetAtTime(1,t+(retired?.bus ? .074 : 0),.076);
        }
      };
    }
    // 部分 WebView 不允许自动播放。保留暂停状态，等下一次真实操作再试。
    if(deck.el.paused)deck.el.play().catch(()=>{});
  }
  function focusRecord(ch){
    record=ch;
    if(ch){pauseScore();mix();}
    else startScore();
  }


  function stopVoice(){
    const old=voice;
    if(!old)return;
    voice=null;
    if(old.el)dispose(old);
    if(old.utterance)try{speechSynthesis.cancel();}catch(e){}
    if(activePreview==='voice')activePreview='';
    mix();
  }
  function say(key,text,preview=false){
    if(!enabled()||!levels.voice||(!preview&&!coachOn))return false;
    stopVoice();
    wake();
    const uri=window.COACH_VOICE?.[key];
    const started=()=>{if(voice===item){item.playing=true;mix();}};
    const ended=()=>{if(voice===item)stopVoice();};
    const item=voice={key};
    if(preview)activePreview='voice';
    function fallback(){
      if(voice!==item)return;
      if(item.el){dispose(item);item.el=null;}
      if(!text||!window.speechSynthesis){ended();return;}
      try{
        const u=item.utterance=new SpeechSynthesisUtterance(text.replace(/<[^>]+>/g,''));
        u.lang='zh-CN';u.rate=1.05;u.pitch=1.15;u.volume=levels.voice;
        const zh=speechSynthesis.getVoices().find(v=>/zh|Chinese/i.test(v.lang+v.name));
        if(zh)u.voice=zh;
        u.onstart=started;
        u.onend=u.onerror=ended;
        speechSynthesis.speak(u);
      }catch(e){ended();}
    }
    if(uri){
      const el=new Audio();
      Object.assign(item,channel(el,voiceGain,voiceTrim[key]||1));
      if(!item.bus)el.volume=clamp(item.trim*levels.voice);
      el.onplaying=started;el.onended=ended;
      el.src=uri;
      el.play().catch(fallback);
    }else fallback();
    return !!voice;
  }

  function stopCue(name){
    if(pendingCue?.name===name)pendingCue=null;
    const ch=sounds.get(name);
    if(!ch)return;
    sounds.delete(name);
    const {node,bus}=ch;
    node.onended=()=>{node.disconnect();bus.disconnect();};
    if(ctx.state==='running'&&enabled()){
      // 快进镜头和跳过开机自检时，留一个极短的淡出以免爆音。
      bus.gain.cancelScheduledValues(ctx.currentTime);
      bus.gain.setValueAtTime(bus.gain.value,ctx.currentTime);
      bus.gain.linearRampToValueAtTime(0,ctx.currentTime+.012);
      node.stop(ctx.currentTime+.013);
    }else{
      node.stop();node.disconnect();bus.disconnect();
    }
  }
  function stopPreview(){
    const old=activePreview;
    activePreview='';
    if(old==='voice')stopVoice();
    if(old==='sfx')stopCue('gpu');
    if(old==='music'){stopCue('preview');syncMusic();}
  }
  function cue(name,preview=''){
    const music=name==='preview';
    if(!enabled()||!(music?levels.music:levels.sfx))return;
    if(!WC_EFFECTS[name])return;
    // 只让玩家主动点的试听打断其他声音。连续装拆不排队、不堆叠，语音优先。
    const now=performance.now();
    const busy=()=>activePreview||voice?.playing||sounds.size||
      now-lastAction<950||now-(last.get(name)??-Infinity)<1750;
    if(!preview&&busy())return;
    wake();
    if(!ctx)return;
    const play=()=>{
      if(!bank||!enabled()||!(music?levels.music:levels.sfx))return;
      if(preview&&activePreview!==preview)return;
      if(!preview){
        if(busy()||ctx.state!=='running')return;
        lastAction=performance.now();
        last.set(name,lastAction);
      }
      stopCue(name);
      const next=rounds.get(name)||1;
      const offsets=WC_EFFECTS[next===1?name:name+next];
      rounds.set(name,WC_EFFECTS[name+(next+1)]?next+1:1);
      const node=ctx.createBufferSource(),bus=route(music?musicGain:effectsGain);
      node.buffer=bank;
      node.connect(bus);
      node.onended=()=>{
        node.disconnect();bus.disconnect();
        if(sounds.get(name)?.node===node)sounds.delete(name);
        if(preview&&activePreview===preview)stopPreview();
      };
      sounds.set(name,{node,bus});
      node.start(0,offsets[0],offsets[1]);
    };
    if(bank)play();
    else{
      const request=pendingCue={name};
      bankTask?.then(()=>{
        if(request!==pendingCue)return;
        pendingCue=null;
        if(!bank){if(preview)stopPreview();return;}
        if(preview||performance.now()-now<175)play();
      });
    }
  }
  const fx={};
  for(const name of [...sceneEffects,'remove','boot'])fx[name]=()=>cue(name);
  fx.install=cat=>{if(cat==='ram'||cat==='gpu'||cat==='case')cue(cat);};
  fx.stop=stopCue;
  function preview(kind){
    stopPreview();
    if(!enabled()||!levels[kind])return;
    stopVoice();
    if(kind==='voice'){say('install:gpu','把显卡装上去。',true);return;}
    wake();
    if(!ctx)return;
    activePreview=kind;
    if(kind==='music')syncMusic();
    cue(kind==='music'?'preview':'gpu',kind);
  }

  // 在一串对白、微信和选择卡之间保留当前配乐，不短暂切回营业曲。
  function scene(){
    const plot=byId('plotEvent');
    if(plot){
      if(plot.dataset.music)return plot.dataset.music;
      const id=plot.dataset.scene;
      if(id==='robberyCase')return 'night';
      if(id==='policeCaseVisit'||plot.dataset.closed==='true')return 'report';
      return 'story';
    }
    const flags=document.body.classList;
    if(flags.contains('title-open'))return 'title';
    if(byId('diffPick'))return 'cafe';
    if(byId('dayOverlay')||byId('storyPop')||byId('chatPop')||byId('startLoad'))return 'story';
    if(flags.contains('scene-mode')||flags.contains('story-curtain')||flags.contains('story-mode')){
      return theme==='shop'||theme==='title'?'story':theme;
    }
    return 'shop';
  }
  function syncMusic(){
    window.MusicPlayer?.sync?.();
    startScore();
  }
  function checkScene(){
    if(!ready)return;
    const next=scene();
    const busy=next!=='shop'||!!byId('hoOverlay')||!!byId('dayOpen');
    if(next===theme&&busy===hold)return;
    if(next!==theme)sceneEffects.forEach(stopCue);
    theme=next;hold=busy;
    if(hold)stopVoice();
    syncMusic();
  }
  function reflect(){
    const button=byId('btnMute');
    if(button){
      button.textContent=muted?'🔇':'🔊';
      button.title=muted?'恢复所有声音':'静音';
      button.setAttribute('aria-label',button.title);
      button.setAttribute('aria-pressed',String(muted));
    }
    const coach=byId('tutVoice');
    if(coach){
      coach.setAttribute('aria-pressed',String(!!(coachOn&&!muted&&levels.voice)));
      coach.querySelector('span').textContent=coachOn&&!muted&&levels.voice?'语音':'静音';
    }
  }
  function apply(){
    if(enabled())wake();
    if(!enabled()||!levels.voice)stopVoice();
    if(activePreview&&(!enabled()||!levels[activePreview]))stopPreview();
    if(!enabled()||!levels.sfx){
      if(pendingCue?.name!=='preview'||!enabled())pendingCue=null;
      for(const name of sounds.keys())if(name!=='preview')stopCue(name);
    }
    mix();reflect();syncMusic();
    if(!enabled()&&ctx?.state==='running'){
      // Android 快速切出又切回时，suspend 可能比 pageshow 更晚完成。
      ctx.suspend().then(()=>{if(enabled())wake();}).catch(()=>{});
    }
  }

  function start(){
    if(ready)return;
    ready=true;
    theme=scene();hold=theme!=='shop';
    apply();
    const observer=new MutationObserver(checkScene);
    observer.observe(document.body,{childList:true,attributes:true,attributeFilter:['class']});
  }
  function setVolume(key,value){
    if(!Object.prototype.hasOwnProperty.call(levels,key)||!Number.isFinite(value))return;
    levels[key]=clamp(value);
    if(key==='voice'&&voice?.utterance)stopVoice();
    write('pcbs_vol',JSON.stringify(levels));
    apply();
  }
  function toggleMute(){
    muted=!muted;
    write('pcbs_audio_muted',muted?'1':'0');
    apply();
  }
  function toggleCoach(){
    coachOn=!coachOn;
    write('pcbs_coach_voice',coachOn?'1':'0');
    if(!coachOn)stopVoice();
    reflect();
  }
  function visibility(hide){
    if(hidden===hide)return;
    hidden=hide;
    if(ready)apply();
  }
  function gesture(){
    if(!enabled())return;
    if(!ctx||ctx.state!=='running')wake();
    if(usableMusic()&&deck?.el.paused)startScore();
  }
  document.addEventListener('visibilitychange',()=>visibility(document.hidden));
  window.addEventListener('pagehide',()=>visibility(true));
  window.addEventListener('pageshow',()=>visibility(document.hidden));
  for(const type of ['pointerdown','touchend','keydown'])document.addEventListener(type,gesture,{passive:true,capture:true});
  window.WCAudio={
    start,checkScene,levels,fx,setVolume,toggleMute,toggleCoach,preview,stopPreview,say,stopVoice,focusRecord,
    recordChannel:el=>channel(el,musicGain),
    setRecordLevel(ch,value){
      ch.trim=value;
      if(ch.bus)gain(ch.bus,value,0);
      else ch.el.volume=clamp(levels.music*duck()*value);
    },
    get muted(){return muted;},
    get coachOn(){return coachOn;},
    get canRecord(){return canRecord();},
    get status(){
      return {theme,hidden,muted,hold,score:deck&&!deck.el.paused?deck.name:null,record:!!record,
        scoreSerial,clock:!!deck?.clock,position:deck?.el.currentTime||0,
        voice:voice?.playing?voice.key:null,duck:duck(),cues:[...sounds.keys()],bank:!!bank};
    }
  };
})();
