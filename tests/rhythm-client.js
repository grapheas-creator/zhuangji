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
  click('#tRhythm');
  if(caseName==='steps'){
    function steps(key,choice=route){
      const mapping={pencil:choice,drawer:choice,[key]:choice};
      return WCRhythmWork.sequence(jobs.find(j=>j.key===key),mapping);
    }
    const all=new Set();
    for(const job of jobs){
      for(const choice of [0,1]){
        const parts=steps(job.key,choice);
        ensure(!parts[0].at&&parts.at(-1).end===1,'镜头长度 '+job.key);
        ensure(['light','office'].includes(parts.at(-1).art),'未点亮 '+job.key);
        let time=-1;
        for(const p of parts){
          ensure(p.at>time&&p.at>=p.begin&&p.at<p.end,'时序 '+job.key);
          ensure(!/undefined|NaN|Infinity/.test(p.markup),'空资源 '+job.key);
          ensure(WCAssets.url('assets/rhythm/'+p.art+'.webp').startsWith('blob:'),p.art);
          time=p.at;all.add(p.art);
        }
      }
    }
    const shots=(key,choice)=>[...new Set(steps(key,choice).map(p=>p.art))];
    for(const key of ['c1d1','c1d3','g5','c2d2','poster','studio','seat','pencil','drawer','lesson'])
      ensure(!shots(key,0).includes('card'),key+' 核显出现独显');
    for(const key of ['c1d2','c2d3','c3d3','sheet']){
      const path=shots(key);
      ensure(path.includes('card')&&!path.includes('cpu')&&!path.includes('ram'),key+' 换卡流程不符');
      ensure(steps(key)[0].markup.includes('data-piece="mb"'),key+' 丢失旧电脑');
    }
    ensure(steps('c1d7').at(-1).markup.match(/data-piece="gpu"/g)?.length===2,'双卡渲染');
    ensure(shots('g5').includes('cpu')&&!shots('g5').includes('ssd'),'某菇的旧盘');
    ensure(shots('c2d4').includes('dust')&&shots('lesson',1).includes('dust'),'清灰');
    ensure(shots('pencil',1).includes('card')&&shots('proof',0).includes('ram'),'灯牌样稿');
    ensure(shots('tape',0).includes('card')&&!shots('tape',0).includes('ssd'),'爸爸要加显卡');
    ensure(shots('tape',1).includes('ssd')&&!shots('tape',1).includes('card'),'爸爸只加盘');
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
