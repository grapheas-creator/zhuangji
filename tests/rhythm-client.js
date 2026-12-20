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
  async function read(){
    for(let i=0;i<320;i++){
      const box=$('#plotEvent');
      if(box?.classList.contains('in-film')){
        box.querySelector('.encore-leave')?.click();
        await wait(115);
      }else if(box){
        if(box.style.opacity==='0')await wait(65);
        else{box.click();await wait(4);}
      }else if($('#rhHome[data-screen=choice]'))click('[data-choice="'+route+'"]');
      else return;
    }
    throw Error('剧情未能正常收尾 '+$('#galText')?.innerText);
  }
  async function perform(job,level,options={}){
    const page=WCBeat.sheet(job.song,level,job.from,job.bars);
    const begin=performance.now();
    let value=begin;
    const at=seconds=>value=begin+(WCBeat.bar+.07+seconds)*1000;
    performance.now=()=>value;
    try{
      action(options.again?'again':'start');
      if($('#rhHome[data-screen=choice]'))click('[data-choice="'+route+'"]');
      for(let i=0;i<200&&!$('.rh-curtain[hidden]');i++)await frame();
      need('#rhStage .rh-curtain[hidden]');
      ensure(WCAudio.status.theme==='rhythm'&&!WCAudio.status.score,'原背景音乐没有让出声道');
      const events=[];
      if(!options.none)for(const n of page.notes){
        events.push([n.at,'keydown',n.hand],[n.end+.04,'keyup',n.hand]);
      }
      events.sort((a,b)=>a[0]-b[0]);
      for(const [t,type,h] of events){
        at(t);
        window.dispatchEvent(new KeyboardEvent(type,{code:h?'KeyK':'KeyD',bubbles:true}));
      }
      at(page.duration+.5);
      await frame();await frame();
      const grade=need('.rh-rank').innerText;
      ensure(grade===(options.none?'—':'AP'),job.key+' 判定异常 '+$('.rh-result').innerText);
      return WCBeat.ceiling(page);
    }finally{delete performance.now;}
  }
  if(!WCAudio.muted)WCAudio.toggleMute();
  document.body.classList.add('no-motion');
  const old=biz();
  if(caseName==='resume')click('#tRhythm');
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
    if(!ep?.routes||!route){action('before');await read();}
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
  click('[data-tab=tunes]');
  ensure(document.querySelectorAll('[data-song]').length===8,'曲目');
  click('[data-tab=orders]');
  need('.rh-final');
  return [save().r.cursor,Object.keys(save().r.best).length,WCPeople.unlocked(state.journal).length,
    Object.keys(save().r.choices).length];
}
