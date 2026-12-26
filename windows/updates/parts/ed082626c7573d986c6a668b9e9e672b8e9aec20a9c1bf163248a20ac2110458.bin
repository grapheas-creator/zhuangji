/* 两种屏幕共用同一张故事。插画、曲目和难度面板各自排版，不将竖屏等比塞进横屏。 */
window.WCRhythmUI=(()=>{
  'use strict';
  const money=n=>'¥'+n.toLocaleString('zh-CN');
  const paths={
    orders:'M5 4h4m6 0h4a2 2 0 0 1 2 2v14H3V6q0-2 2-2z M9 2h6v5H9zM7 11h10M7 15h6',
    tunes:'M9 17V6l12-3v12M9 10l12-3M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M21 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',
    book:'M12 7C9 4 5 4 2 5v14q5-2 10 1 5-3 10-1V5q-6-1-10 2v13M16 5V2',
    life:'M2 11l10-8 10 8M5 9v12h5v-7h4v7h5V9',
    shelf:'M2 8h20v4H2zM4 12v9h16v-9M12 8v13M12 8Q4 8 5 4T12 8Q20 8 19 4T12 8',
    back:'M16 4l-8 8 8 8',
    next:'M8 5l7 7-7 7',
    adjust:'M3 6h9m5 0h4M3 12h3m5 0h10M3 18h9m5 0h4M12 4h5v4h-5zM6 10h5v4H6zM12 16h5v4h-5z',
    play:'M7 4l12 8L7 20Z',
    done:'M4 13l5 5L20 6',
    clock:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 6v6l4 2',
    replay:'M4 10a8.2 8.2 0 1 1 1 7M4 4v6h6',
    plus:'M5 12h14M12 5v14',
    minus:'M5 12h14',
    film:'M2 4h20v16H2zM6 4v16M18 4v16M2 9h4m-4 6h4m12-6h4m-4 6h4M10 9l5 3-5 3z'
  };
  const icon=id=>`<svg aria-hidden="true" class="rh-icon" viewBox="0 0 24 24" fill="${id==='play'?'currentColor':'none'}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1"><path d="${paths[id]}"/></svg>`;
  const badge=x=>String(x).padStart(2,'0');
  const tabs={orders:'故事',tunes:'曲目',book:'回忆',life:'生活',shelf:'收藏'};
  const divider=`<i class="rh-star">✦</i>`;
  const track=k=>WCBeat.songs[k]?.title||WCAudio.tracks[k];
  // 换歌的章节仍展示旧成绩。原曲和自由演奏保留各自的存档键。
  const originalKey=(job,level)=>job.key+'_'+level;
  const oldKey=(job,level)=>originalKey(job,level)+(level?'_v2':'');
  const replaced=job=>WCBeat.songs[job.song]?.chapter===job.key;
  const key67=(job,level)=>replaced(job)?originalKey(job,level)+'_'+job.song:oldKey(job,level);
  // 01468 仅重排委托曲的后三档。剧情剪辑和自由演奏仍分别记分。
  const revised=(job,level)=>level>0&&!!WCBeat.songs[job.song]?.chapter;
  const key68=(job,level)=>revised(job,level)?
    (replaced(job)?key67(job,level):originalKey(job,level))+'_v3':key67(job,level);
  // 旺财沿用原谱。后三档新增手势，升级后原纪录只读，首场不覆盖。
  const storageKey=(job,level)=>level?
    (replaced(job)?key67(job,level):originalKey(job,level))+'_v4':key68(job,level);
  function difficultyTag(song){
    const label=WCBeat.songDifficulty[song];
    return `<i class="rh-difficulty" data-difficulty="${label}" aria-label="曲目难度 ${label}">${label}</i>`;
  }
  function record(job,level,r){
    const best=r.best[storageKey(job,level)];
    const prior=level&&(r.best[key68(job,level)]||r.best[key67(job,level)]);
    const old=prior||(replaced(job)&&r.best[oldKey(job,level)])||(level&&r.best[originalKey(job,level)]);
    const oldLabel=old?(!prior&&replaced(job)?'旧曲 ':'旧谱 ')+old.grade:'';
    return {best,oldLabel,label:best?'最佳 '+best.grade:oldLabel};
  }
  function shell(tab,body,r,origin){
    const bell=key=>{
      const seen=r.seen?.[key]||0;
      const fresh=key==='book'&&(seen<r.cursor||r.cursor>0&&!r.read?.reopen)||key==='shelf'&&r.freshShelf;
      return fresh?'<em class="rh-dot" aria-label="有新内容"></em>':'';
    };
    return `<div class="rh-bg"></div><div class="rh-pic"></div>
      <div class="rh-head"><button data-act="back" aria-label="返回${tabs[origin]||(tab==='orders'?'标题':'故事')}">${icon('back')}</button>
        <div class="rh-brand"><small>旺财装机店</small><b>节奏物语</b></div>
        <div class="rh-purse"><i>¥</i>${money(state.cash).slice(1)}</div>
        <button data-act="settings" aria-label="节奏设置">${icon('adjust')}</button>
      </div>
      ${body}
      <nav class="rh-nav">${Object.entries(tabs).map(([key,label])=>`<button data-tab="${key}" aria-current="${tab===key?'page':'false'}">${icon(key)}<span>${label}</span>${bell(key)}</button>`).join('')}</nav>`;
  }
  function panel(title,sub,body){
    return `<section class="rh-list"><div class="rh-label"><b>${title}</b><span>${sub}</span></div>
      <div class="rh-scroll">${body}</div></section>`;
  }
  function details(job,r,done){
    const i=job.index,level=!job.extra&&r.pending?r.pending.level:r.level;
    const page=WCBeat.sheet(job.song,level,job.from,job.bars);
    const {label}=record(job,level,r);
    const disc=track(job.song);
    const full=job.key.startsWith('song_');
    const kind=job.extra?'自由演奏':done?'已完成':`第 ${badge(i+1)} 话`;
    const title=full?disc:job.title;
    const arc=r.pending&&!job.extra;
    return `<section class="rh-ticket">
      <div class="rh-order">
        <div class="rh-client"><i>${kind}</i>${divider}<span>${full?'整曲挑战':job.who}</span>
          ${label?`<em>${label}</em>`:''}</div>
        <h2>${title}</h2>
      </div>
      <div class="rh-track">
        <div class="rh-record"><i></i></div>
        <div><strong>${full?'曲目难度':disc}</strong>${difficultyTag(job.song)}
          <small>${icon('clock')}${Math.round(page.duration)} 秒 · ${page.meter} · ${page.bpm} BPM</small>
        </div>
        <div class="rh-max"><small>演奏奖励上限</small><b>${money(WCBeat.ceiling(page))}</b></div>
      </div>
      <div class="rh-modes" role="group" aria-label="演奏难度">${WCBeat.levels.map((m,j)=>`<button data-level="${j}" aria-pressed="${j===level}" ${arc?'disabled':''}><span>${m.name}</span><i>${'◆'.repeat(j+1)}</i></button>`).join('')}</div>
      <div class="rh-actions">
        ${!arc&&!job.extra?`<button class="rh-read" data-act="before">${icon('book')}重温开场</button>`:
          job.extra?`<button class="rh-read" data-tab="tunes">${icon('tunes')}换曲</button>`:''}
        <button class="rh-go" data-act="${arc?'continue':'start'}">${icon('play')}${arc?'继续故事':'开始演奏'}</button>
      </div>
      ${!WCAudio.muted&&WCAudio.levels.music?'':`<button class="rh-audio-alert" data-act="audio">配乐已静音 · 点这里开启</button>`}
    </section>`;
  }
  function row(k,title,sub,act,top,line=''){
    return `<button class="rh-row" ${act}>
      <i class="rh-thumb"><img src="${k==='record'?WCPeople.picture(k):WCRhythmArt.path(k)}" alt="">${top?`<i>${top}</i>`:''}</i>
      <span><b>${title}</b><small>${sub}</small></span><strong>${line}</strong>${icon('next')}</button>`;
  }
  const rowArt={shop:'screw',story:'cpu',cafe:'wire',title:'office',ticket:'light',encore:'light',night:'card',report:'card',
    ...Object.fromEntries(Object.entries(WCBeat.songs).filter(([,s])=>s.art).map(([id,s])=>[id,s.art]))};
  function tuneCover(song,ep,photosSeen){
    if(ep?.cover)return ep.cover;
    const photos={reserve:'butter',paw:'trace',margin:'call',ticket:'record',sheet:'mojie',
      voucher:'chenmo',butter:'cafe',rewind:'dad'};
    if(photosSeen.has(photos[song]))return WCPeople.picture(photos[song]);
    const scenes={title:'wangcai-footage',story:'wangcai-shaken',report:'rhythm/office',menu3:'ama-cups',night:'people-mogu',
      silent:'wangcai-call',dot:'wangcai-tease',bleachers:'officer-liu',drawer:'wangcai-listen',
      lesson:'vlog/fasten',invite:'vlog/setup',encore:'vlog/reveal',dawn:'vlog/power'};
    return scenes[song]?WCAssets.url('assets/'+scenes[song]+'.webp'):WCRhythmArt.path(rowArt[song]);
  }
  function tunes(r,jobs,rank='全部'){
    const unlocked=jobs.slice(0,r.cursor);
    const photosSeen=new Set(WCPeople.unlocked(state.journal));
    const entries=unlocked.filter(({song})=>rank==='全部'||rank===WCBeat.songDifficulty[song]||
      rank==='新曲'&&WCBeat.songs[song].chapter);
    const list=entries.map(({song,index,ep})=>{
      const {best,oldLabel}=record({key:'song_'+song,song},r.level,r);
      const {bar,bpm,meter,genre}=WCBeat.timing(song);
      const duration=bar*WCBeat.songs[song].bars;
      const score=best?best.score.toLocaleString('zh-CN'):oldLabel||'尚未挑战';
      return `<div class="rh-tune">
        <button class="rh-audition" data-listen="${song}" aria-label="试听《${track(song)}》" aria-pressed="false">
          <img loading="lazy" src="${tuneCover(song,ep,photosSeen)}" alt=""><i>${icon('play')}<b></b></i>
        </button>
        <button class="rh-row" data-song="${song}"><span><b>${track(song)}</b>${difficultyTag(song)}
          <small>${genre} · ${meter} · ${bpm} BPM</small>
          <small>${Math.round(duration)} 秒 · ${score}</small></span>
          <strong>${best?.grade||'<i>'+badge(index+1)+'</i>'}</strong>${icon('next')}</button></div>`;
    }).join('');
    const filters=['全部','新曲','简单','适中','较难','挑战'];
    return `<section class="rh-list rh-album">
      <div class="rh-label"><b>自由演奏</b><span>已解锁 ${unlocked.length} / ${jobs.length} 首</span></div>
      <div class="rh-badges">${WCBeat.levels.map((m,i)=>`<button data-level="${i}" aria-pressed="${i===r.level}">${m.name}</button>`).join('')}</div>
      <div class="rh-ranks" role="group" aria-label="按曲目难度筛选">${filters.map(k=>`<button data-rank="${k}" aria-pressed="${rank===k}">${k}</button>`).join('')}</div>
      <div class="rh-sampler"><span>${entries.length} 首</span>
        <button data-act="shuffle" ${entries.length?'':'disabled'}>${icon('tunes')}随机一首</button></div>
      <div class="rh-scroll">${list||empty(rank==='新曲'?'完成第五话，解锁第一首新曲。':unlocked.length?'还没有解锁这个难度的曲子。':'每完成一话，解锁一首整曲。')}</div>
    </section>`;
  }
  const empty=line=>`<div class="rh-empty">${divider}<p>${line}</p><button class="rh-go" data-tab="orders">前往故事</button></div>`;
  function memoryLabel(id,seen){
    if(id==='reopen')return seen?'零元购 · 从失窃到重开':'小店手记 · 开业第一晚';
    if(id==='firstshot')return '小店手记 · 拍短片';
    if(WCCourtyard.order.includes(id))return '茶院 · 第 '+(WCCourtyard.order.indexOf(id)+1)+' 幕';
    if(id.startsWith('chat_'))return '微信 · '+({chat_hanjingli:'韩经理',chat_zhouqin:'周芹'}[id]||'陈默');
    return '小店手记';
  }
  function book(r,jobs,showShorts){
    const open=WCRhythmShorts.unlocked(r,jobs,state);
    const unread=s=>!r.read?.['short_'+s.key];
    const n=open.filter(unread).length;
    const switcher=`<div class="rh-badges rh-catalog">
      <button data-collection="chapters" aria-pressed="${!showShorts}">故事手记</button>
      <button data-collection="shorts" aria-pressed="${showShorts}">街坊番外${n?`<i>${n}</i>`:''}</button></div>`;
    if(showShorts){
      const rows=open.map(item=>{
        const job=jobs.find(j=>j.key===item.after);
        const av=CHAR_AVATAR[item.who]||SPRITES[item.who]?.default;
        const iconArt=av?`<img alt="" src="${av}">`:icon('book');
        return `<button class="rh-entry rh-short" data-short="${item.key}">
          <i>${iconArt}</i><span><b>${item.title}</b>
          <small>${item.figures?'手办合影':'第 '+(job.index+1)+' 话之后'} · ${item.who}</small></span>
          ${unread(item)?'<em>未读</em>':icon('done')}</button>`;
      });
      if(state.journal.completed.seat&&!state.life.catTogether)
        rows.push(`<button class="rh-entry" data-act="figure"><i>${icon('book')}</i><span>
          <b>手办合影</b><small>${WCFriends.together(state)?'让「不是阿妈」用四足或坐姿和旺财同框。':'收集旺财和不是阿妈，解锁合影番外。'}</small>
          </span><em>去看看</em></button>`);
      return panel('街坊番外',`已读 ${open.length-n} / ${WCRhythmShorts.stories.length} 篇`,
        switcher+(rows.join('')||empty('读完第 2 话，就有第一篇番外了。')));
    }
    const items=[], b=state.journal.completed;
    const entry=(t,s,act,k='book',unread=false)=>`<button class="rh-entry${unread?' rh-unread':''}" ${act}>${icon(k)}<span>${t}<small>${s}</small></span>${icon('next')}</button>`;
    for(const job of jobs.slice(0,r.cursor)){
      const {ep,index,key}=job, route=WCRhythmBook.prompt(ep)?.labels[b[key]?.choice];
      const flags=WCBeat.levels.map((m,i)=>{
        const {best,oldLabel}=record(job,i,r);
        return best?m.name+' '+best.grade:oldLabel?m.name+' '+oldLabel:'';
      }).filter(Boolean).join(' · ');
      items.push(`<div class="rh-page-entry">
        <div class="rh-label"><b>${badge(index+1)}　${job.title}</b><span>${job.who}</span></div>
        ${entry('回看剧情',route||(key==='quiet'?'纸条背面，还有一行小字。':ep?.note)||(job.main?.scope==='shadow'?'茶院 · 第 1 幕':'演奏前后的对白'),'data-replay="'+key+'"','book',job.main?.scope&&!r.read?.[job.main.scope])}
        ${entry(track(job.song)+difficultyTag(job.song),flags,'data-repeat="'+key+'"','replay')}
        ${job.letter&&b[job.letter]?entry(WCPeople.find(job.letter).title,'来信 · '+WCPeople.find(job.letter).who,'data-letter="'+job.letter+'"'):''}
        ${WCRhythmBook.extras.filter(x=>x[0]===key&&x[1]!==job.main?.scope).map(([,id,name])=>entry(name,memoryLabel(id,r.read?.[id]),'data-side="'+id+'"',id==='firstshot'?'film':'book',!r.read?.[id])).join('')}
      </div>`);
    }
    if(r.cursor>0){
      const saved=r.serial&&jobs.slice(0,r.cursor).find(job=>r.serial.key?.split?.('/')[0]===job.key);
      const sub=saved?'第 '+(saved.index+1)+' 话 · '+saved.title:'按原来的选择读完前 '+r.cursor+' 话，含手记和来信';
      items.push(entry(saved?'继续连读':'从头连读',sub,'data-serial="resume"','book'));
    }
    const missing=WCRhythmBook.unread(jobs,r);
    const resume=missing.find(x=>x[1]===r.catchup?.key&&r.catchup.chain)||missing[0];
    if(resume)items.push(entry('按顺序补看 · '+resume[2],'还有 '+missing.length+' 段小店手记未读','data-fill="'+resume[1]+'"','book',true));
    if(!items.length)items.push(entry('开门之前','序章','data-side="opening"'));
    if(b.encore)items.push(entry('再来两遍','某菇 · 动画短片','data-act="film"','film'));
    if(b.mini)items.push(entry('盒子里的墨桀','某菇 · 手办铺初见','data-letter="mini"'));
    return panel('小店手记',r.cursor+' / '+jobs.length+' 话',switcher+items.reverse().join(''));
  }
  function shelf(r,jobs){
    const b=state.journal,known=!!state.story.done.g5,gram=__GRAMO.G();
    const bonus=WCCourtyard.photos(r),titles={...WCPeople.photos,...bonus};
    const photos=[...WCPeople.unlocked(b),...Object.keys(bonus)];
    const total=Object.keys(WCPeople.photos).length+Object.keys(WCCourtyard.cards).length;
    const figures=Object.keys(WCRhythmLife.figurePrices);
    const owned=figures.filter(k=>state.life.figures?.[k]===true).length;
    const missing=WCRhythmBook.unread(jobs,r).find(([,id])=>WCCourtyard.cards[id]);
    const next=jobs.slice(r.cursor).find(j=>WCRhythmBook.extras.some(([k,id])=>k===j.key&&WCCourtyard.cards[id])||
      [j.ep,WCPeople.find(j.letter)].some(ep=>ep&&WCPeople.photoKeys(ep).length));
    const target=missing?'在「回忆」里补看《'+missing[2]+'》，收下这张纪念照。':next?'完成第 '+(next.index+1)+' 话，收下下一张纪念照。':
      !b.completed.mini?'去某菇的手办铺，听她说说那个小盒子。':
      !b.completed.quartet?'集齐墨桀的四款手办，留下一张合照。':'相册已经集齐。';
    return panel('我的收藏',photos.length+' / '+total+' 张纪念照',`
      <div class="rh-collect">
        <button data-act="figure" ${known?'':'disabled'}><img src="${WCPeople.picture('mogu')}" alt=""><span><b>手办铺</b><small>${known?'已收藏 '+owned+' / '+figures.length:'完成第 7 话后开放'}</small></span></button>
        <button data-act="player" ${gram.intro?'':'disabled'}><img src="${WCAssets.url('assets/gramo.webp')}" alt=""><span><b>留声机</b><small>${gram.intro?'唱片 '+__GRAMO.owned().length+' / 2':'首次过关后开放'}</small></span></button>
      </div>
      ${b.completed.encore?row('record','再来两遍','某菇 · 动画短片','data-act="film"',''):''}
      ${Object.entries(__GRAMO.DISCS).filter(([k])=>gram.phone||gram.own[k]).map(([k,x])=>`<button class="rh-disc" data-disc="${k}" ${gram.own[k]?'disabled':''}>${icon('tunes')}<span>${x.name}</span><b>${gram.own[k]?'已收入':money(WCRhythmLife.discPrices[k])}</b></button>`).join('')}
      <div class="rh-label"><b>纪念照</b><span>跟着故事收集</span></div>
      <p class="rh-goal">${icon(photos.length===total?'done':'book')}${target}</p>
      <div class="rh-photos">${photos.map(k=>`<button data-photo="${k}"><img alt="" loading="lazy" src="${WCPeople.picture(k)}"><span>${titles[k]}</span></button>`).join('')}</div>`);
  }
  function settings(r){
    const off=r.offset;
    return panel('演奏设置','独立自动存档',`
      <div class="rh-options"><b>操作方式</b>
        <p>轻点左轨或右轨，电脑按 D 或 K。旺财档两边都算，也可以按空格。长音按住到尾，金线双押同时点两边。</p>
        <p><b>↑ 上甩</b>　从墨桀档开始。按下后立刻向上划，电脑左轨按 F，右轨按 J。</p>
        <p><b>◇ 松手</b>　从某菇档开始。紫色长音的头尾都计时，按住到空心菱形抵达时松开。</p>
        <p><b>↗ 滑轨</b>　486 档专属。按住箭头，沿斜线滑到另一边，停到尾拍。电脑按住起点键，再按另一轨的键接尾拍。</p>
        <p>每拍越准、连击越长，报酬越高。四档都能看到全部剧情。演奏前可以在故事页更换难度。</p>
        <p>曲目难度按整首歌的节奏、乐句变化和时长分为简单、适中、较难、挑战。菱形表示演奏档位，换档只改变谱面、判定和报酬。</p>
        <p>连续空按会中断连击，空按太多无法过关。标有「旧谱」的成绩保留在原档里，新谱单独记分。</p>
        <label>落下速度</label><div class="rh-badges">${[.8,1,1.2,1.4].map(v=>`<button data-speed="${v}" aria-pressed="${r.speed===v}">${v}×</button>`).join('')}</div>
        <label>音画校准</label><div class="rh-shift"><button data-offset="-10" aria-label="提前 10 毫秒">${icon('minus')}</button>
          <button data-offset="0" title="恢复默认">${off>0?'+':''}${off} ms</button>
          <button data-offset="10" aria-label="延后 10 毫秒">${icon('plus')}</button>
          <button data-act="calibrate">跟拍校准</button></div>
        <p>听到的音乐比亮线慢就加，快就减。按中间归零。</p>
        <button data-act="mute" class="rh-toggle">${WCAudio.muted?'恢复声音':'全部静音'}</button>
        ${Object.entries({music:'音乐',sfx:'音效',voice:'语音'}).map(([k,v])=>`<label class="rh-volume">${v}<input data-volume="${k}" type="range" min="0" max="100" value="${Math.round(100*WCAudio.levels[k])}"></label>`).join('')}
        <p>音量与经营模式共用。进度、收入和收藏分开保存。</p>
        <button data-act="title" class="rh-toggle">回到标题</button>
      </div>`);
  }
  function result(job,r,score,best,extra){
    const {total,pass,perfect,good,ok,miss,streak,base,bonus,pay}=score;
    const end=pass?(perfect===total&&score.score===1e6?'全拍完美':score.best===total?'全连达成':'演奏完成'):'再试一次';
    return `<div class="rh-bg"></div><div class="rh-pic"></div>
      <section class="rh-ticket rh-result">
        <div class="rh-order"><div class="rh-client"><i>${WCBeat.levels[r.level].name}</i>${divider}${track(job.song)}${difficultyTag(job.song)}</div>
          <h2>${end}</h2><div class="rh-rank">${score.grade}</div>
        </div>
        <div class="rh-mark"><strong>${score.score.toLocaleString('zh-CN')}</strong>
          <em>${best?'新纪录':'最高连击　'+score.best}</em></div>
        <div class="rh-totals">${[['完美',perfect],['很棒',good],['接住',ok],['错过',miss]].map(([k,n])=>`<span>${k}<b>${n}</b></span>`).join('')}</div>
        ${pass?`<div class="rh-bill"><small>完成 ${money(base)}　准度 ${money(bonus)}　连击 ${money(streak)}</small>
          <div><b>已到账</b><strong>+${money(pay)}</strong></div></div>`:
          `<p>重试不扣钱。</p>`}
        <div class="rh-actions">
          ${pass&&!extra?`<button class="rh-go" data-act="continue">${icon('done')}看后续剧情</button>`:
            `<button class="rh-read" data-act="return">返回</button><button class="rh-go" data-act="again">${icon('replay')}再来一次</button>`}
        </div>
      </section>`;
  }
  function choose(ep){
    const {question,labels}=WCRhythmBook.prompt(ep);
    return `<div class="rh-bg"></div><div class="rh-pic"></div><section class="rh-ticket rh-choice">
      <span>${ep.who}　·　${ep.title}</span><h2>${question}</h2>
      ${labels.map((label,i)=>`<button data-choice="${i}">${label}${icon('next')}</button>`).join('')}
      <button class="rh-later" data-act="later">等会儿再选</button>
    </section>`;
  }
  const life=()=>WCRhythmLife.render(state,panel,money);
  return {shell,details,tunes,book,life,shelf,settings,result,choose,storageKey,rowArt,icon};
})();
