/* 节奏物语与经营模式分别存档。只有故事、手办、照片和留声机使用共用的演出代码。 */
window.WCRhythm=(()=>{
  'use strict';
  const style=document.createElement('link');
  style.rel='stylesheet';style.href=WCAssets.url('assets/rhythm.css');
  document.head.appendChild(style);
  const KEY='pcbs2_rhythm_v1', book=WCRhythmBook, ui=WCRhythmUI;
  let root,previous,jobs,r,stage,tab,extra,artFrame,choiceHandler,screen;
  // 设置和返场只保留当前会话的来源页，返回后回到原来的歌或手记。
  let fromSettings,fromList;
  const current=()=>jobs[r.cursor];
  function store(){
    if(!root)return;
    try{localStorage.setItem(KEY,JSON.stringify({v:1,state,r}));}
    catch(e){toast('节奏进度暂时无法保存，请检查设备空间。');}
  }
  function start(){
    if(root||document.getElementById('titleScr')?.classList.contains('hide'))return;
    jobs=book.jobs();
    let data;
    try{
      const raw=localStorage.getItem(KEY);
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
      }
    }catch{
      toast('暂时无法读取节奏存档，已保留原文件。');return;
    }
    previous={state,build,curCat};
    state=data?.state||{
      date:'2027-01-04',day:1,cash:0,diff:'wangcai',jobs:[],done:[],inv:[],customers:{},
      activeId:null,dayTotal:0,todayIn:0,todayOut:0,life:{},rep:0,benches:{},diag:{},
      story:{flags:{gpuWon:true,reopenDay:1},seen:{},done:{}},tut:{done:{},guideOff:true,hidden:true}
    };
    build=newBuild();
    r=data?.r||{cursor:0,level:0,plays:0,speed:1,offset:0,heard:{},choices:{},best:{}};
    WCJournal.restore(state);
    extra=null;stage=null;choiceHandler=null;fromList=fromSettings=null;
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
    store();
    home();
  }
  function leave(){
    store();cancelAnimationFrame(artFrame);
    window.MusicPlayer?.pause();window.MusicPlayer?.close();
    root.remove();root=null;document.getElementById('rhWings')?.remove();
    state=previous.state;build=previous.build;curCat=previous.curCat;
    previous=null;r=null;extra=null;choiceHandler=null;fromList=fromSettings=null;window.__inGame=false;
    document.body.classList.remove('rhythm-mode');
    __GRAMO.sync();showTitle();WCAudio.checkScene();
  }
  function view(which,html,pic){
    cancelAnimationFrame(artFrame);
    screen=which;
    root.dataset.screen=which;
    root.dataset.tab=tab;
    root.innerHTML=html;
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
    const shot=which!=='orders'?null:job.extra?ui.rowArt[job.song]:['cpu','screw',WCRhythmWork.plan(job,r.choices).gpu?'card':'wire'][r.cursor%3];
    let body;
    if(which==='orders'){
      body=ui.details(job,r,done);
      if(done)body=`<div class="rh-final">全部委托已交机 · 在回忆里重温故事</div>`+body;
    }else body=ui[which](r,jobs);
    const origin=which==='settings'?fromSettings:fromList;
    view('menu',ui.shell(which,body,r,origin?.tab),shot);
    if(which==='orders')WCFigure.decorate(root,state);
    const sc=root.querySelector('.rh-scroll');if(sc)sc.scrollTop=scroll;
  }
  function refresh(){
    if(screen==='menu'&&root&&!stage&&!Scene.busy())home(tab,true);
  }
  function back(){
    if(document.getElementById('plotEvent'))return;
    if(stage){stage.back();return;}
    if(screen==='choice'){home();return;}
    if(screen==='result'){
      if(r.pending&&!extra)home();else goBack();
      return;
    }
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
  function preview(job){
    const play=choice=>{
      const before=()=>book.script(job,'before',choice,()=>{
        r.heard[job.key]=true;
        if(job.index===0)r.read={...r.read,opening:1};
        store();home();
      });
      if(!job.index)book.side('opening',before);
      else before();
    };
    if(job.ep?.routes)select(job.ep,play);else play(job.ep?.person?WCPeople.route(state.journal,job.ep):0);
  }
  function perform(job){
    if(stage||!job||!job.extra&&r.pending)return;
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
        // 结算与「待交机」记在同一个自动档。关闭应用、重看对白均不会重复领钱。
        if(!job.extra)r.pending={key:job.key,level:page.level};
        store();
      }
      view('result',ui.result(job,r,result,best,job.extra),result.pass?WCRhythmWork.plan(job,r.choices).boot:'screw');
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
      const added=job.key==='g5'?'某菇的手办铺开张了':WCFigure.releaseNote(state,job.letter||job.key);
      const photos=[job.ep,WCPeople.find(job.letter)].filter(Boolean).flatMap(WCPeople.photoKeys);
      if(photos.length||added||['c1d1','c1d3','g5'].includes(job.key))r.freshShelf=true;
      r.cursor++;delete r.pending;
      state.day=Math.max(state.day+1,current()?.ep?.day||1);
      state.date=new Date(Date.UTC(2027,0,3+state.day)).toISOString().slice(0,10);
      __GRAMO.sync();store();home();
      if(added)toast(added.replace('「生活」里','「收藏」里'));
      else if(job.letter)toast('「回忆」已收录来信《'+WCPeople.find(job.letter).title+'》');
      else if(r.cursor===1)toast('已解锁整曲与开店手记');
    };
    const letter=()=>{
      if(!job.letter){finish();return;}
      const ep=WCPeople.find(job.letter),choice=WCPeople.route(state.journal,ep);
      book.part(ep,'after',choice,()=>{remember(ep.key,choice);finish();});
    };
    if(r.pending.letter){letter();return;}
    select(job.ep,choice=>book.script(job,'after',choice,()=>{
      if(job.ep)remember(job.key,choice);
      if(job.main)state.story.done[job.key]=1;
      if(!job.index){
        state.story.flags.reopen=1;__GRAMO.receiveGift();
      }
      if(job.key==='c1d3')__GRAMO.G().phone=1;
      if(job.key==='g5')__GRAMO.G().shop7=1;
      state.journal.total++;
      if(job.letter){
        r.pending.letter=true;
        store();
      }
      letter();
    }));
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
  function click(e){
    if(!root||stage||Scene.busy()||document.getElementById('figureView'))return;
    const btn=e.target.closest('button');
    if(!btn?.isConnected||btn.disabled)return;
    const d=btn.dataset,job=extra||current(),b=state.journal;
    const old=k=>jobs.find(x=>x.key===k&&x.index<r.cursor);
    if(d.tab){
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
    else if(d.side)book.side(d.side,()=>{
      if(!root)return;
      if(!r.read)r.read={};
      r.read[d.side]=1;
      btn.classList.remove('rh-unread');
      store();
    });
    else if(d.song){
      const song=d.song;
      if(jobs.slice(0,r.cursor).some(x=>x.song===song)){
        fromList=locationInMenu();
        extra={extra:true,key:'song_'+song,song,from:0,bars:WCBeat.songs[song].bars,who:'街坊',rig:song==='story'?'office':'gpu'};
        home();
      }
    }else if(d.letter)letter(d.letter);
    else if(d.replay){
      const item=old(d.replay);
      if(item){
        const choice=b.completed[item.key]?.choice||0;
        book.script(item,'before',choice,()=>book.script(item,'after',choice,()=>{}));
      }
    }else if(d.repeat){
      const item=old(d.repeat);
      if(item){fromList=locationInMenu();extra={...item,extra:true};home();}
    }else if(d.photo)PeopleBook.view(state,d.photo);
    else if(d.disc)__GRAMO.buy(d.disc);
    else switch(d.act){
      case 'title':leave();break;
      case 'back':back();break;
      case 'later':home();break;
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
  document.getElementById('tRhythm')?.addEventListener('click',start);
  return {get active(){return !!root;},store,back,refresh};
})();
