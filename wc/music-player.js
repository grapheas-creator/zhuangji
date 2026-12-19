/* 店内配乐由 WCAudio 循环播放。已购唱片单独读取 APK 音乐包，按文件名恢复播放。
   Android 壳会访问 MusicPlayer.state.ready、state.i 和 play(i)。 */
(function(){
  'use strict';
  const CFG={pack:'music/manifest.js',dir:'music/',saveKey:'wc_music_player',volume:.55,
    allow:[],unlocked:false,...window.MUSIC_PLAYER_OPTIONS};
  if(!CFG.dir.endsWith('/'))CFG.dir+='/';
  const MODES = ['list', 'shuffle', 'one'];
  const MODE_LABEL = { list: '列表循环', shuffle: '随机播放', one: '单曲循环' };

  // 图标用内联 SVG：不依赖 emoji 字体，安卓 WebView / 老系统上也不会变成方块。
  // 每个图形的可视范围都在 4~20 之间、左右留白对称，否则在按钮里看着就是歪的。
  function svg(inner) {
    return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + inner + '</svg>';
  }
  const ICON = {
    prev: svg('<rect x="4" y="5" width="2.6" height="14" rx=".6"/>'
      + '<path d="M20 6.05v11.9a.95.95 0 01-1.48.79L8.1 12.79a.95.95 0 010-1.58l10.42-5.95A.95.95 0 0120 6.05z"/>'),
    next: svg('<rect x="17.4" y="5" width="2.6" height="14" rx=".6"/>'
      + '<path d="M4 6.05v11.9a.95.95 0 001.48.79l10.42-5.95a.95.95 0 000-1.58L5.48 5.26A.95.95 0 004 6.05z"/>'),
    play: svg('<path d="M6.7 5.3v13.4c0 .8.87 1.28 1.55.86l10.1-6.7a1 1 0 000-1.72L8.25 4.44A1 1 0 006.7 5.3z"/>'),
    pause: svg('<rect x="6.4" y="5" width="4" height="14" rx="1.2"/>'
      + '<rect x="13.6" y="5" width="4" height="14" rx="1.2"/>'),
    gramophone: svg('<ellipse cx="6.6" cy="6.4" rx="6.2" ry="2.1" transform="rotate(-44 6.6 6.4)"/>'
      + '<path d="M5 11.8Q10.9 9.6 12.5 4Q13 6.6 16.9 9.3l-3.4 3.9Q9 11 5 11.8ZM4 16h16a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1Zm1 2v2h14v-2Z" fill-rule="evenodd"/>'
      + '<path d="M15.8 11.3Q21 11 19.2 16M6.4 14.6h7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
    repeat: svg('<path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/>'),
    shuffle: svg('<path d="M10.6 9.2L5.4 4 4 5.4l5.2 5.2 1.4-1.4zM14.5 4l2 2L4 18.6 5.4 20 18 7.5l2 2V4h-5.5zm.3 9.4l-1.4 1.4 3.1 3.1-2 2H20v-5.5l-2 2-3.2-3z"/>')
  };
  const MODE_ICON = { list: ICON.repeat, shuffle: ICON.shuffle, one: ICON.repeat };

  // 原音乐包的综合响度（LUFS），顺序 m01…m29。统一到 -19.75 LUFS 再进音乐总线。
  const LUFS=[-6.5,-7.7,-7.2,-6.8,-6.7,-5,-6.6,-8.2,-7.4,-7.9,-8.5,-7,-7.3,-6.6,-9,
    -8.2,-7.5,-6,-6.3,-7.5,-7.4,-9,-8.1,-6.5,-6.6,-6.5,-6.3,-7.9,-7.5];
  const S={pack:null,packOriginal:[],ready:false,playing:false,requested:false,plotHold:false,
    i:-1,mode:'list',volume:CFG.volume,open:false,el:null};
  const audio=window.WCAudio;
  let channel,pending=false,serial=0,lastSave=0,loading=false,startTimer=0;
  const failed=new Set();
  let saved={};
  try{saved=JSON.parse(localStorage.getItem(CFG.saveKey))||{};}catch(e){}
  if(MODES.includes(saved.mode))S.mode=saved.mode;
  if(Number.isFinite(saved.volume))S.volume=Math.min(1,Math.max(0,saved.volume));
  const tracks=()=>S.pack?.tracks||[];
  const current=()=>tracks()[S.i];
  function save(){
    if(!current())return;
    saved={i:S.i,mode:S.mode,volume:S.volume,file:current().f,requested:S.requested,
       time:S.el?.dataset.file===current().f?S.el.currentTime:0};
    try{localStorage.setItem(CFG.saveKey,JSON.stringify(saved));}catch(e){}
  }
  const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  const nrm=i=>(i%tracks().length+tracks().length)%tracks().length;
  function pickNext(){
    const n=tracks().length;
    // 从其余 n-1 首里等概率抽一首，只有一首也能正常切换。
    return nrm(S.i+1+(S.mode==='shuffle'?Math.floor(Math.random()*(n-1)):0));
  }
  function setMode(mode){
    if(!MODES.includes(mode))return;
    S.mode=mode;save();paint();
  }
  function dropFocus(){
    clearTimeout(startTimer);
    ++serial;pending=false;
    if(S.el)S.el.pause();
    S.playing=false;
    audio.focusRecord(null);
  }
  function pause(){
    S.requested=S.plotHold=false;
    dropFocus();save();paint();
  }
  function fail(token,error){
    if(token!==serial||!current())return;
    failed.add(current().f);
    dropFocus();
    if(error?.name!=='NotAllowedError'&&failed.size<3){
      for(let step=1;step<tracks().length;step++){
        if(failed.has(tracks()[nrm(S.i+step)].f))continue;
        showMessage('这首没有读出来，换下一首');
        select(S.i+step,false);
        return;
      }
    }
    pause();
    showMessage(error?.name==='NotAllowedError'?'轻点播放继续听':'唱片暂时无法播放，已恢复店内音乐');
  }
  function getPlayer(){
    if(S.el)return S.el;
    const el=S.el=new Audio();
    el.preload='metadata';
    channel=audio.recordChannel(el);
    el.ontimeupdate=()=>{
      if(S.open)progress();
      if(S.playing&&el.currentTime>1)failed.clear();
      if(S.playing&&Date.now()-lastSave>=5000){lastSave=Date.now();save();}
    };
    el.onloadedmetadata=progress;
    el.onended=()=>{
      if(!S.requested||!el.ended)return;
      select(S.mode==='one'?S.i:pickNext());
    };
    return el;
  }
  function sync(){
    const t=current();
    S.plotHold=S.requested&&!audio.canRecord;
    if(!t||!S.requested||S.plotHold){
      if(S.playing||pending){dropFocus();save();}
      paint();
      return;
    }
    if(pending||(S.playing&&!S.el.paused))return;
    const el=getPlayer();
    const token=++serial;
    pending=true;
    clearTimeout(startTimer);
    startTimer=setTimeout(()=>fail(token),8000);
    const index=Number(t.f.match(/^m(\d+)/)?.[1])-1;
    const trim=10**((-19.75-(LUFS[index]??-6))/20)*S.volume/.55;
    audio.setRecordLevel(channel,trim);
    el.onerror=()=>{if(el.error)fail(token,el.error);};
    if(el.dataset.file!==t.f||el.error){
      el.dataset.file=t.f;
      el.src=CFG.dir+t.f;
      if(saved.file===t.f&&saved.time>0)el.currentTime=saved.time;
    }
    el.muted=true;
    el.play().then(()=>{
      if(serial!==token)return;
      clearTimeout(startTimer);
      pending=false;
      if(!S.requested||!audio.canRecord||el.paused){dropFocus();paint();return;}
      // 只有新音源真正可播才交出配乐。未加载、播放被拒或坏曲都不让店里失声。
      audio.focusRecord(channel);
      el.muted=false;
      S.playing=true;
      save();paint();
    }).catch(error=>fail(token,error));
    paint();
  }
  function select(index,manual=true,restart=false){
    if(!S.ready||!tracks().length)return;
    if(manual)failed.clear();
    const i=nrm(Number.isInteger(index)?index:Math.max(S.i,0));
    if(S.el&&(S.i!==i||S.el.ended||restart)){
      clearTimeout(startTimer);
      ++serial;pending=false;S.playing=false;
      S.el.pause();
      if(S.i===i)S.el.currentTime=0;
    }
    S.i=i;S.requested=true;
    sync();
  }
  function prev(){
    if(S.el?.currentTime>3){S.el.currentTime=0;progress();return;}
    select(S.i-1,true,tracks().length===1);
  }
  function next(){if(tracks().length)select(pickNext(),true,tracks().length===1);}
  function toggle(){
    if(!S.ready){init();return;}
    if(S.requested)pause();
    else{
      if(audio.muted||!audio.levels.music){showMessage('请先在设置里打开音乐');return;}
      select(S.i);
    }
  }


  const nav=document.getElementById('mNav');
  const fab=document.createElement('button');
  fab.id='wcMpFab';
  fab.type='button';
  fab.title='留声机';
  fab.setAttribute('aria-controls','wcMp');
  fab.setAttribute('aria-expanded','false');
  fab.innerHTML=ICON.gramophone+'<span>留声机</span>';
  nav.appendChild(fab);
  const box=document.createElement('div');
  box.id='wcMp';
  box.setAttribute('role','dialog');
  box.setAttribute('aria-label','留声机');
  box.hidden=true;
  box.innerHTML=`<div class="mp-card">
    <div class="mp-head">
      <div class="mp-cover"><i></i><img alt="" src="${WCAssets.url('assets/gramo.webp')}"></div>
      <div class="mp-info"><div id="wcMpIdx"></div><strong id="wcMpTtl"></strong></div>
      <button id="wcMpClose" aria-label="收起留声机">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.2" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>
      </button>
    </div>
    <div class="mp-tabs">
      <button id="wcMpShop" aria-controls="wcMpSongs">店内配乐</button>
      <button id="wcMpDisc" aria-controls="wcMpRecords">我的唱片</button>
    </div>
    <div id="wcMpSongs">
      <div id="wcMpChoices"></div>
      <p>营业时循环播放，进入剧情会自动换曲。</p>
    </div>
    <div id="wcMpRecords" hidden>
    <div id="wcMpShelf"></div>
    <div id="wcMpPlayer">
    <input type="range" id="wcMpSeek" min="0" max="1000" value="0" aria-label="播放进度">
    <div class="mp-time"><span id="wcMpCur">0:00</span><span id="wcMpDur">0:00</span></div>
    <div class="mp-controls">
      <button id="wcMpPrev" aria-label="上一曲">${ICON.prev}</button>
      <button id="wcMpPlay" aria-label="播放"></button>
      <button id="wcMpNext" aria-label="下一曲">${ICON.next}</button>
    </div>
    <div class="mp-bottom">
      <button id="wcMpModeBtn" aria-label="切换播放模式"></button>
      <button id="wcMpListBtn" aria-controls="wcMpList" aria-expanded="false">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2" aria-hidden="true"><path d="M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11"/></svg>选曲
      </button>
    </div>
    <div id="wcMpList" hidden></div>
    </div>
    </div>
    <div id="wcMpToast" role="status" aria-live="polite"></div>
  </div>`;
  document.body.appendChild(box);
  const ui=S.ui={fab,box};
  for(const id of ['Idx','Ttl','Close','Prev','Play','Next','ModeBtn','Seek','Cur','Dur','ListBtn','List','Toast',
                    'Shop','Disc','Songs','Records','Shelf','Player','Choices']){
    ui[id.charAt(0).toLowerCase()+id.slice(1)]=document.getElementById('wcMp'+id);
  }
  // 曲目跟着当前存档走，只有曲库变化时才重建按钮。
  let shownTracks=null;
  function syncChoices(){
    if(shownTracks===audio.shopTracks)return;
    shownTracks=audio.shopTracks;
    ui.choices.textContent='';
    for(const [key,name] of Object.entries(audio.shopTracks)){
      const b=document.createElement('button');
      b.dataset.track=key;
      b.textContent=name;
      b.onclick=()=>{
        window.__GRAMO.chooseMusic(key);
        if(S.requested)pause();
        else paint();
        if(audio.muted||!audio.levels.music)showMessage('配乐已选好，打开音乐就能听到');
      };
      ui.choices.appendChild(b);
    }
  }
  function showRecords(on){
    ui.shop.setAttribute('aria-pressed',String(!on));
    ui.disc.setAttribute('aria-pressed',String(on));
    ui.songs.hidden=on;
    ui.records.hidden=!on;
    if(!on)toggleList(false);
    ui.shelf.textContent='';
    ui.player.hidden=!CFG.allow.length;
    if(on&&!CFG.allow.length)window.__GRAMO.addShelf(ui.shelf);
    ui.toast.textContent='';
    paint();
  }
  ui.shop.onclick=()=>showRecords(false);
  ui.disc.onclick=()=>showRecords(true);

  let timer=0;
  function showMessage(msg){
    clearTimeout(timer);
    ui.toast.textContent=msg;
    timer=setTimeout(()=>ui.toast.textContent='',3400);
  }
  function progress(){
    const d=S.el?.duration,c=S.el?.currentTime||0;
    const valid=Number.isFinite(d)&&d>0&&S.el.dataset.file===current()?.f;
    ui.seek.disabled=!valid;
    ui.seek.value=valid?c/d*1000:0;
    ui.seek.style.setProperty('--progress',ui.seek.value/10+'%');
    ui.cur.textContent=fmt(valid?c:0);
    ui.dur.textContent=fmt(valid?d:0);
    ui.seek.setAttribute('aria-valuetext',ui.cur.textContent+' / '+ui.dur.textContent);
  }
  function paint(){
    const t=current();
    const discs=!ui.records.hidden;
    const recordName=t?.t||(!CFG.allow.length?'还没有唱片':loading?'读取唱片中…':'轻点播放重新读取');
    ui.ttl.textContent=discs?recordName:audio.shopTracks[audio.shopTrack];
    ui.idx.textContent=discs&&t?'我的唱片　'+(S.i+1)+' / '+tracks().length:
      !discs&&S.requested?'暂停唱片后播放':'留声机';
    for(const b of ui.choices.children)b.setAttribute('aria-pressed',String(b.dataset.track===audio.shopTrack));
    ui.play.innerHTML=S.requested?ICON.pause:ICON.play;
    ui.play.title=S.requested?'暂停':'播放';
    ui.play.setAttribute('aria-label',ui.play.title);
    ui.modeBtn.innerHTML=MODE_ICON[S.mode]+'<span>'+MODE_LABEL[S.mode]+'</span>';
    fab.classList.toggle('playing',S.playing);
    box.classList.toggle('playing',S.playing);
    ui.listBtn.disabled=!t;
    ui.prev.disabled=ui.next.disabled=!t;
    for(const b of ui.list.children)b.setAttribute('aria-current',String(Number(b.dataset.index)===S.i));
    progress();
  }
  function toggleOpen(force){
    S.open=(force??!S.open)&&nav.classList.contains('has-record');
    box.hidden=!S.open;
    fab.setAttribute('aria-expanded',String(S.open));
    if(S.open)showRecords(S.requested);
    else toggleList(false);
  }
  function toggleList(open){
    ui.list.hidden=!open;
    ui.listBtn.setAttribute('aria-expanded',String(open));
    if(open)ui.list.children[S.i]?.scrollIntoView({block:'nearest'});
  }
  function updateList(){
    ui.list.textContent='';
    tracks().forEach((t,i)=>{
      const b=document.createElement('button');
      b.dataset.index=String(i);
      const num=document.createElement('span');
      num.textContent=String(i+1).padStart(2,'0');
      b.append(num,t.t);
      b.onclick=()=>{select(i);toggleList(false);};
      ui.list.appendChild(b);
    });
  }
  fab.onclick=e=>{e.stopPropagation();toggleOpen();};
  ui.close.onclick=()=>toggleOpen(false);
  ui.play.onclick=toggle;ui.prev.onclick=prev;ui.next.onclick=next;
  ui.listBtn.onclick=()=>toggleList(ui.list.hidden);
  ui.modeBtn.onclick=()=>setMode(MODES[(MODES.indexOf(S.mode)+1)%MODES.length]);
  ui.seek.oninput=()=>{
    if(Number.isFinite(S.el?.duration)){
      S.el.currentTime=Number(ui.seek.value)*S.el.duration/1000;
      progress();
    }
  };
  ui.seek.onchange=save;
  box.onclick=e=>{if(e.target===box)toggleOpen(false);};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.open)toggleOpen(false);});
  window.addEventListener('pagehide',save);


  function applyAllow(list,unlocked=!!list?.length){
    CFG.allow=Array.isArray(list)?list:[];
    CFG.unlocked=unlocked;
    syncChoices();
    const keep=S.packOriginal.filter(t=>CFG.allow.includes(t.f));
    nav.classList.toggle('has-record',unlocked);
    if(!unlocked)toggleOpen(false);
    if(!S.ready)return;
    const changed=keep.length!==tracks().length||keep.some((t,i)=>t!==tracks()[i]);
    const before=current()?.f;
    const have=before&&keep.some(t=>t.f===before);
    if(before&&!have){
      pause();
      if(S.el){
        S.el.onerror=null;
        S.el.removeAttribute('src');delete S.el.dataset.file;
        S.el.load();
      }
    }
    S.pack.tracks=keep;
    const index=keep.findIndex(t=>t.f===(before||saved.file));
    const legacyIndex=!saved.file&&Number.isInteger(saved.i)&&keep[saved.i]?saved.i:0;
    S.i=!keep.length?-1:index<0?legacyIndex:index;
    if(!before)S.requested=index>=0&&saved.requested===true;
    if(changed)updateList();
    if(S.open&&!ui.records.hidden)showRecords(true);
    sync();paint();
  }
  async function loadPack(){
    if(window.__MUSIC_PACK?.tracks)return window.__MUSIC_PACK;
    try{
      await new Promise((resolve,reject)=>{
        const s=document.createElement('script');
        s.src=CFG.pack;
        s.onload=resolve;s.onerror=reject;
        document.head.appendChild(s);
      });
      if(window.__MUSIC_PACK?.tracks)return window.__MUSIC_PACK;
    }catch(e){}
    const res=await fetch(CFG.pack.replace(/\.js$/,'.json'));
    if(!res.ok)throw new Error('未找到音乐包');
    return res.json();
  }
  async function init(){
    if(loading||S.ready)return;
    loading=true;
    applyAllow(CFG.allow,CFG.unlocked);paint();
    try{
      const pack=await loadPack();
      if(!Array.isArray(pack?.tracks)||!pack.tracks.length)throw new Error('空唱片');
      S.packOriginal=pack.tracks.slice();
      S.pack={...pack,tracks:[]};S.ready=true;
      applyAllow(CFG.allow,CFG.unlocked);
    }catch(e){
      if(S.open&&!ui.records.hidden&&CFG.allow.length)showMessage('唱片暂时无法读取，仍可选择店内配乐');
    }finally{loading=false;paint();}
  }
  window.MusicPlayer={
    setAllow:applyAllow,
    // 壳会在进入标题时主动调用 play。玩家手动暂停过的唱片不因此重新开播。
    play:i=>{if(window.__inGame)select(i);},
    pause,next,prev,mode:setMode,sync,
    open:()=>toggleOpen(true),close:()=>toggleOpen(false),
    get state(){return S;}
  };
  window.__GRAMO.sync();
  init();
})();
