/* 节奏物语与经营模式分别存档。只有故事、手办、照片和留声机使用共用的演出代码。 */
window.WCRhythm=(()=>{
  'use strict';
  const style=document.createElement('link');
  style.rel='stylesheet';style.href=WCAssets.url('assets/rhythm.css');
  document.head.appendChild(style);
  const KEY='pcbs2_rhythm_v1', book=WCRhythmBook, ui=WCRhythmUI;
  let root,previous,jobs,r,stage,tab,extra,artFrame,choiceHandler,screen;
  // 设置和返场只保留当前会话的来源页，返回后回到原来的歌或手记。
  let fromSettings,fromList,showShorts;
  let rank='全部',audition=null,lastPick='';
  const shuffled=new Map();
  const current=()=>jobs[r.cursor];
  function store(){
    if(!root)return;
    try{localStorage.setItem(KEY,JSON.stringify({v:1,state,r}));}
    catch(e){toast('节奏进度暂时无法保存，请检查设备空间。');}
  }
  // 选择前不碰任何进度。软核模式从这里直接进入独立的故事和谱面。
  const shortcut=document.getElementById('tRhythm');
  function saved(){
    try{return !!localStorage.getItem(KEY);}catch{return false;}
  }
  function updateTitle(){
    if(shortcut)shortcut.hidden=!saved();
  }
  function closePicker(){
    const dialog=document.getElementById('modePicker');
    if(!dialog)return false;
    if(dialog.open)dialog.close();
    dialog.remove();
    return true;
  }
  function chooseMode(business){
    if(root||document.getElementById('modePicker'))return;
    const panel=document.createElement('dialog');
    panel.id='modePicker';
    panel.setAttribute('aria-labelledby','modeHeading');
    const art=id=>'style="--mode-art:url(\''+WCRhythmArt.path(id)+'\')"';
    const card=(id,key,img,name,desc)=>`<button id="${id}" data-mode="${key}" ${art(img)}>
      <span><b>${name}</b><small>${desc}</small></span>${ui.icon('next')}</button>`;
    function draw(resume=false){
      panel.innerHTML=`<h2 id="modeHeading">${resume?'软核模式':'选择玩法'}</h2>
        <button id="modeBack" aria-label="返回">${ui.icon('back')}</button>
        ${resume?
          card('modeResume','resume','tractor','继续上次的故事','保留演奏记录和收藏')+
          card('modeReset','reset','office','从第一话重新开始','会覆盖现有软核存档'):
          card('modeRhythm','rhythm','tractor','软核模式','音游 · 剧情 · 生活收藏')+
          card('modeBusiness','business','office','经营模式','装机 · 维修 · 小店经营')}
        <p>${resume?'经营进度保持不变':'两种玩法分别存档，随时可以换。'}</p>`;
      panel.dataset.page=resume?'resume':'pick';
    }
    draw();
    panel.addEventListener('cancel',e=>{e.preventDefault();closePicker();});
    panel.onclick=e=>{
      const b=e.target.closest('button');
      if(!b){
        if(e.target===panel){
          const r=panel.getBoundingClientRect();
          if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePicker();
        }
        return;
      }
      if(b.id==='modeBack'){
        if(panel.dataset.page==='resume')draw();
        else closePicker();
        return;
      }
      const mode=b.dataset.mode;
      if(mode==='rhythm'&&saved()){draw(true);return;}
      if(mode==='reset'){
        if(!b.dataset.confirm){
          b.dataset.confirm='yes';
          b.querySelector('b').textContent='确认重新开始';
          b.querySelector('small').textContent='再点一次，清空软核进度';
          return;
        }
        try{
          const old=localStorage.getItem(KEY);
          if(old)localStorage.setItem(KEY+'.previous',old);
        }catch{panel.querySelector('p').textContent='无法备份旧存档，请检查设备空间。';return;}
      }
      closePicker();
      if(mode==='business')business();
      else start(mode==='reset');
    };
    document.body.appendChild(panel);
    panel.showModal();
    panel.querySelector('#modeRhythm').focus({preventScroll:true});
  }
  // 旧版中途保存的三话先把当时的故事讲完，关卡、奖励和存档位置均不变。
  // 通关后原文进番外，新戏从手记里补看。新存档直接按新版顺序演出。
  function restoreChapters(legacy){
    if(!r.story70){
      r.story70=true;
      if(legacy){
        const key=current()?.key;
        for(const {key:k} of jobs.slice(0,r.cursor)){
          if(WCRhythmArchive[k])(r.read||={})['short_from_'+k]=1;
        }
        if(WCRhythmArchive[key]&&(r.pending||r.heard[key]||r.reading?.key===key))r.cameo=key;
        const bookmark=r.serial?.key?.split('/')[0];
        if(WCRhythmArchive[bookmark]&&['before','after'].includes(r.serial.key.split('/')[1])){
          r.serial={key:bookmark+'/before',line:0};
        }
        if(r.seen&&book.unread(jobs,r).length)r.seen.book=0;
      }
    }
    const s=WCRhythmArchive[r.cameo];
    if(s&&r.cameo===current()?.key)jobs[r.cursor]={...current(),title:s.title,who:s.who,main:s};
  }
  function start(reset=false){
    if(root||document.getElementById('titleScr')?.classList.contains('hide'))return;
    jobs=book.jobs();
    let data;
    try{
      const raw=reset?null:localStorage.getItem(KEY);
      if(raw){
        data=JSON.parse(raw);
        const st=data?.state,p=data?.r;
        if(data.v!==1||!st?.journal?.completed||!st?.story?.flags||!Number.isFinite(st.cash)||
          !Number.isInteger(p?.cursor)||p.cursor<0||p.cursor>jobs.length||
          !Number.isInteger(p.level)||!WCBeat.levels[p.level]||!p.best||!p.choices||!p.heard||
          (p.pending&&(!jobs[p.cursor]||p.pending.key!==jobs[p.cursor].key||
            !Number.isInteger(p.pending.level)||!WCBeat.levels[p.pending.level]))||
          Object.values(p.choices).some(x=>x!==0&&x!==1))throw new Error('节奏进度格式不符');
        if(![.8,1,1.2,1.4].includes(p.speed))p.speed=1;
        if(!Number.isFinite(p.offset)||Math.abs(p.offset)>300)p.offset=0;
        // 01460 及以前的第一晚只有锁门和三页监控。给新段落换名，三个书签各迁移一次。
        for(const mark of [p.reading,p.catchup,p.serial]){
          if(mark?.part!=='robbery')continue;
          mark.part='firstNight';
          mark.line=[0,7,8,9][mark.line]??0;
        }
      }
    }catch{
      toast('暂时无法读取节奏存档，已保留原文件。');return;
    }
    showShorts=false;
    previous={state,build,curCat};
    state=data?.state||{
      date:'2027-01-04',day:1,cash:0,diff:'wangcai',jobs:[],done:[],inv:[],customers:{},
      activeId:null,dayTotal:0,todayIn:0,todayOut:0,life:{},rep:0,benches:{},diag:{},
      story:{flags:{gpuWon:true,reopenDay:1},seen:{},done:{}},tut:{done:{},guideOff:true,hidden:true}
    };
    state.life=state.life||{};
    WCRhythmLife.reset(state);
    build=newBuild();
    r=data?.r||{cursor:0,level:0,plays:0,speed:1,offset:0,heard:{},choices:{},best:{}};
    restoreChapters(!!data);
    WCJournal.restore(state);
    extra=null;stage=null;choiceHandler=null;fromList=fromSettings=null;
    rank='全部';lastPick='';shuffled.clear();
    root=document.createElement('div');root.id='rhHome';
    root.setAttribute('aria-label','节奏物语');
    const wings=document.createElement('div');
    wings.id='rhWings';wings.setAttribute('aria-hidden','true');
    document.body.append(wings,root);
    document.body.classList.add('rhythm-mode');
    hideTitle();coachHide();
    window.MusicPlayer?.pause();
    __GRAMO.sync();WCAudio.checkScene();
    root.addEventListener('click',click);
    root.addEventListener('input',e=>{
      if(e.target.dataset.volume)WCAudio.setVolume(e.target.dataset.volume,e.target.value/100);
    });
    tab='orders';
    store();
    if(r.pending&&r.reading?.key===r.pending.key)handOver();
    else home();
  }
  function leave(){
    stopListen();
    store();cancelAnimationFrame(artFrame);
    window.MusicPlayer?.pause();window.MusicPlayer?.close();
    root.remove();root=null;document.getElementById('rhWings')?.remove();
    state=previous.state;build=previous.build;curCat=previous.curCat;
    previous=null;r=null;extra=null;choiceHandler=null;fromList=fromSettings=null;window.__inGame=false;
    document.body.classList.remove('rhythm-mode');
    __GRAMO.sync();showTitle();WCAudio.checkScene();
  }
  function view(which,html,pic){
    stopListen();
    cancelAnimationFrame(artFrame);
    screen=which;
    root.dataset.screen=which;
    root.dataset.tab=tab;
    root.innerHTML=html;
    // 旧 WebView 可能在点到长列表的按钮时把整张舞台跟着滚走。
    root.scrollLeft=root.scrollTop=0;
    if(pic){
      const art=WCRhythmArt.scene(root.querySelector('.rh-pic'),pic,reducedMotion());
      const frame=()=>{
        if(!root||stage)return;
        if(!document.hidden&&!Scene.busy()&&!document.getElementById('figureView'))art.draw();
        artFrame=requestAnimationFrame(frame);
      };
      frame();
    }
    const bg=root.querySelector('.rh-bg');
    if(!pic)WCRhythmArt.cover('light');
    if(bg)bg.style.backgroundImage='url("'+WCRhythmArt.path(pic||'light')+'")';
    WCAudio.checkScene();
  }
  function home(which='orders',preserve=false){
    const scroll=preserve?root.querySelector('.rh-scroll')?.scrollTop||0:0;
    tab=which;choiceHandler=null;
    if(which!=='orders')extra=null;
    if(which==='book'||which==='shelf'){
      if(!r.seen)r.seen={};
      r.seen[which]=r.cursor;
      if(which==='shelf')delete r.freshShelf;
      store();
    }
    const done=r.cursor===jobs.length;
    if(which==='orders'&&done&&!extra)extra={...jobs.at(-1),extra:true};
    const job=extra||current();
    // 新章只挂载剧情。连旧档中未读过开场的委托也要先走这里，已结算的直接续后日谈。
    if(which==='orders'&&!job.extra&&!r.pending&&!r.heard[job.key])return preview(job);
    const shot=which!=='orders'?null:job.extra?ui.rowArt[job.song]:
      state.life.car==='tractor'?'tractor':['screw','wire','office','light'][r.cursor%4];
    let body;
    if(which==='orders'){
      body=ui.details(job,r,done);
      if(done)body=`<div class="rh-final">故事已读完 · 去回忆重温吧</div>`+body;
    }else body=ui[which](r,jobs,which==='tunes'?rank:showShorts);
    const origin=which==='settings'?fromSettings:fromList;
    view('menu',ui.shell(which,body,r,origin?.tab),shot);
    if(which==='orders')WCFigure.decorate(root,state);
    const sc=root.querySelector('.rh-scroll');if(sc)sc.scrollTop=scroll;
  }
  function refresh(){
    if(screen==='menu'&&root&&!stage&&!Scene.busy())home(tab,true);
  }
  function back(){
    if(screen==='reading'||screen==='catchup'||screen==='serial'){
      const art=document.querySelector('#plotEvent.view-art');
      if(art)art.classList.remove('view-art');
      else document.querySelector('[data-story-back]')?.click();
      return;
    }
    if(document.getElementById('plotEvent')||document.getElementById('chatPop'))return;
    if(stage){stage.back();return;}
    if(screen==='choice'){home(r.pending?'orders':'book');return;}
    if(screen==='result'){
      if(r.pending&&!extra)home();else goBack();
      return;
    }
    if(tab==='life'&&WCRhythmLife.cancel()){home(tab,true);return;}
    if(tab!=='orders'||fromList){goBack();return;}
    leave();
  }
  function locationInMenu(){
    return {tab,extra,scroll:root.querySelector('.rh-scroll')?.scrollTop||0};
  }
  function goBack(){
    const settings=tab==='settings';
    const dest=settings?fromSettings:fromList;
    if(settings)fromSettings=null;
    else fromList=null;
    extra=dest?.extra||null;
    home(dest?.tab);
    const list=root.querySelector('.rh-scroll');
    if(list&&dest)list.scrollTop=dest.scroll;
  }
  function select(ep,next){
    if((ep?.routes||ep?.choices)&&r.choices[ep.key]==null){
      StoryReader.stop();
      choiceHandler=i=>{
        r.choices[ep.key]=i;store();
        choiceHandler=null;next(i);
      };
      view('choice',ui.choose(ep),ui.rowArt[ep.music]||'screw');
      return;
    }
    next(ep?r.choices[ep.key]??(ep.person?WCPeople.route(state.journal,ep):0):0);
  }
  // 只记录当前主线的页码。回忆、自由演奏和展柜里的故事不会覆盖它。
  function reading(job,phase){
    view('reading','');
    if(r.reading?.key!==job.key||r.reading.phase!==phase){
      r.reading={key:job.key,phase,line:0};
      store();
    }
  }
  function bookmark(){
    if(!root)return null;
    const slot=['reading','catchup','serial'].includes(screen)?screen:null;
    const mark=slot&&r[slot];
    if(!mark)return null;
    return {
      line:mark.line,part:mark.part,
      bind(overlay,close){
        const chat=overlay.querySelector('.wxBack');
        const btn=chat||document.createElement('button');
        btn.dataset.storyBack='';
        btn.title=slot==='reading'?'保存进度并返回标题':'返回手记';
        btn.setAttribute('aria-label',btn.title);
        if(chat){
          btn.removeAttribute('aria-hidden');
          btn.setAttribute('role','button');btn.tabIndex=0;
          btn.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();btn.click();}};
        }else{
          btn.type='button';
          btn.innerHTML=ui.icon('back');
          overlay.appendChild(btn);
        }
        btn.onclick=e=>{
          e.stopPropagation();
          if(!btn.isConnected||document.querySelector('#mask.on,#wxWake')||overlay.classList.contains('in-film'))return;
          StoryReader.stop();
          const exit=()=>close(()=>{
            Scene.end();
            if(slot==='reading')leave();else home('book',true);
          });
          if(slot!=='reading'){exit();return;}
          modal('先读到这里？','已记下这一页。下次点「继续物语」就能接着看。',exit);
          document.getElementById('mYes').textContent='返回标题';
          document.getElementById('mNo').textContent='接着看';
        };
      },
      section(part){
        if(mark===r?.[slot]&&mark.part!==part){mark.part=part;mark.line=0;store();}
      },
      at(line){
        if(mark===r?.[slot]&&mark.line!==line){mark.line=line;store();}
      }
    };
  }
  function prerequisite(id){
    const order=WCCourtyard.order,n=order.indexOf(id);
    return n>0&&order.slice(0,n).find(k=>!r.read?.[k])||id;
  }
  function interludes(job,phase,done){
    // 旧版刚通过第 1 话，可能直接从退款开始。只接回缺失的前情，不抢已经在读的第 2 话。
    const lead=job.index===1&&phase==='before'&&!r.heard[job.key]&&!r.read?.reopen&&
      !r.catchup&&(!r.reading||r.reading.phase?.startsWith('lead:'));
    const currentSide=lead?book.unread(jobs,r)[0]:book.extras.find(([key,id,,when='after'])=>
      job.key===key&&when===phase&&!r.read?.[id]);
    if(!currentSide){done();return;}
    // 老存档可能正好落在两幕茶院戏之间。
    const id=prerequisite(currentSide[1]);
    reading(job,(lead?'lead:':'side:')+id);
    book.side(id,()=>{
      markRead(id);
      store();interludes(job,phase,done);
    });
  }
  function markRead(id){
    if(WCCourtyard.cards[id]&&!r.read?.[id])r.freshShelf=true;
    (r.read||={})[id]=1;
    if(r.catchup?.key===id)delete r.catchup;
  }
  // 补看按钮连播漏掉的手记。单独点选某篇仍只看这一篇。
  function catchup(requested,chain=false){
    const id=prerequisite(requested);
    const row=book.extras.find(([key,k])=>k===id&&jobs.slice(0,r.cursor).some(j=>j.key===key));
    if(!row&&!(id==='opening'&&r.cursor===0))return;
    if(r.catchup?.key!==id)r.catchup={key:id,line:0};
    r.catchup.chain=chain;store();
    screen='catchup';root.dataset.screen=screen;
    Scene.begin();
    book.side(id,()=>{
      markRead(id);store();
      if(requested!==id)return catchup(requested,chain);
      const next=chain&&book.unread(jobs,r)[0];
      if(next)catchup(next[1],true);
      else{Scene.end();home('book',true);}
    });
  }
  // 连读不经过打歌、交单、发奖或选项逻辑。书签和正常游玩的进度分开。
  function serial(){
    const list=book.sequence(jobs,r,state.journal.completed);
    if(!list.length)return;
    let i=Math.max(0,list.findIndex(step=>step.key===r.serial?.key));
    screen='serial';root.dataset.screen=screen;Scene.begin();
    function advance(){
      const step=list[i++];
      if(!step){
        delete r.serial;store();Scene.end();home('book',true);
        return;
      }
      if(r.serial?.key!==step.key)r.serial={key:step.key,line:0};
      store();
      step.play(()=>{
        if(step.mark)markRead(step.mark);
        advance();
      });
    }
    advance();
  }
  function preview(job){
    if(!job||job.extra||r.pending)return;
    const play=choice=>{
      Scene.begin();
      const before=()=>{
        reading(job,'before');
        book.script(job,'before',choice,()=>{
          r.heard[job.key]=true;
          delete r.reading;
          if(job.index===0)r.read={...r.read,opening:1,chat_chenmo_d1:1};
          store();Scene.end();home();
          if(r.notice){const notice=r.notice;delete r.notice;store();toast(notice);}
        });
      };
      if(r.heard[job.key]&&!job.index&&r.reading?.phase!=='before'){
        reading(job,'opening');
        book.side('opening',before);
      }else interludes(job,'before',before);
    };
    if(job.ep?.routes)select(job.ep,play);else play(job.ep?.person?WCPeople.route(state.journal,job.ep):0);
  }
  function perform(job){
    if(stage||!job||!job.extra&&r.pending)return;
    if(!job.extra&&!r.heard[job.key])return preview(job);
    if(job.ep?.routes&&r.choices[job.key]==null){select(job.ep,()=>perform(job));return;}
    const page=WCBeat.sheet(job.song,r.level,job.from,job.bars);
    cancelAnimationFrame(artFrame);
    screen='play';root.dataset.screen=screen;
    StoryReader.stop();
    const leave=()=>{stage=null;home();};
    const restart=()=>{stage=null;perform(job);};
    stage=WCBeatStage.start(root,job,page,r,{leave,restart,complete:result=>{
      if(!stage)return;
      stage=null;
      const k=ui.storageKey(job,r.level);
      const best=result.pass&&(!r.best[k]||r.best[k].score<result.score);
      if(result.pass){
        WCEconomy.post(state,result.pay);
        r.plays++;
        if(best)r.best[k]={score:result.score,grade:result.grade,combo:result.best};
        // 结算与「待读后续」记在同一个自动档。关闭应用、重看对白均不会重复领钱。
        if(!job.extra)r.pending={key:job.key,level:page.level};
        store();
      }
      view('result',ui.result(job,r,result,best,job.extra),result.pass?WCRhythmArt.sequence(job.song,state.life.car).at(-1):'screw');
    }});
  }
  function remember(key,choice){
    const b=state.journal;
    b.completed[key]={id:key,choice,day:state.day,date:state.date};
  }
  function handOver(){
    const job=current();
    if(!job||r.pending?.key!==job.key)return;
    const finish=()=>{
      const added=job.key==='g5'?'某菇留了号码，可以在「收藏」里买唱片和手办了':WCFigure.releaseNote(state,job.letter||job.key);
      const photos=[job.ep,WCPeople.find(job.letter)].filter(Boolean).flatMap(WCPeople.photoKeys);
      if(photos.length||added||['c1d1','g5'].includes(job.key))r.freshShelf=true;
      if(r.cameo===job.key){
        markRead('short_from_'+job.key);
        jobs[r.cursor]=book.jobs()[r.cursor];delete r.cameo;
      }
      r.cursor++;delete r.pending;delete r.reading;
      state.day=Math.max(state.day+1,current()?.ep?.day||1);
      state.date=new Date(Date.UTC(2027,0,3+state.day)).toISOString().slice(0,10);
      if(!job.index){state.story.flags.reopen=1;__GRAMO.receiveGift();}
      if(job.key==='c1d3')__GRAMO.G().day3=1;
      if(added)r.notice=added.replace('「生活」里','「收藏」里');
      else if(job.letter)r.notice='「回忆」已收录来信《'+WCPeople.find(job.letter).title+'》';
      else if(r.cursor===1)r.notice='已解锁整曲与开店手记';
      else if(WCRhythmShorts.unlocked(r,jobs,state).some(s=>s.after===job.key))r.notice='「回忆」里有新的街坊番外';
      __GRAMO.sync();store();Scene.end();home();
      if(r.cursor===jobs.length&&r.notice){toast(r.notice);delete r.notice;store();}
    };
    const outro=()=>interludes(job,'after',finish);
    const letter=()=>{
      if(!job.letter||state.journal.completed[job.letter]){outro();return;}
      const ep=WCPeople.find(job.letter),choice=WCPeople.route(state.journal,ep);
      reading(job,'letter');
      book.part(ep,'after',choice,()=>{remember(ep.key,choice);store();outro();});
    };
    // 旧更新版用 pending.letter 表示正要看附信。恢复时不要重算一次完成数。
    if(r.pending.letter||r.pending.after){Scene.begin();letter();return;}
    const after=choice=>{
      Scene.begin();
      reading(job,'after');
      book.script(job,'after',choice,()=>{
        if(job.ep)remember(job.key,choice);
        if(job.main)state.story.done[job.key]=1;
        if(job.main?.scope)markRead(job.main.scope);
        state.journal.total++;
        r.pending.after=true;
        store();
        letter();
      });
    };
    select(job.ep,after);
  }
  function letter(key,film=false){
    const ep=key==='mini'?WCPeople.figureIntro:WCPeople.find(key),entry=state.journal.completed[key];
    if(ep&&entry)book.part(ep,'after',entry.choice||0,()=>{},film);
  }
  function figure(){
    if(!state.story.done.g5)return;
    const ep=WCPeople.figureIntro;
    if(state.journal.completed[ep.key])return WCFigure.open(state);
    book.part(ep,'after',0,()=>{
      remember(ep.key,0);store();home('shelf');WCFigure.open(state);
    });
  }
  // 试听也走演奏的音频总线。切歌时旧片段即使稍后解码完也不能出声。
  function stopListen(){
    if(!audition)return;
    const {button,sources,gain}=audition;
    audition=null;
    document.removeEventListener('visibilitychange',stopListen);
    for(const node of sources){
      node.onended=null;
      node.stop();
      node.disconnect();
    }
    gain?.disconnect();
    button.setAttribute('aria-pressed','false');
    delete root.dataset.audition;
    WCAudio.checkScene();
  }
  async function listen(button){
    const song=button.dataset.listen;
    if(!jobs.slice(0,r.cursor).some(x=>x.song===song))return;
    const same=audition?.button===button;
    stopListen();
    if(same)return;
    if(WCAudio.muted||!WCAudio.levels.music){toast('请先在设置里开启音乐');return;}
    const entry=audition={button,sources:[]};
    const alive=()=>entry===audition;
    root.dataset.audition=song;
    document.addEventListener('visibilitychange',stopListen);
    button.setAttribute('aria-pressed','true');
    try{
      const {ctx,music}=WCAudio.beatBus();
      const track=WCBeat.songs[song],{bar}=WCBeat.timing(song);
      const at=track.hook??Math.floor(track.bars/8)*4;
      const duration=bar*Math.min(Math.round(10/bar),track.bars-at);
      const clips=await WCScore.excerpt(ctx,song,at*bar,duration,alive);
      if(!alive())return;
      const start=ctx.currentTime+.035, gain=entry.gain=ctx.createGain();
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(1,start+.065);
      gain.gain.setValueAtTime(1,start+duration-.48);
      gain.gain.linearRampToValueAtTime(0,start+duration);
      gain.connect(music);
      for(const c of clips){
        const node=ctx.createBufferSource();
        node.buffer=c.buffer;
        node.connect(gain);
        node.start(start+c.at,c.offset,c.length);
        entry.sources.push(node);
      }
      entry.sources.at(-1).onended=()=>{if(alive())stopListen();};
    }catch{
      if(alive()){stopListen();toast('试听没有加载成功，请再试一次');}
    }
  }
  function selectSong(song){
    if(!jobs.slice(0,r.cursor).some(x=>x.song===song))return;
    lastPick=song;
    fromList=locationInMenu();
    extra={extra:true,key:'song_'+song,song,from:0,bars:WCBeat.songs[song].bars,who:'街坊'};
    home();
  }
  // 每个筛选条件各走一轮。换档或切回列表不清空，刚解锁的曲子可直接加入。
  function shuffleSong(){
    const songs=[...root.querySelectorAll('[data-song]')].map(el=>el.dataset.song);
    if(!songs.length)return;
    const used=shuffled.get(rank)||new Set();
    let pool=songs.filter(k=>!used.has(k));
    if(!pool.length){
      used.clear();
      pool=songs;
    }
    // 先避开正在试听和上一首，最后只剩一首时优先完成本轮。
    for(const skip of [audition?.button.dataset.listen,lastPick]){
      if(skip&&pool.length>1)pool=pool.filter(k=>k!==skip);
    }
    const next=pool[Math.floor(Math.random()*pool.length)];
    used.add(next);
    shuffled.set(rank,used);
    selectSong(next);
  }
  function click(e){
    if(!root||stage||Scene.busy()||document.getElementById('figureView'))return;
    const btn=e.target.closest('button');
    if(!btn?.isConnected||btn.disabled)return;
    const d=btn.dataset,job=extra||current(),b=state.journal;
    const old=k=>jobs.find(x=>x.key===k&&x.index<r.cursor);
    if(tab==='tunes'){
      if(d.listen)return listen(btn);
      if(d.rank){rank=d.rank;return home('tunes');}
      if(d.act==='shuffle')return shuffleSong();
    }
    if(tab==='book'&&d.collection){
      showShorts=d.collection==='shorts';
      home('book');
      return;
    }
    if(tab==='book'&&d.short){
      const item=WCRhythmShorts.unlocked(r,jobs,state).find(s=>s.key===d.short);
      if(item)WCRhythmShorts.read(item,()=>{
        if(!root)return;
        (r.read||={})['short_'+item.key]=1;
        store();home('book',true);
      });
      return;
    }
    if(d.life&&tab==='life')return WCRhythmLife.click(d,state,()=>{store();home('life',true);});
    if(d.tab){
      if(d.tab==='tunes'&&tab==='orders'&&fromList?.tab==='tunes')return goBack();
      if(d.tab==='life')WCRhythmLife.reset(state);
      if(d.tab!=='book')showShorts=false;
      fromSettings=fromList=extra=null;
      return home(d.tab);
    }
    if(d.level){
      if(WCBeat.levels[d.level]){r.level=Number(d.level);store();home(tab,true);}
    }else if(d.speed||d.offset){
      if(d.speed)r.speed=Number(d.speed);
      else r.offset=d.offset==='0'?0:Math.min(300,Math.max(-300,r.offset+Number(d.offset)));
      store();home(tab,true);
    }else if(d.choice)choiceHandler?.(Number(d.choice));
    else if(d.side&&tab==='book')catchup(d.side);
    else if(d.fill&&tab==='book')catchup(d.fill,true);
    else if(d.serial&&tab==='book')serial();
    else if(d.song)selectSong(d.song);
    else if(d.letter)letter(d.letter);
    else if(d.replay){
      const item=old(d.replay);
      if(item?.main?.scope)return catchup(item.main.scope);
      if(item){
        const choice=b.completed[item.key]?.choice||0;
        book.script(item,'before',choice,()=>book.script(item,'after',choice,()=>{}));
      }
    }else if(d.repeat){
      const item=old(d.repeat);
      if(item){fromList=locationInMenu();extra={...item,extra:true};home();}
    }else if(d.photo)PeopleBook.view(state,d.photo,WCCourtyard.photos(r));
    else if(d.disc)__GRAMO.askForRecord(d.disc);
    else switch(d.act){
      case 'title':leave();break;
      case 'back':back();break;
      case 'later':back();break;
      case 'settings':
        if(tab==='settings')goBack();
        else{fromSettings=locationInMenu();home('settings');}
        break;
      case 'calibrate':
        if(WCAudio.muted||!WCAudio.levels.music){toast('请先开启音乐，再跟拍校准。');break;}
        screen='calibrate';
        root.dataset.screen=screen;
        stage=WCBeatStage.calibrate(root,r.offset,value=>{
          stage=null;
          if(value!=null){r.offset=value;store();}
          home('settings');
        });
        break;
      case 'start':case 'again':perform(job);break;
      case 'before':preview(job);break;
      case 'continue':handOver();break;
      case 'return':goBack();break;
      case 'film':letter('encore',true);break;
      case 'figure':figure();break;
      case 'player':window.MusicPlayer?.open();break;
      case 'mute':WCAudio.toggleMute();home(tab,true);break;
      case 'audio':
        if(WCAudio.muted)WCAudio.toggleMute();
        if(!WCAudio.levels.music)WCAudio.setVolume('music',.8);
        home(tab);break;
    }
  }
  shortcut?.addEventListener('click',()=>start());
  updateTitle();
  return {get active(){return !!root;},store,back,refresh,bookmark,chooseMode,closePicker,updateTitle};
})();
