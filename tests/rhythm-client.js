/* 在 Playwright 页内运行。只为测试替换静音时钟，按键、演奏、交机和存档走正式代码。 */
async ({route=0,caseName='journey'})=>{
  const $=q=>document.querySelector(q);
  const ensure=(ok,text)=>{if(!ok)throw Error(text);return ok;};
  const need=q=>ensure($(q),'没有找到 '+q);
  const click=q=>need(q).click();
  const action=key=>click('[data-act="'+key+'"]');
  const save=()=>JSON.parse(localStorage.getItem('pcbs2_rhythm_v1'));
  const biz=()=>localStorage.getItem('pcbs2_biz_v17');
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const frame=()=>new Promise(r=>requestAnimationFrame(r));
  const jobs=WCRhythmBook.jobs();
  const scenes=[];
  async function read(stop=''){
    for(let i=0;i<690;i++){
      const id=$('#plotEvent')?.dataset.story||$('#chatPop')?.dataset.scene||$('#postFilm')?.id;
      if(id&&id!==scenes.at(-1))scenes.push(id);
      if($('#rhHome[data-screen=reading]')){
        ensure(!$('.rh-modes,.rh-order,.rh-track,[data-act=start]'),'未读完就能演奏 '+id);
        ensure(!$('#mask.on,#smask.on,#diffPick,#storyPop,#hoOverlay,#startLoad,#pcDesk')&&biz()===old,'混入了经营场景 '+id);
      }
      if(stop&&id===stop)return;
      const box=$('#plotEvent');
      if(box?.classList.contains('in-film')){
        box.querySelector('.encore-leave')?.click();
        await wait(115);
      }else if(box){
        if(box.style.opacity==='0')await wait(65);
        else{box.click();await wait(4);}
      }else if($('#chatPop')){
        ($('#wxWake')||$('#chatPop')).click();await wait(100);
      }else if($('#postFilm')){
        click('#postSkip');await wait(24);
      }else if($('#rhHome[data-screen=choice]'))click('[data-choice="'+route+'"]');
      else return;
    }
    throw Error('剧情未能正常收尾 '+$('#galText')?.innerText);
  }
  async function perform(job,level,options={}){
    const page=WCBeat.sheet(job.song,level,job.from,job.bars);
    const begin=performance.now();
    let value=begin;
    const at=seconds=>value=begin+(page.bar+.07+seconds)*1000;
    performance.now=()=>value;
    try{
      action(options.again?'again':'start');
      if($('#rhHome[data-screen=choice]'))click('[data-choice="'+route+'"]');
      for(let i=0;i<200&&!$('.rh-curtain[hidden]');i++)await frame();
      need('#rhStage .rh-curtain[hidden]');
      ensure(WCAudio.status.theme==='rhythm'&&!WCAudio.status.score,'原背景音乐没有让出声道');
      const events=[];
      if(!options.none)for(const n of page.notes){
        const code=n.kind==='flick'?(n.hand?'KeyJ':'KeyF'):(n.hand?'KeyK':'KeyD');
        const release=n.end+(n.kind==='lift'?0:n.kind==='slide'?.025:.04);
        events.push([n.at,'keydown',code],[release,'keyup',code]);
      }
      events.sort((a,b)=>a[0]-b[0]);
      for(const [t,type,code] of events){
        at(t);
        window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}));
      }
      at(page.duration+.5);
      await frame();await frame();
      const grade=need('.rh-rank').innerText;
      ensure(grade===(options.none?'—':'AP'),job.key+' 判定异常 '+$('.rh-result').innerText);
      return WCBeat.ceiling(page);
    }finally{delete performance.now;}
  }
  if(caseName!=='clock'&&!WCAudio.muted)WCAudio.toggleMute();
  document.body.classList.add('no-motion');
  const old=biz();
  if(['resume','recover','reload','returning','chatSave','complete','replay','old','lead','serial','fill'].includes(caseName))click('#tRhythm');
  else{
    click('#tStart');
    ensure(!WCRhythm.active&&!$('#startLoad')&&biz()===old,'选择玩法前改动了游戏');
    need('#modeBusiness');
    click('#modeRhythm');
  }
  const isolated=()=>{
    ensure(WCRhythm.active&&state.tut.guideOff&&state.tut.hidden&&!state.jobs.length&&!state.activeId,'装机流程串入软核模式');
    ensure(!document.querySelector('#startLoad,#diffPick,#storyPop,#hoOverlay,#chatPop.on,.mask.on,[data-piece]'),'意外打开引导');
    ensure(biz()===old,'经营存档被改写');
  };
  if(caseName==='recover'){
    ensure(save().r.reading.part==='cafe'&&save().r.reading.line===4,'子场次书签');
    ensure(need('#galText').dataset.line.includes('枪炮'),'剧情没接上');
    const start=state.cash;
    await read();
    ensure(scenes[0]==='cafe'&&!scenes.includes('robberyCase')&&!scenes.includes('policeCaseVisit'),'重读了零元购');
    ensure(start===state.cash&&save().r.cursor===1&&state.journal.total===1&&save().r.heard.c1d2,'中途恢复重复结算');
    return scenes;
  }
  if(caseName==='chatSave'){
    ensure(!$('#wxWake')&&document.querySelectorAll('#chatPop .chatRow').length===3&&$('#chatPop .wxClip')&&!$('.rh-ticket'),'手机书签');
    await read();
    ensure(save().r.heard.c1d1&&!save().r.reading,'续读没有进入曲目');
    const pay=await perform(jobs[0],0);
    action('continue');await read('cafe');
    need('#plotEvent[data-story=cafe]');
    ensure(need('#galCg').src.includes('shop_robbed')||need('#plotEvent').dataset.closed==='true','失窃后的背景');
    for(let i=0;i<14&&save().r.reading.line<4;i++){click('#plotEvent');await wait(11);}
    ensure(save().r.reading.line===4,'奶茶剧情');
    ensure(pay===state.cash&&save().r.pending.after,'零元购扣钱');
    return scenes;
  }
  if(caseName==='lead'){
    const cash=state.cash;
    ensure(!$('.rh-ticket')&&save().r.reading.phase==='lead:reopen','第二话跳过第一晚');
    await read('policeCaseVisit');
    click('[data-story-back]');click('#mYes');
    for(let i=0;i<30&&WCRhythm.active;i++)await wait(60);
    ensure(!WCRhythm.active&&save().r.reading.part==='visit','补读中断丢书签');
    click('#tRhythm');await read();
    ensure(scenes.filter(k=>k==='robberyCase').length===1&&scenes.includes('reopen')&&
      scenes.indexOf('mojie2')>scenes.indexOf('reopen')&&$('.rh-ticket'),'重开和退款顺序');
    ensure(save().r.read.reopen&&save().r.cursor===1&&state.cash===cash&&biz()===old,'旧档补读改了结算');
    return scenes;
  }
  if(caseName==='serial'||caseName==='fill'){
    const snapshot=()=>{
      const {state:s,r}=save();
      return JSON.stringify([s.cash,s.journal,s.life,s.story,r.cursor,r.best,r.heard,r.choices,r.pending,r.plays,biz()]);
    };
    const before=snapshot(),serial=caseName==='serial',btn=serial?'[data-serial]':'[data-fill]';
    click('[data-tab=book]');click(btn);
    await read('policeCaseVisit');
    const mark=serial?'serial':'catchup';
    ensure(save().r[mark].part==='visit'&&!$('.rh-ticket'),'手记书签错误');
    click('[data-story-back]');
    for(let i=0;i<40&&!$('#rhHome[data-screen=menu]');i++)await wait(60);
    need('#rhHome[data-screen=menu]');
    ensure(save().r[mark].part==='visit','退出丢书签');
    click(btn);
    ensure($('#plotEvent[data-story=policeCaseVisit]'),'回看重新从头开始');
    await read();
    ensure(!save().r[mark]&&before===snapshot()&&save().r.read.reopen,'回看不应结算或改主线');
    ensure(scenes.includes('rhythm_c1d1_after')===serial,'补看与连读混淆');
    ensure(scenes.filter(x=>x==='chat_chenmo_d1').length===1,'重复出现陈默第一条微信');
    ensure(!scenes.includes('mojie2')&&!scenes.includes('rhythm_c1d2_before'),'回看偷跑下一话');
    ensure(!$('[data-fill]'),'补看入口未更新');
    return scenes;
  }
  if(caseName==='old'){
    const cash=state.cash, count=state.journal.total;
    click('[data-tab=book]');
    click('[data-side=reopen]');
    await read();
    ensure(save().r.read.reopen&&state.cash===cash&&count===state.journal.total,'旧存档补看');
    ensure(!save().r.catchup&&scenes.includes('robberyCase')&&scenes.includes('chat_chenmo'),'补看漏场');
    return scenes;
  }
  if(caseName==='reload'){
    ensure(need('#plotEvent').dataset.story==='opening'&&save().r.reading.line>=1,'中途重进');
    await read('chat_chenmo_d1');
    const pop=need('#chatPop[data-scene=chat_chenmo_d1]');
    await wait(240);
    $('#wxWake')?.click();await wait(132);
    pop.click();await wait(130);pop.click();
    ensure(save().r.reading.line===3&&!$('.rh-ticket'),'聊天读档点');
    return save().r.reading.line;
  }
  if(caseName==='returning'){
    ensure(!$('.rh-ticket')&&$('#plotEvent[data-story=rhythm_c1d3_before]'),'旧存档未读的新关提前露出');
    await read();
    return save().r.heard.c1d3;
  }
  if(caseName==='complete'){
    ensure(!!$('.rh-final')&&!$('#plotEvent'),'通关档被强制重放');
    const cash=state.cash;
    click('[data-tab=book]');click('[data-replay=c1d1]');await read();
    ensure(scenes.includes('chat_chenmo_d1')&&!scenes.includes('robberyCase'),'第一话单独回看');
    ensure(state.cash===cash&&!save().r.pending&&save().r.cursor===42,'回看产生了结算');
    return scenes;
  }
  if(caseName==='replay'){
    ensure(!$('#plotEvent,#chatPop')&&$('.rh-go'),'已读开场又被强制播放');
    action('before');await read();
    return scenes;
  }
  if(caseName!=='resume'){
    need('#plotEvent[data-story=opening]');
    ensure(!$('.rh-ticket,.rh-modes,.rh-go'),'开门前出现关卡');
    if(caseName==='bookmarks'){
      click('#plotEvent');await wait(25);
      return save().r.reading.line;
    }
    await read();
    ensure(scenes.join(',')==='opening,chat_chenmo_d1,rhythm_c1d1_before','陈默的微信 '+scenes);
    ensure(!$('.rh-actions').innerText.includes('直接演奏')&&save().r.heard.c1d1,'没有正常解锁');
    if(caseName==='clock')return true;
  }
  isolated();
  if(caseName==='steps'){
    const all=new Set();
    for(const job of jobs){
      const shots=WCRhythmArt.sequence(job.song);
      ensure(shots.length===4&&WCRhythmArt.sequence(job.song,'tractor').at(-1)==='tractor','背景切换');
      shots.forEach(id=>all.add(id));
      for(const choice of [0,1])for(const which of ['before','after']){
        const story=job.ep?WCRhythmBook.page(job.ep,which,choice).lines:job.main[which];
        ensure(story.length&&!/点击.{0,5}装|显卡|散热器|内存条|主板|处理器|硅脂|交机|工作台|装机引导/.test(story.join(' ')),'装机文本 '+job.key);
      }
    }
    ensure(typeof window.WCRhythmWork==='undefined','旧装机步骤脚本仍在加载');
    return [jobs.length,all.size];
  }
  if(caseName==='payment'){
    ensure(!state.cash&&!save().r.cursor,'开局');
    await perform(jobs[0],0,{none:true});
    ensure(!save().r.pending&&state.cash===0,'失败不交机');
    const pay=await perform(jobs[0],0,{again:true});
    window.__WC_BACK();
    ensure(state.cash===pay&&save().r.pending.key===jobs[0].key,'返回待交机');
    ensure(!$('.rh-ticket [data-act=start]'),'已结算委托不能再次开始');
    click('[data-tab=tunes]');click('[data-level="3"]');
    action('settings');window.__WC_BACK();
    need('#rhHome[data-tab=tunes]');
    click('[data-tab=orders]');
    need('.rh-modes [data-level="0"][aria-pressed=true]:disabled');
    ensure(save().r.pending.level===0&&state.cash===pay,'返场设置影响待交机订单');
    window.__WC_BACK();
    ensure(biz()===old&&!WCRhythm.active,'关闭后经营存档');
    return pay;
  }
  if(caseName==='resume'){
    const opening=state.cash;
    action('continue');await read();
    ensure(save().r.cursor===1&&opening===state.cash&&!save().r.pending,'重载后交机');
    click('[data-tab=tunes]');
    click('[data-level="0"]');
    click('[data-song=title]');
    action('settings');window.__WC_BACK();
    need('.rh-ticket [data-tab=tunes]');
    const amount=await perform({song:'title'},0);
    ensure(state.cash===opening+amount&&!save().r.pending&&save().r.cursor===1,'整曲结算');
    ensure(biz()===old,'经营存档被覆盖');
    return state.cash;
  }
  let total=state.cash;
  for(const job of jobs){
    const {key,index,ep,letter}=job;
    ensure(save().r.heard[key]&&!save().r.reading,'漏了章前剧情 '+key);
    const level=index%4;
    click('[data-level="'+level+'"]');
    total+=await perform(job,level);
    ensure(state.cash===total&&save().r.pending.key===key,'结算 '+key);
    action('continue');await read();
    ensure(save().r.cursor===index+1,'推进 '+key);
    if(ep)ensure(state.journal.completed[key],'回忆 '+key);
    if(letter)ensure(state.journal.completed[letter],'来信 '+letter);
    ensure(state.cash===total&&!save().r.pending,'重复领款 '+key);
    ensure(biz()===old,'经营存档被覆盖');
    ensure(!$('#rhStage'),'残留舞台');
    isolated();
  }
  const milestones=['opening','chat_chenmo_d1','rhythm_c1d1_after','robberyCase','policeCaseVisit','chat_chenmo','cafe','case','reopen','mojie2',
      'chat_chenmo_gpu','rhythm_c1d2_before','chenmoPickup','videoIntro','postFilm','lockShop','rhythm_c1d3_before','legendOffer','day3end','chat_hanjingli',
      'police1','rhythm_wrist_before','rhythm_wrist_after','mojie6','rhythm_lowangle_before','rhythm_lowangle_after','meet_chenmo','mojie9','chat_zhouqin','meet_zhouqin','mojie12','policeBulk',
      'rhythm_shadow_before','rhythm_shadow_after','mojie15','rhythm_tea_ride','mojie17','mojie21','rhythm_c3d6_after','rhythm_yard','mojie24','mojie30','rhythm_curtain'];
  ensure(milestones.join()===scenes.filter(id=>milestones.includes(id)).join(),'主线顺序 '+scenes);
  ensure(WCRhythmBook.extras.every(([,id])=>save().r.read[id]),'手记遗漏');
  click('[data-tab=book]');
  ensure(document.querySelectorAll('[data-replay]').length===jobs.length,'回忆数');
  const list=need('.rh-scroll');
  list.scrollTop=420;
  const y=list.scrollTop;
  click('[data-repeat=c1d1]');
  action('settings');window.__WC_BACK();
  ensure($('.rh-order h2').innerText===jobs[0].title,'返回时丢失返场委托');
  window.__WC_BACK();
  ensure(y>100&&$('.rh-scroll').scrollTop===y,'返回时丢失手记位置');
  click('[data-tab=shelf]');
  need('[data-act=figure]:enabled');need('[data-act=film]');
  for(const id of ['teaRide','curtain']){
    click('[data-photo="'+id+'"]');
    ensure(need('#photoView img').src===WCPeople.picture(id)&&need('#photoView .photo-use').hidden,'茶院相册');
    click('#photoView .photo-back');
  }
  click('[data-tab=tunes]');
  ensure(document.querySelectorAll('[data-song]').length===42,'曲目');
  click('[data-tab=orders]');
  need('.rh-final');
  return [save().r.cursor,Object.keys(save().r.best).length,WCPeople.unlocked(state.journal).length,
    Object.keys(save().r.choices).length];
}
