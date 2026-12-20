/* 剧情与聊天只共享当前连续场次的阅读模式。计时归当前镜头所有，
   由正文显示完毕的回调启动，绝不模拟点击屏幕或操作对话框。 */
window.StoryReader=(()=>{
  'use strict';
  let enabled=false,current=null;
  function stop(){
    if(!enabled)return false;
    enabled=false;
    current?.refresh();
    return true;
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);

  function attach(root,toolbar,advance,onModeChange){
    const button=document.createElement('button');
    button.type='button';
    button.className='story-auto';
    button.setAttribute('aria-label','自动阅读');
    button.innerHTML=`<svg viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="8.4" fill="none" stroke="currentColor" stroke-opacity=".32" stroke-width="1.6"/>
      <circle class="reading-time" cx="10" cy="10" r="8.4" fill="none" stroke="currentColor"
        stroke-width="1.6" stroke-dasharray="52.78" stroke-dashoffset="52.78" transform="rotate(-90 10 10)"/>
      <path class="read-play" fill="currentColor" d="M8 5.7L14 10L8 14.3Z"/>
      <path class="read-pause" fill="currentColor" d="M6.9 6.4H9V13.6H6.9ZM11 6.4H13.1V13.6H11Z"/>
    </svg><span></span>`;
    const progress=button.querySelector('.reading-time');
    const label=button.querySelector('span');
    let timer=0,animation=null,delay=0,epoch=0,speech=null;
    function clear(){
      epoch++;
      clearTimeout(timer);
      animation?.cancel();
      animation=null;
    }
    function schedule(){
      clear();
      if(!enabled||!delay||current!==session)return;
      const ticket=epoch;
      const finish=()=>{
        if(ticket!==epoch||!enabled||current!==session)return;
        if(!root.isConnected||document.hidden||
          document.querySelector('#mask.on,#smask.on,#diffPick,#storyPop,#dayOverlay,#setSheet,#tbMask.on')){
          stop();
          return;
        }
        reset();
        advance();
      };
      // 字幕阅读和配音同时计时。实际语音结束前不翻页，暂停、回看会使旧回调失效。
      timer=setTimeout(()=>{
        if(!speech?.pending){finish();return;}
        speech.done.then(complete=>{
          if(ticket===epoch)timer=setTimeout(finish,complete?160:0);
        });
      },delay);
      if(!reducedMotion()&&progress.animate){
        const duration=Math.max(delay,speech?.pending?speech.endAt-performance.now():0);
        animation=progress.animate([{strokeDashoffset:'52.78'},{strokeDashoffset:'0'}],
          {duration,fill:'forwards'});
      }
    }
    function refresh(){
      button.setAttribute('aria-pressed',String(enabled));
      label.textContent=enabled?'自动中':'自动阅读';
      onModeChange();
      schedule();
    }
    function reset(){
      clear();
      delay=0;
      speech?.stop();
      speech=null;
    }
    function speak(scope,who,text){
      reset();
      speech=WCAudio.speak(scope,who,text);
      if(speech)speech.endAt=performance.now()+speech.ms;
    }
    function wait(text,typed=false,pages=1){
      // 保留正常打字速度。聊天气泡和关闭动效时一次显示全文，额外留出阅读时间。
      const chars=Array.from(text.replace(/\s/g,'')).length;
      const pauses=(text.match(/[。？！…，]/g)||[]).length;
      const reading=(chars*(typed?42:91)+pauses*105)/pages;
      delay=Math.max(1450,Math.min(8300,Math.round(810+reading)));
      schedule();
    }
    function close(){
      reset();
      if(current===session)current=null;
      button.disabled=true;
      button.onclick=null;
      root.removeEventListener('touchmove',stop);
      root.removeEventListener('wheel',stop);
    }
    const session=current={refresh,speak,wait,reset,close};
    button.onclick=event=>{
      event.stopPropagation();
      if(current!==session||document.hidden)return;
      enabled=!enabled;
      refresh();
    };
    root.addEventListener('touchmove',stop,{passive:true});
    root.addEventListener('wheel',stop,{passive:true});
    toolbar.appendChild(button);
    refresh();
    return session;
  }
  return {attach,stop,get enabled(){return enabled;}};
})();
