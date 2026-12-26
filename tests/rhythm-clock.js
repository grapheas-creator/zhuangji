/* 真实音乐解码和排程，只在本页把音频时钟固定到指定时刻。 */
async ()=>{
  const $=q=>document.querySelector(q), press=q=>$(q).click();
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const read=()=>JSON.parse(localStorage.pcbs2_rhythm_v1);
  const step=()=>new Promise(r=>requestAnimationFrame(r));
  const key=(code,on=true)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}));
  const original=WCAudio.beatBus, launch=AudioBufferSourceNode.prototype.start;
  let clock=100,ctx;
  const starts=[];
  AudioBufferSourceNode.prototype.start=function(t,offset,...etc){
    if(this.buffer.numberOfChannels===2&&$('#rhStage'))starts.push([t,offset]);
    return launch.call(this,t,offset,...etc);
  };
  WCAudio.beatBus=()=>{
    const b=original();
    if(!ctx){
      ctx=b.ctx;
      Object.defineProperties(ctx,{
        currentTime:{configurable:true,get:()=>clock},
        outputLatency:{configurable:true,get:()=>.02}
      });
    }
    return b;
  };
  try{
    press('[data-act=settings]');press('[data-act=calibrate]');
    for(const [n,d] of [119,112,120,240,110,129,121,120].entries()){
      clock=100+.66+(2+n)*WCBeat.beat+.02+d/1000;
      key('Space');key('Space',false);
    }
    clock=107;await step();
    check(!$('.rh-go').hidden&&$('.rh-go').innerText.includes('+120'),'跟拍校准');
    check(read().r.offset===0,'应用前不应保存');
    press('.rh-go');
    check(read().r.offset===120,'保存校准结果');
    window.__WC_BACK();
    press('[data-level="3"]');
    press('[data-act=start]');
    for(let count=0;count<300&&!$('.rh-curtain[hidden]');count++)await step();
    check($('.rh-curtain[hidden]')&&starts.length,'乐谱未启动');
    const page=WCBeat.sheet('title',3,0,8);
    const notes=page.notes.flatMap(n=>{
      const code=n.kind==='flick'?(n.hand?'KeyJ':'KeyF'):(n.hand?'KeyK':'KeyD');
      return [[n.at,true,code],[n.end+(n.kind==='lift'?0:.04),false,code]];
    });
    let begin=107+WCBeat.bar+.07+.02+.12, resumed=false;
    for(const [t,on,code] of notes.sort(([x],[y])=>x-y)){
      if(t>1.05&&!resumed){
        clock=begin+1.13;
        window.dispatchEvent(new Event('blur'));
        check($('.rh-prompt span').innerText.includes('长音'),'切出时长音中断');
        const before=starts.length;
        clock=200;
        window.__WC_BACK();await step();
        check(Math.abs(starts[before][1]-1.25)<.001,'暂停后校音值重复应用');
        check($('.rh-keys .rejoin'),'没有长音接续提示');
        key('KeyK');
        begin=200+WCBeat.bar+.07+.02-1.13;
        resumed=true;
      }
      clock=begin+t;
      key(code,on);
    }
    clock=begin+page.duration+.5;
    await step();await step();
    check($('.rh-rank')?.innerText==='AP','继续后错拍');
    check(read().r.pending?.level===3&&state.cash===WCBeat.ceiling(page),'交机前结算');
    return state.cash;
  }finally{
    if(ctx){delete ctx.currentTime;delete ctx.outputLatency;}
    WCAudio.beatBus=original;
    AudioBufferSourceNode.prototype.start=launch;
  }
}
