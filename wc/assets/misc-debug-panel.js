
/* ===== 调试面板：?debug=1 ===== */
(function(){
  try{
    if(location.search.indexOf('debug')<0)return;
    window.__errs=[];
    window.addEventListener('error',function(e){try{window.__errs.push(String(e.message||e.error).slice(0,90));}catch(x){}});
    const box=document.createElement('div');
    box.id='dbgPanel';
    box.style.cssText='position:fixed;left:6px;top:calc(48px + env(safe-area-inset-top,0px));z-index:100002;'+
      'max-width:74vw;color:#ffe9f4;font:11px/1.45 monospace;pointer-events:none';
    const details=document.createElement('details');
    details.style.cssText='width:fit-content;background:rgba(80,33,63,.94);border-radius:8px;padding:6px 9px';
    const title=document.createElement('summary');
    title.style.cssText='cursor:pointer;pointer-events:auto';
    const log=document.createElement('div');
    log.style.cssText='white-space:pre-wrap;max-height:42vh;overflow:auto;pointer-events:auto';
    details.append(title,log);
    box.appendChild(details);
    document.body.appendChild(box);
    /* 测试入口单独保留，正常的「跳过引导」只关提示。 */
    const canSkip=()=>window.__inGame&&state?.day===1&&!window.__booting&&!sceneBusy()&&
      !document.querySelector('#smask.on,#dayOverlay,#hoOverlay');
    window.__DBG_FINISH_TUT=function(){
      try{
        if(!canSkip())return;
        const cats=['mb','cpu','cooler','ram','disk','psu','case'];
        // 测试跳转沿用首单实机，跳过装机时再准备一台，不发放虚构的订单收入。
        state.customers['陈默']??={name:'陈默'};
        state.customers['陈默'].machine??=chenmoStarterPC();
        state.story.done.c1d1=true;
        delete state.story.flags.introPending;
        /* 引导标记完成 */
        state.tut=state.tut||{done:{}};
        state.tut.done={accept:true,buy:true,install:true,paste:true,deliver:true,close:true};
        state.tut.bought={};state.tut.parts={};
        cats.forEach(function(c){state.tut.bought[c]=true;state.tut.parts[c]=true;});
        state.tut.guideOff=true;state.tut.hidden=true;state.tut.onboarded=1;
        /* 教程单作废，清工作台 */
        state.jobs=(state.jobs||[]).filter(function(j){return !(j&&(j.id==='S1'||j.storyId==='c1d1'));});
        state.activeId=null;state.dayTotal=state.jobs.length;state.panel='jobs';
        try{build=newBuild();}catch(e){}
        /* 跳到第 2 天 */
        if((state.day||1)<2){
          const d=new Date((state.date||'2026-11-07')+'T12:00:00');
          d.setDate(d.getDate()+(2-(state.day||1)));
          state.day=2;
          state.date=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
        }
        try{coachHide();}catch(e){}
        try{document.body.classList.remove('tut-run');}catch(e){}
        save();renderAll();
        try{__ARC.onNewDay();}catch(e){}
        try{toast('测试：新手引导已跳过，进入第 2 天');}catch(e){}
      }catch(e){window.__errs.push(String(e));}
    };
    const bar=document.createElement('div');
    bar.style.cssText='margin-top:5px;pointer-events:auto;width:fit-content';
    bar.hidden=true;
    const b1=document.createElement('button');
    b1.id='dbgFinishTut';b1.textContent='完成新手引导（测试）';
    b1.style.cssText='padding:9px 12px;border-radius:10px;border:1px solid #f0bfd0;background:#fffdfa;color:#8a3f57;font:12.5px/1.2 sans-serif;box-shadow:0 6px 16px -8px rgba(120,50,80,.5)';
    b1.onclick=function(){window.__DBG_FINISH_TUT();};
    bar.appendChild(b1);
    box.appendChild(bar);
    let force='-';
    setInterval(function(){
      try{
        bar.hidden=!canSkip();
        var g=function(fn,d){try{return fn();}catch(e){return d+'!'+e.message;}};
        var stepK=g(function(){var s=coachStep();return s?s.k:'null';},'ERR');
        var tg=document.getElementById('tutGal');
        var T=g(function(){return state.tut?JSON.stringify({done:Object.keys(state.tut.done||{}).length,hidden:!!state.tut.hidden,off:!!state.tut.guideOff}):'无';},'?');
        var info=[
          'step: '+stepK,
          'panel: '+g(function(){return state.panel;},'?'),
          'tutGal: '+(tg?tg.className:'无'),
          'coachKey: '+g(function(){return String(_coachKey);},'?'),
          'hold: '+g(function(){return Math.max(0,_coachHoldUntil-Date.now());},'?'),
          'arc: '+g(function(){return state.story.flags.arcStep||'-';},'?'),
          'chain: '+g(function(){return Scene.chain+'/'+Scene.playing;},'?'),
          'tut: '+T,
          'load: '+!!document.getElementById('startLoad'),
          'force: '+force,
          'errs: '+(window.__errs||[]).slice(-2).join(' | ')
        ];
        title.textContent='调试 · '+(state.story.flags.arcStep||(stepK==='null'?'第 '+state.day+' 天':stepK))+
          (window.__errs.length?' · 错误 '+window.__errs.length:'');
        log.textContent=info.join('\n');
      }catch(e){title.textContent='dbg ERR '+e.message;}
    },700);
    /* 每 2 秒强行刷新一次引导，看是「没被调用」还是「调用也画不出」 */
    setInterval(function(){
      try{ coachRefresh(); force='called'; }catch(e){ force='ERR:'+e.message; }
    },2000);
  }catch(e){}
})();
