// 人物来信、旧信与照片只读取当前存档。相片只存 key，不存图片或这次启动的 blob URL。
window.PeopleBook=(()=>{
  'use strict';
  const {people,status,photos,picture,photoKeys,unlocked}=WCPeople;
  const face=p=>CHAR_AVATAR[p.who]||window.CHAT_ACTORS?.[p.who]?.av;
  const portrait=p=>`<i class="friend-face face-${p.key}"><img alt="" src="${face(p)}"></i>`;
  const dot='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="m3 7 9 6 9-6"/></svg>';
  function strip(mail){
    if(!mail.length)return '';
    const first=mail[0];
    return `<button class="people-letter" data-people>${dot}<span>${mail.length>1?
      '人物来信 · '+mail.length+' 封':first.person.who+' · '+first.ep.title}</span><b>拆信 ›</b></button>`;
  }
  const thumb=id=>`<button class="friend-thumb" data-photo="${id}" aria-label="看照片，${photos[id]}">
    <img alt="" src="${picture(id)}" loading="lazy"><span>${photos[id]}</span></button>`;
  function vrJob(s,available){
    if(s.journal.pending?.id==='quiet')return '<button class="friend-figure" data-letter="quiet">自用机 · 继续刚才的故事　›</button>';
    const job=s.jobs.find(j=>j.visit==='quiet'&&['open','taken'].includes(j.status));
    if(job)return `<button class="friend-figure" data-working="${job.id}">自用机 · 去工作台　›</button>`;
    if(available)return '<button class="friend-figure" data-letter="quiet">自用机委托 · VRChat　›</button>';
    if(s.journal.completed.quiet)return '<button class="friend-figure" data-memory="quiet">重温 · 今晚不开飞机　›</button>';
    return '';
  }
  function page(s,text,vrAvailable){
    const b=s.journal,all=unlocked(b);
    // 有信的人排前面。没见过某菇前，连她的名字和头像都先收好。
    const rank=x=>x.pending?2:Number(x.available||x.person.key==='mojie'&&(vrAvailable||b.pending?.id==='quiet'));
    const rows=people.map(p=>status(s,p)).sort((a,b)=>rank(b)-rank(a));
    const received=rows.reduce((n,x)=>n+x.count,0);
    return `<div class="friend-head"><div><b>柜台边的故事</b>
      <small>信会一直留着，想看的时候再拆。</small></div>
      <span>${received} / ${WCPeople.chapters.length}</span></div>`+
      rows.map(({person:p,ep,job,pending,available,count,locked})=>{
        const stamps=p.chapters.map((e,i)=>`<i class="${i<count?'read':(available||job||pending)&&i===count?'ready':''}"></i>`).join('');
        const desc=locked?'还没见过的客人':pending?'继续刚才的故事':job?text(job.name):
          available?ep.title:ep?(count?'等下次见面':'还没有来信'):'已读完 · '+p.title;
        const tag=job?'去工作台':pending?'继续':available?'拆信':'';
        const action=job?`data-working="${text(job.id)}"`:tag?`data-letter="${ep.key}"`:'';
        const el=tag?'button':'div';
        const notes=p.chapters.slice(0,count);
        const album=notes.flatMap(photoKeys);
        return `<section class="friend-card${tag?' available':''}">
          <${el} class="friend-link" ${action}>
            ${locked?'<i class="friend-face">?</i>':portrait(p)}
            <span><b>${locked?'未署名':p.who}</b><small>${desc}</small></span>
            <span>${tag?`<strong>${tag} ›</strong>`:''}<span class="friend-stamps" aria-label="已读 ${count} 段">${stamps}</span></span>
          </${el}>
          ${count?`<details class="friend-files">
            <summary>重温剧情<span>${album.length?album.length+' 张照片':count+' 段'}</span></summary>
            ${notes.map(c=>{
              const r=b.completed[c.key];
              return `<button data-memory="${c.key}" class="friend-memory">
                <span>${c.title}${c.routes?.[r.choice]?`<small>那天选了「${c.routes[r.choice].label}」</small>`:''}</span>
                <small>${text(r.date?.slice(5))}　›</small></button>`;
            }).join('')}
            ${album.length?`<div class="friend-photos">${album.map(thumb).join('')}</div>`:''}
          </details>`:''}
          ${p.key==='mojie'?vrJob(s,vrAvailable):''}
          ${p.key==='mogu'&&!locked&&b.completed.mini?'<button class="friend-figure" data-memory="mini">重温 · 盒子里的墨桀　›</button>':''}
          ${p.key==='mogu'&&b.completed.encore?`<button class="friend-reel" data-encore>
            <img src="${picture('record')}" alt=""><span><b>再来两遍</b><small>重看短片 · 00:13</small></span>
            <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="none" stroke="currentColor"/><path d="M13 10L22 16L13 22Z" fill="currentColor"/></svg>
          </button>`:''}
        </section>`;
      }).join('')+`<div class="book-label">我的照片<small>${all.length} / ${Object.keys(photos).length}</small></div>
      ${all.length?`<small>轻触看原图，也可以换成店里电脑的桌面。</small><div class="friend-photos">${all.map(thumb).join('')}</div>`:
      '<p class="book-empty">故事里的照片会收到这里。</p>'}`;
  }

  function bind(root,s){
    for(const btn of root.querySelectorAll('[data-photo]'))btn.onclick=()=>view(s,btn.dataset.photo);
  }
  function view(s,id,extra={}){
    const all=[...unlocked(s.journal),...Object.keys(extra)],titles={...photos,...extra};
    let idx=all.indexOf(id);
    if(idx<0||s!==state||document.getElementById('photoView'))return;
    const el=document.createElement('div');
    el.id='photoView';
    el.setAttribute('role','dialog');
    el.setAttribute('aria-modal','true');
    el.innerHTML=`<button class="photo-back">‹ 返回</button>
      <button class="photo-full" aria-label="查看全图"><img alt=""></button>
      <div class="photo-actions">
        <div><button data-move="-1" aria-label="上一张">‹</button><b></b><button data-move="1" aria-label="下一张">›</button></div>
        <button class="photo-use"></button>
      </div>`;
    const use=el.querySelector('.photo-use'),img=el.querySelector('img');
    const render=()=>{
      const key=all[idx];
      img.src=picture(key);
      img.alt=titles[key];
      el.querySelector('b').textContent=titles[key]+'　'+(idx+1)+' / '+all.length;
      use.textContent=s.journal.wallpaper===key?'恢复默认桌面':'设为店内电脑桌面';
    };
    const move=n=>{idx=(idx+n+all.length)%all.length;render();};
    el.querySelector('.photo-back').onclick=()=>el.remove();
    for(const btn of el.querySelectorAll('[data-move]')){
      btn.hidden=all.length===1;
      btn.onclick=()=>move(Number(btn.dataset.move));
    }
    let start=null;
    el.addEventListener('touchstart',e=>{start=e.touches[0]?.clientX;},{passive:true});
    el.addEventListener('touchend',e=>{
      if(start!=null){
        const dx=e.changedTouches[0].clientX-start;
        if(Math.abs(dx)>42)move(dx<0?1:-1);
      }
      start=null;
    },{passive:true});
    el.querySelector('.photo-full').onclick=()=>el.classList.toggle('immersive');
    if(window.WCRhythm?.active)use.hidden=true;
    use.onclick=()=>{
      if(s!==state||!el.isConnected||window.WCRhythm?.active)return;
      const key=all[idx],b=s.journal;
      if(b.wallpaper===key)delete b.wallpaper;
      else b.wallpaper=key;
      save();render();
      toast(b.wallpaper?'已设为店内电脑桌面':'已恢复默认桌面');
    };
    render();document.body.appendChild(el);
  }
  function reward(ep){
    const keys=photoKeys(ep);
    const figure=window.WCFigure?.releaseNote(state,ep.key);
    const note=ep.key==='encore'?'店内配乐收录了《散场以后》。在「记录 → 人物 → 某菇」可以重看短片《再来两遍》。':figure||'';
    modal('照片已收好',`<div class="friend-kept"><div class="friend-photos">${keys.map(thumb).join('')}</div>
      <p>${note}在「记录 · 人物」里可以重温剧情、换电脑桌面。</p></div>`);
    bind(document.getElementById('mBody'),state);
    document.getElementById('mNo').style.display='none';
    document.getElementById('mYes').textContent='回店里';
  }
  return {strip,page,bind,reward,view};
})();
