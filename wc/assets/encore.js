/* 《再来两遍》只占用当前剧情的舞台。短片本身不写档、不发奖。 */
window.WCEncore=(()=>{
  'use strict';
  function play(root,{finish,fallback,only}){
    const src=WCAssets.url('assets/encore.mp4');
    const video=document.createElement('video');
    if(!src||!video.canPlayType('video/mp4; codecs="avc1.640020"'))return false;
    const box=document.createElement('div');
    box.className='encore-cinema';
    box.innerHTML=`<button type="button" class="encore-toggle" aria-label="暂停短片">
      <span><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path fill="currentColor" d="M4 2L16 9L4 16Z"/></svg>继续播放</span>
      </button><button type="button" class="encore-leave">${only?'返回':'跳过'}</button>`;
    video.muted=true;
    video.playsInline=true;
    video.disablePictureInPicture=true;
    video.preload='auto';
    video.setAttribute('aria-label','再来两遍');
    box.prepend(video);
    const key=box.querySelector('.encore-toggle'),exit=box.querySelector('.encore-leave');
    const previous=root.dataset.music;
    let done=false,paused=false,ready=false,mix,timer;
    function end(broken=false){
      if(done)return;
      done=true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('pagehide',pause);
      const time=video.currentTime;
      mix?.stop();
      mix=null;
      video.pause();
      video.removeAttribute('src');
      video.load();
      if(broken){
        root.dataset.music=previous||'';
        root.classList.remove('in-film');
        box.remove();
        WCAudio.checkScene();
        fallback(time);
      }else finish();
    }
    function watch(){
      clearTimeout(timer);
      if(!done&&!paused)timer=setTimeout(()=>end(true),5000);
    }
    function pause(){
      if(done||paused)return;
      paused=true;
      clearTimeout(timer);
      video.pause();
      mix?.stop();
      box.classList.add('paused');
      key.setAttribute('aria-label','继续播放');
    }
    function hide(){if(document.hidden)pause();}
    function resume(){
      if(done||document.hidden)return;
      paused=false;
      box.classList.remove('paused');
      key.setAttribute('aria-label','暂停短片');
      watch();
      if(!ready)return;
      video.play().catch(error=>{
        if(done||paused)return;
        if(error.name==='NotAllowedError'||error.name==='AbortError')pause();
        else end(true);
      });
    }
    function sync(){
      if(done||paused||video.paused||video.readyState<3)return;
      mix?.sync(video.currentTime);
      watch();
    }
    video.onplaying=video.ontimeupdate=sync;
    video.onwaiting=video.onseeking=()=>mix?.stop();
    video.onpause=()=>{if(!video.ended)pause();};
    video.onended=()=>end();
    video.onerror=()=>end(true);
    box.onclick=e=>e.stopPropagation();
    key.onclick=()=>{if(paused)resume();else if(video.currentTime>.25)pause();};
    exit.onclick=()=>end();
    root.classList.add('in-film');
    root.appendChild(box);
    root.dataset.music='film';
    WCAudio.checkScene();
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',pause);
    hide();
    watch();
    video.src=src;
    WCAudio.filmMix().then(audio=>{
      if(done)return;
      mix=audio;
      ready=true;
      if(!paused)resume();
    }).catch(()=>end(true));
    return true;
  }
  return {play};
})();
