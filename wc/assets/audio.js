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
  let activePreview='',pendingCue=null,scoreSerial=0,lastAction=-Infinity,beforeShow=null;
  const streamOnly=new Set();
  const sounds=new Map(),last=new Map(),rounds=new Map();
  const sceneEffects=['shutter','knock','tea','message'];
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
  // 语音播放期间压低配乐和唱片，不改动玩家设置的音量。
  const duck=()=>voice?.playing ? .32 : 1;
  function mix(){
    const m=levels.music*duck();
    gain(master,enabled() ? .93 : 0,.009);
    gain(musicGain,m,voice?.playing ? .026 : .16);
    gain(effectsGain,levels.sfx*(voice?.playing ? .42 : 1));
    gain(voiceGain,levels.voice);
    for(const channel of [deck,record]){
      if(channel&&!channel.bus)channel.el.volume=clamp(m*channel.trim);
      if(channel?.intro&&!channel.intro.bus)channel.intro.el.volume=clamp(m);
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
    if(ch.intro)dispose(ch.intro);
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
    const frozen=theme==='nocturne'&&byId('figureView')?.dataset.stage==='held';
    return enabled()&&levels.music>0&&theme!=='film'&&theme!=='rhythm'&&!frozen&&!record&&activePreview!=='music';
  }
  function alignShow(el){
    // Keep the sound with the animation if a muted or buffering player
    // rejoins the performance partway through.
    const time=byId('figureView')?.querySelector('.fig-live progress')?.value||0;
    if(!el.ended&&el.currentTime+.12<time){
      try{el.currentTime=time;}catch{}
    }
  }
  function pauseScore(){
    dispose(retired);retired=null;
    if(deck){
      deck.el.pause();
      deck.intro?.el.pause();
      gain(deck.bus,0,0);
    }
  }
  // 营业时可以换曲，场景仍是 shop，剧情接管和唱片暂停都按场景判断。
  const baseTracks=Object.freeze({
    shop:'风铃偏爱晴天',cafe:'猫步慢三秒',title:'把清晨拧亮',
    story:'桥东来信',night:'雨幕下的两点十七分',report:'听见春天'
  });
  const filmTracks=Object.freeze({...baseTracks,ticket:'零号入场券'});
  const plus=tracks=>Object.freeze({...tracks,encore:'散场以后'});
  const encoreTracks=plus(baseTracks),allTracks=plus(filmTracks);
  let shopTrack='shop',shopTracks=baseTracks,audition='';
  function setShopTrack(name,film=!!shopTracks.ticket,encore=!!shopTracks.encore){
    shopTracks=encore?(film?allTracks:encoreTracks):(film?filmTracks:baseTracks);
    shopTrack=typeof name==='string'&&Object.prototype.hasOwnProperty.call(shopTracks,name)?name:'shop';
    if(ready&&theme==='shop')startScore();
  }
  // 试听会把玩家录的七秒叠在第一个乐句上。店里循环播放只听到乐曲。
  function playIntro(current){
    if(!current.audition||current.el.currentTime>7.2)return;
    const key=current.audition;
    if(key!=='rain'&&key!=='clap')return;
    if(!current.intro){
      const el=new Audio();
      current.intro=channel(el,current.bus);
      el.src=asset('encore-'+key);
    }
    const el=current.intro.el;
    if(!current.intro.bus)el.volume=current.el.volume;
    if(el.paused&&!el.ended)el.play().catch(()=>{});
  }
  function startScore(){
    if(!usableMusic()){pauseScore();return;}
    const track=theme==='shop'?shopTrack:theme;
    // 同名营业曲和某菇的试听共用母带，进出试听时要从头对齐、分别释放录音。
    if(deck?.name!==track||deck.audition!==audition){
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
      if(ctx&&window.WCScore&&window.WC_SCORE?.[track]&&!streamOnly.has(track)){
        const bus=route(musicGain,0);
        deck={bus,trim:1,clock:true,el:WCScore(ctx,bus,track,asset(track))};
      }else{
        const el=new Audio();
        el.loop=track!=='nocturne';
        deck=channel(el,musicGain);
        el.src=asset(track);
      }
      scoreSerial++;
      deck.name=track;
      deck.audition=audition;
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
        if(current.name==='nocturne')alignShow(el);
        playIntro(current);
        if(current.bus){
          const t=ctx.currentTime;
          current.bus.gain.cancelScheduledValues(t);
          current.bus.gain.setTargetAtTime(1,t+(retired?.bus ? .074 : 0),.076);
        }
      };
    }
    // 部分 WebView 不允许自动播放。保留暂停状态，等下一次真实操作再试。
    if(deck.el.paused){
      if(track==='nocturne')alignShow(deck.el);
      deck.el.play().catch(()=>{});
    }
  }
  function focusRecord(ch){
    record=ch;
    if(ch){pauseScore();mix();}
    else startScore();
  }


  // 剧情分支和临时场景会改变下标。只用场景、说话人和未折行的原句找录音。
  const speechKey=(scope,who,text)=>[scope,who,text].join('\n');
  const clips=new Map();
  for(const c of window.WC_VOICES||[])clips.set(speechKey(c.scope,c.who,c.text),c);

  function stopVoice(kind,completed=false){
    const old=voice;
    if(!old||(kind&&kind!==old.kind))return;
    voice=null;
    clearTimeout(old.timeout);
    if(old.node){
      const {node,bus}=old;
      const disconnect=()=>{node.onended=null;node.disconnect();bus.disconnect();};
      if(!completed&&enabled()&&ctx.state==='running'){
        // 点按换句给旧音频 12 ms 淡出，新句在淡出后才起声。
        const t=ctx.currentTime;
        bus.gain.cancelScheduledValues(t);
        bus.gain.setValueAtTime(bus.gain.value,t);
        bus.gain.linearRampToValueAtTime(0,t+.012);
        node.onended=disconnect;
        node.stop(t+.013);
      }else{
        if(!completed)node.stop();
        disconnect();
      }
    }
    if(old.el)dispose(old);
    if(old.url)URL.revokeObjectURL(old.url);
    if(old.utterance)try{speechSynthesis.cancel();}catch(e){}
    if(activePreview==='voice')activePreview='';
    old.finish(completed);
    mix();
  }

  function playVoice(clip,kind,fallbackText=''){
    if(!enabled()||!levels.voice||(kind==='guide'&&!coachOn)||(!clip&&!fallbackText))return null;
    stopVoice();
    wake();
    const item=voice={kind,key:clip?.id||'guide',playing:false};
    if(kind==='preview')activePreview='voice';
    const done=new Promise(resolve=>{item.finish=resolve;});
    const ended=()=>{if(voice===item)stopVoice(kind,true);};
    const failed=()=>{if(voice===item)stopVoice(kind);};
    const started=()=>{
      if(voice!==item)return;
      clearTimeout(item.timeout);
      item.playing=true;
      item.timeout=setTimeout(failed,(clip?.ms||15000)+1800);
      mix();
    };
    // 不让旧 WebView 的解码失败或播放回调丢失卡住自动阅读。
    item.timeout=setTimeout(failed,2500);
    function nativeAudio(blob){
      if(voice!==item)return;
      const el=new Audio();
      // WebView 刚切回前台时音频上下文可能仍在挂起，改用播放器自己的输出。
      Object.assign(item,channel(el,ctx?.state==='running'?voiceGain:null,clip.gain));
      if(!item.bus)el.volume=clamp(item.trim*levels.voice);
      item.url=URL.createObjectURL(blob);
      el.onplaying=started;el.onended=ended;el.onerror=failed;
      el.src=item.url;
      el.play().catch(failed);
    }
    async function load(){
      if(!clip){
        // 引导会根据库存改写硬件型号。没有对应录音时只读屏幕上的实际文案。
        if(!window.speechSynthesis)return failed();
        const u=item.utterance=new SpeechSynthesisUtterance(fallbackText);
        u.lang='zh-CN';u.rate=1.05;u.pitch=1.15;u.volume=levels.voice;
        u.onstart=started;u.onend=ended;u.onerror=failed;
        speechSynthesis.speak(u);
        return;
      }
      const pack=WCAssets.pack?.('assets/voice/'+clip.bank+'.bin');
      if(!pack)return failed();
      const blob=pack.slice(clip.at,clip.at+clip.size,'audio/'+clip.fmt);
      let buffer;
      if(ctx&&voiceGain&&blob.arrayBuffer){
        try{
          const bytes=await blob.arrayBuffer();
          if(voice!==item)return;
          buffer=await ctx.decodeAudioData(bytes);
        }catch(e){/* 独立解码不可用时由系统媒体播放器解码同一条录音。 */}
      }
      if(voice!==item)return;
      if(!buffer||ctx.state!=='running')return nativeAudio(blob);
      const node=ctx.createBufferSource(),bus=route(voiceGain,clip.gain);
      node.buffer=buffer;
      node.connect(bus);
      node.onended=ended;
      item.node=node;item.bus=bus;
      node.start(ctx.currentTime+.014);
      started();
    }
    load().catch(failed);
    return {done,stop:failed,get pending(){return voice===item;},ms:clip?.ms||0};
  }
  function speak(scope,who,text){
    if(!who||who==='旁白')return null;
    const clip=clips.get(speechKey(scope,who==='我'?'旺财':who,text));
    return playVoice(clip,scope.split(':')[0]);
  }
  function say(key,text){
    return !!playVoice(clips.get(speechKey('guide:'+key,'旺财',text)),'guide',text);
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
    const busy=()=>activePreview||(voice?.playing&&!sceneEffects.includes(name))||sounds.size||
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
    if(kind==='voice'){playVoice(window.WC_VOICES?.find(c=>c.id==='tut_buy_mb'),'preview');return;}
    wake();
    if(!ctx)return;
    activePreview=kind;
    if(kind==='music')syncMusic();
    cue(kind==='music'?'preview':'gpu',kind);
  }

  // 在一串对白、微信和选择卡之间保留当前配乐，不短暂切回营业曲。
  function scene(){
    if(byId('rhStage')||byId('rhHome')?.dataset.audition)return 'rhythm';
    const plot=byId('plotEvent');
    if(plot){
      if(plot.dataset.music)return plot.dataset.music;
      const id=plot.dataset.scene;
      if(id==='robberyCase')return 'night';
      if(id==='policeCaseVisit'||plot.dataset.closed==='true')return 'report';
      return 'story';
    }
    if(byId('figureView')?.dataset.stage)return 'nocturne';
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
    const layer=next==='encore'?(byId('plotEvent')?.dataset.listen||''):'';
    if(next===theme&&busy===hold&&audition===layer)return;
    if(next==='nocturne'&&theme!=='nocturne'){
      // 暂存当前播放头。演出结束或被打断后从原来的小节继续。
      pauseScore();
      beforeShow=deck;deck=null;
    }else if(theme==='nocturne'&&next!=='nocturne'){
      dispose(deck);deck=beforeShow;beforeShow=null;
    }
    audition=layer;
    if(next!==theme)sceneEffects.forEach(stopCue);
    theme=next;hold=busy;
    if(hold)stopVoice('guide');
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
    if(!coachOn)stopVoice('guide');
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
  // 与本地视频共用时间轴，音乐、对白、环境声仍走各自的音量和总静音。
  // 只在短片播放期间持有 PCM。暂停或解码停顿时丢弃播放头，恢复时从画面位置重建。
  async function filmMix(){
    wake();
    if(!ctx){
      if(!enabled())return null;
      throw new Error('无法启用短片音频');
    }
    const buses=[musicGain,voiceGain,effectsGain];
    const tracks=await Promise.all(['music','voice','sfx'].map(async key=>{
      const res=await fetch(asset('duet-'+key));
      return ctx.decodeAudioData(await res.arrayBuffer());
    }));
    let nodes=[],origin=0;
    function stop(){
      for(const n of nodes){n.stop();n.disconnect();}
      nodes=[];
    }
    function sync(time){
      const now=ctx.currentTime;
      if(nodes.length&&Math.abs(now-origin-time)<.1)return;
      stop();
      if(!enabled())return;
      origin=now-time;
      tracks.forEach((track,i)=>{
        if(time>=track.duration)return;
        const n=ctx.createBufferSource();
        n.buffer=track;
        n.connect(buses[i]);
        n.start(now,time);
        nodes.push(n);
      });
    }
    return {sync,stop};
  }

  window.WCAudio={
    filmMix,
    tracks:allTracks,
    beatBus(){
      stopVoice();checkScene();wake();
      return ctx&&enabled()?{ctx,music:musicGain,fx:effectsGain}:null;
    },
    // 只在玩家点播「夜曲」时短暂接管音乐。保留原来的曲目、唱片播放意图与音量。
    figureStage(){
      const last=theme;
      checkScene();
      if(ready&&theme===last&&theme==='nocturne')startScore();
    },
    get figureTime(){
      if(deck?.name!=='nocturne'||!enabled()||levels.music<=0||deck.el.error)return null;
      if(deck.el.ended)return 24;
      return !deck.el.paused&&deck.el.readyState>=2&&deck.el.currentTime>0?deck.el.currentTime:null;
    },
    start,checkScene,levels,fx,setVolume,toggleMute,toggleCoach,preview,stopPreview,say,speak,stopVoice,focusRecord,
    recordChannel:el=>channel(el,musicGain),
    setRecordLevel(ch,value){
      ch.trim=value;
      if(ch.bus)gain(ch.bus,value,0);
      else ch.el.volume=clamp(levels.music*duck()*value);
    },
    get muted(){return muted;},
    get coachOn(){return coachOn;},
    get canRecord(){return canRecord();},
    get shopTracks(){return shopTracks;},setShopTrack,
    get shopTrack(){return shopTrack;},
    get status(){
      return {theme,hidden,muted,hold,score:deck&&!deck.el.paused?deck.name:null,record:!!record,
        scoreSerial,clock:!!deck?.clock,position:deck?.el.currentTime||0,
        voice:voice?.playing?voice.key:null,duck:duck(),cues:[...sounds.keys()],bank:!!bank};
    }
  };
})();
