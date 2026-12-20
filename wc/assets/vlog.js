/* B 站装机短片。使用启动时已校验的插画，不调用摄像头、录像或联网投稿。 */
window.WCVideoPost=(()=>{
  'use strict';
  const art=id=>WCAssets.url('assets/vlog/'+id+'.webp');

  // 拍摄只用游戏日和本存档的种子。回看、读档和开关弹窗不会重抽播放量。
  const count=n=>Number.isSafeInteger(+n)&&n>0?+n:0;
  const orderBonus=fans=>Math.min(3,Math.floor(count(fans)/1000));
  const daysLeft=game=>Math.max(0,2-(game.day-count(game.story.flags.lastVideoDay)));

  function publish(game){
    if(daysLeft(game))return null;
    const flags=game.story.flags,fans=count(game.fans);
    const rand=rngFrom(hash('video:'+(game.seed||0)+':'+game.day));
    // 老观众让起步容易些，连续更新有一点优势。多数视频平平，偶尔上推荐。
    const recent=flags.lastVideoDay&&game.day-flags.lastVideoDay<=4;
    const base=950+140*Math.sqrt(fans)+(recent?800:0);
    const hot=rand()<.07;
    const views=Math.round(base*(hot?3+rand()*4:.12+1.5*rand()**1.6));
    const rep=Math.max(1,Math.min(5,Number(game.rep?.score)||3));
    const gain=Math.round(views*(.009+.013*rand())*(1+(rep-3)*.12));
    game.fans=fans+gain;
    flags.lastVideoDay=game.day;
    game.latestVideo={views,gain,hot,updated:game.day};
    return game.latestVideo;
  }

  // 只在游戏翻日时结算。旧档没有本条视频的统计，不补算历史播放量。
  function nextDay(game){
    const post=game.latestVideo;
    const age=game.day-game.story.flags.lastVideoDay;
    if(!post||typeof post!=='object'||post.updated>=game.day||!(age>0))return 0;
    post.updated=game.day;
    const rand=rngFrom(hash('audience:'+(game.seed||0)+':'+game.day));
    const fans=count(game.fans);
    let change=0;
    if(age===1){
      const tail=.2+.65*rand();
      change=Math.round(count(post.gain)*tail);
      post.views=count(post.views)+Math.round(count(post.views)*tail);
      post.gain=count(post.gain)+change;
    }else if(age>7&&rand()<.35){
      // 停更一周后偶尔有人取关。小号也可能连着几天都不掉粉。
      change=-Math.floor(Math.min(fans,10000)*.0008*rand()+rand());
    }
    game.fans=fans+change;
    return change;
  }

  function card(game,{first=false,published=false}={}){
    const fans=count(game.fans),post=game.latestVideo,days=daysLeft(game);
    const replay=!published&&(game.story.flags.lastVideoDay||fans>0);
    const gain=count(post?.gain);
    const hint=days===2?'今天的素材用完了，后天再拍。':days?'明天就能再拍一条了。':
      post&&game.day-game.story.flags.lastVideoDay>=7?'一周没更新了，再不发可能会有人取关。':'今天的装机素材够剪一条了。';
    const report=post?`${post.hot?'上了推荐':published?'这条视频':'上条视频'} · ${count(post.views).toLocaleString('zh-CN')} 次播放${published?'':' · 涨粉 '+gain}`:'';
    if(first)return `<div class="post-card first-film">
      <img alt="" src="${art('setup')}">
      <b>拍下开机那一刻，发到 B 站</b>
      <p>每两天能拍一条。发出去就能看到播放量和新关注。</p>
      <p class="post-hint">下次点「电脑」里的「B站」，或去「生活」里找「拍条视频」。</p>
    </div>`;
    return `<div class="post-card">
      <img alt="" src="${art(published?'reveal':'setup')}" class="${published?'published':''}">
      <div class="post-stats">粉丝 <b>${fans.toLocaleString('zh-CN')}</b>${published?`<strong>+${gain}</strong>`:''}
        ${replay?'<button type="button" id="postReplay">回看拍摄剧情</button>':''}
      </div>
      ${report?`<p class="post-reach">${report}</p>`:''}
      <p class="post-hint">${published?'明早再看看，说不定还有人关注。':hint}</p>
    </div>`;
  }

  // 两个镜头里的风扇共用叶片轮廓。叶轮绕轴加速，机箱和光源保持静止。
  function fan(id){
    const blades=Array.from({length:8},(_,i)=>`<use href="#blade-${id}" transform="rotate(${i*45})"/>`).join('');
    return `<div class="post-fan">
      <svg aria-hidden="true" viewBox="-100 -100 200 200">
        <defs>
          <linearGradient id="blade-light-${id}" x2=".86" y2=".43">
            <stop stop-color="#ffe7ec"/><stop offset=".32" stop-color="#9592bc"/>
            <stop offset=".83" stop-color="#5f5379"/><stop offset="1" stop-color="#322d45"/>
          </linearGradient>
          <path id="blade-${id}" d="M-9-30Q-6-61-22-90Q-25-99-3-99C27-99 46-86 28-21Z"
            fill="url(#blade-light-${id})" stroke="#ffd9f4" stroke-width=".48"/>
        </defs>
        <circle r="100" fill="#352d49"/>${blades}
      </svg>
    </div>`;
  }

  // 陈默回看的两秒和成片里的叶轮使用同一个轴心。
  function showFan(scene,visible){
    const layer=scene.querySelector('.post-shots');
    if(!visible){layer?.remove();return;}
    if(layer)return;
    scene.querySelector('.scene-light').insertAdjacentHTML('beforebegin',
      `<div class="post-shots" aria-hidden="true"><div class="post-shot post-power">
        <img src="${art('power')}">${fan('story')}
      </div></div>`);
  }

  function play(replayHost,onFinish){
    const mask=document.getElementById('mask');
    if(!Element.prototype.animate||!HTMLImageElement.prototype.decode||(!replayHost&&document.hidden)||document.getElementById('postFilm')){onFinish?.();return;}
    const result=replayHost||mask.querySelector('.modal');
    const confirm=document.getElementById('mYes'),disabled=confirm.disabled;
    const film=document.createElement('div');
    film.id='postFilm';
    film.innerHTML=`<div class="post-shots" aria-hidden="true">
      <div class="post-shot post-setup"><img src="${art('setup')}"><i class="glint"></i></div>
      <div class="post-shot post-fasten"><img src="${art('fasten')}"><i class="glint"></i></div>
      <div class="post-shot post-power"><img src="${art('power')}">${fan('power')}</div>
      <div class="post-shot post-reveal"><img src="${art('reveal')}">${fan('reveal')}<i class="glint"></i></div>
    </div>
    <div class="post-flash"></div>
    <div class="post-focus"><i></i><i></i><i></i><i></i></div>
    <div class="post-rec"><i></i>REC <span>00:00</span></div>
    <button type="button" id="postSkip" aria-label="跳过拍摄过场">跳过
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m3 3 5 5-5 5m6-10 5 5-5 5"/></svg>
    </button>
    <div class="post-timeline"><i></i><i></i><i></i></div>`;

    const get=s=>film.querySelector(s);
    const shots=Array.from(film.querySelectorAll('.post-shot'));
    const cut=1290,power=1930,reveal=2770,finish=4280;
    const tracks=[];
    let clock,watchdog,tick,boot,booted=false,closed=false;
    let paused=document.hidden,away=false,finished=false;
    function stopTimers(){
      clearTimeout(watchdog);clearTimeout(boot);clearInterval(tick);
      if(booted)WCAudio.fx.stop('boot');
    }
    function arm(){
      if(paused||closed)return;
      if(!clock){watchdog=setTimeout(end,1000);return;}
      const elapsed=clock.currentTime||0;
      watchdog=setTimeout(end,finish-elapsed+400);
      tick=setInterval(()=>{get('.post-rec span').textContent='00:0'+Math.floor(clock.currentTime/1000);},250);
      if(!booted)boot=setTimeout(()=>{booted=true;WCAudio.fx.boot();},Math.max(0,power-elapsed));
    }
    function visibility(e){
      // 经营结算已经入账，可直接收起。故事的下一句只能由播完或主动跳过触发。
      if(!replayHost){end();return;}
      if(e.type==='pagehide')away=true;
      if(e.type==='pageshow')away=false;
      const hidden=away||document.hidden;
      if(hidden===paused)return;
      paused=hidden;
      if(paused){
        stopTimers();
        for(const track of tracks)if(track.playState!=='finished')track.pause();
      }else if(finished)end();
      else{
        for(const track of tracks)if(track.playState==='paused')track.play();
        arm();
      }
    }
    function end(){
      if(closed)return;
      if(paused){finished=true;return;}
      closed=true;
      stopTimers();
      result.inert=false;
      confirm.disabled=disabled;
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('pagehide',visibility);
      window.removeEventListener('pageshow',visibility);
      film.remove();
      onFinish?.();
    }
    get('#postSkip').onclick=end;
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',visibility);
    if(replayHost)window.addEventListener('pageshow',visibility);
    result.inert=true;
    confirm.disabled=true;
    // 确认框刚切换到结算框时，不让遮罩的淡入透出店铺。
    mask.getAnimations?.().find(a=>a.animationName==='maskIn')?.finish();
    if(replayHost){
      film.classList.add('post-replay');
      document.body.append(film);
    }else mask.prepend(film);
    // 解码或动画回调超时仍可继续，切回前台再计时。
    arm();
    Promise.all(shots.map(async s=>s.firstChild.decode())).then(()=>{
      if(closed)return;
      clearTimeout(watchdog);
      // 短片始终播放。系统要求减少动态效果时使用固定机位、柔和切镜。
      const steady=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const animate=(el,frames,delay,duration,easing='linear')=>{
        const track=el.animate(frames,{delay,duration,easing,fill:'both'});
        tracks.push(track);
        if(paused)track.pause();
        return track;
      };
      const ease='cubic-bezier(.19,.73,.31,1)';
      function camera(el,start,length,from,to){
        if(start)animate(el,[{opacity:0},{opacity:1}],start,steady?210:95);
        if(!steady)animate(el,[{transform:from},{transform:to}],start,length,ease);
      }
      camera(shots[0],0,cut+120,'scale(1.09)','scale(1)');
      camera(shots[1],cut,power-cut,'scale(1.17)','scale(1.04)');
      camera(shots[2],power,reveal-power,'scale(1.04)','scale(1)');
      camera(shots[3],reveal,finish-reveal,'scale(1.22)','scale(1)');
      // 工具离开后才点亮风扇。切到全景时沿用接近稳定的转速。
      animate(get('.post-power svg'),[{transform:'rotate(0turn)'},{transform:steady?'rotate(.5turn)':'rotate(2turn)'}],
        power,reveal-power,'cubic-bezier(.55,0,.9,.8)');
      animate(get('.post-reveal svg'),[{transform:'rotate(0turn)'},{transform:steady?'rotate(1turn)':'rotate(6turn)'}],
        reveal,finish-reveal);
      if(steady)film.querySelectorAll('.glint').forEach(el=>el.hidden=true);
      else{
        animate(get('.post-focus'),[{opacity:0,transform:'scale(1.3)'},{opacity:1,transform:'scale(1)',offset:.46},
          {opacity:1,offset:.75},{opacity:0,transform:'scale(1)'}],60,870,ease);
        film.querySelectorAll('.glint').forEach((star,i)=>{
          animate(star,[{transform:'scale(0) rotate(-35deg)'},{transform:'scale(1) rotate(0deg)'},
            {transform:'scale(0) rotate(35deg)'}],[445,power-320,reveal+390][i],530);
        });
        animate(get('.post-flash'),[{opacity:0},{opacity:.92},{opacity:0}],reveal-115,250);
      }
      const at=[0,cut,reveal,finish];
      film.querySelectorAll('.post-timeline i').forEach((bar,i)=>{
        animate(bar,[{transform:'scaleX(0)'},{transform:'scaleX(1)'}],at[i],at[i+1]-at[i]);
      });
      clock=animate(film,[{opacity:1},{opacity:0}],finish-245,245);
      clock.onfinish=end;
      arm();
    }).catch(end);
  }
  return {card,play,orderBonus,showFan,daysLeft,publish,nextDay};
})();
