// 成长簿。工单负责结款，手账记录成绩和下一段对话。翻看旧故事不会再动钱或库存。
window.WCJournal=(()=>{
  'use strict';
  const {episodes,scene}=WCScreening;
  const epByKey=key=>episodes.find(e=>e.key===key)||WCPeople.find(key);
  const week=s=>1+Math.floor((WCEconomy.operatingDay(s)-1)/7);
  const enabled=s=>!!(s?.story?.flags?.reopen&&!s.story.flags.arcStep&&WCEconomy.operatingDay(s)>1);
  const accepted=j=>j.visit&&['open','taken'].includes(j.status);
  const good=d=>!d.caught&&!d.missed?.length;
  const $=id=>document.getElementById(id);
  const text=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const goals=[
    ['igpu','用核显交付一台整机',1,'小小芯片'],
    ['types','交付两种不同用途的电脑',2,'两面能手'],
    ['service','做一次维修或老客升级',1,'妙手回春'],
    ['surplus','两单的部件费各省下一成',2,'精打细算'],
    ['ram','交一台至少 16G 内存的机器',1,'游刃有余'],
    ['variety','帮三位不同的客人交机',3,'街坊邻里']
  ];
  const titles=[[1,'第一盏灯'],[5,'街角新店'],[15,'老街熟面孔'],[30,'装机小能手'],[60,'街坊的好帮手'],[100,'百台好手'],[200,'老街招牌'],[365,'常亮的灯']];
  function targets(w){
    const n=[3,4,5][(w.n-1)%3];
    return [['count','交付 '+n+' 份合格工单',n,'第 '+w.n+' 周'],goals[(w.n-1)%goals.length]]
      .map(([key,label,need,seal])=>{
        const v=w[key];
        return {label,need,seal,done:Math.min(need,Array.isArray(v)?v.length:v||0)};
      });
  }
  function current(s,book){
    if(book.week?.n!==week(s))book.week={n:week(s),types:[],variety:[],earned:[]};
    return book.week;
  }
  function tally(s,b,d){
    if(!good(d))return;
    b.total++;
    if(d.visit)b.visits++;
    if(d.repair)b.repaired++;
    if(!d.repair&&!d.bulkQty&&d.parts?.length){
      const score=d.ts||0;
      if(!b.best||score>b.best.ts)b.best={client:d.client,day:d.day,date:d.date,ts:score,cs:d.cs,
        ram:d.ram,parts:d.parts.slice(),cost:d.cost,budget:d.budget};
    }
    if(!enabled(s)||week(s)!==Math.ceil(WCEconomy.operatingDay(s,d.day)/7)
        ||d.day<=s.story.flags.reopenDay)return;
    const w=current(s,b);
    const add=k=>w[k]=(w[k]||0)+1;
    add('count');
    if(!w.variety.includes(d.client))w.variety.push(d.client);
    if(d.repair||d.visit&&d.carry)add('service');
    if(!d.repair&&!d.bulkQty){
      if(!w.types.includes(d.cat))w.types.push(d.cat);
      if(d.igpu)add('igpu');
      if(d.ram>=16)add('ram');
      const ceiling=d.partLimit??d.budget;
      if(ceiling>0&&d.cost<=ceiling*.9)add('surplus');
    }
    for(const g of targets(w)){
      if(g.done<g.need||w.earned.includes(g.seal))continue;
      w.earned.push(g.seal);
      b.seals.push({n:w.n,label:g.seal,date:d.date});
      b.seals=b.seals.slice(-12);
      b.sealCount++;
    }
  }
  function remember(s,b,key,d,machine){
    if(!WCReturnJobs.canReturn(machine))return;
    const old=s.customers[key];
    s.customers[key]={name:d.client,machine,day:d.day,date:d.date,budget:d.budget,
      first:old?.first||{date:d.date,cost:d.cost,budget:d.budget,spec:machineSpec({build:machine})},
      visits:(old?.visits||0)+(d.visit?1:0)};
    if(!key.startsWith('reg_'))return;
    // 最多记八位普通老客。已经约好或寄了信的客人，即使隔很久再交机也要找得到原机。
    b.contacts=[...b.contacts.filter(x=>x!==key),key];
    if(b.contacts.length>8){
      // 人多时仍要让最早一位等满回访间隔，不能全被当天的新单挤掉。
      const drop=b.contacts.find(k=>k!==b.contacts[0]&&k!==b.invited&&k!==b.pending?.key&&
        !s.jobs.some(j=>accepted(j)&&j.ownerKey===k));
      if(drop){b.contacts=b.contacts.filter(k=>k!==drop);delete s.customers[drop];}
    }
  }

  function restore(s){
    if(s.journal?.v===1)return s.journal;
    const b=s.journal={v:1,total:0,visits:0,repaired:0,seq:0,completed:{},heard:{},contacts:[],
      seals:[],sealCount:0,regular:[],lastRegular:0};
    const history=s.done||[];
    for(const d of history){
      tally(s,b,d);
      const named=d.id==='S3'&&d.client==='周芹'||d.id==='CG1'&&d.client==='陈默';
      if(named&&!s.customers[d.client]?.machine)remember(s,b,d.client,d,WCReturnJobs.recover(d));
    }
    if(enabled(s)){
      const old=history.filter(d=>good(d)&&/^J\d+-\d+$/.test(d.id)&&CLIENT_NAMES.includes(d.client)
        &&!d.repair&&!d.bulkQty&&!/维修|保养/.test(d.name)).slice(-8);
      for(const d of old)remember(s,b,'reg_'+d.id,d,WCReturnJobs.recover(d));
    }
    return b;
  }
  function delivered(s,j,snap,d){
    const b=restore(s);
    const before=b.sealCount;
    tally(s,b,d);
    if(!good(d))return [];
    const gained=b.sealCount-before;
    if(j.visit){
      const key=j.ownerKey;
      remember(s,b,key,d,snap);
      b.pending={id:j.visit,key,date:s.date,mode:j.visitMode,client:j.client,day:s.day,
        spec:machineSpec({build:snap}),income:d.income,first:s.customers[key]?.first};
      if(j.visitChoice!=null)b.pending.choice=j.visitChoice;
      if(j.visit==='regular'){
        b.lastRegular=s.day;delete b.invited;delete b.heard.regular;
      }
    }else if(j.returnRepair||j.storyId==='c3d1'||j.storyId==='c1d3'&&!s.customers[j.client]?.machine){
      remember(s,b,j.client,d,snap);
    }else if(enabled(s)&&j.dailyOffer&&!j.repair&&!j.bulkQty&&CLIENT_NAMES.includes(d.client)){
      remember(s,b,'reg_'+j.id,d,snap);
    }
    return gained?b.seals.slice(-gained).map(r=>r.label):[];
  }

  function next(s,b){
    if(!enabled(s)||b.pending||s.jobs.some(j=>accepted(j)&&episodes.some(e=>e.key===j.visit)))return null;
    const ep=episodes.find(e=>!b.completed[e.key]),f=s.story.flags;
    if(!ep||WCEconomy.operatingDay(s)<ep.day||s.day<=(b.lastStreet||0))return null;
    if(ep.key==='flyer'&&!f.plot_mojie15)return null;
    // 旧档可能已经错过了第 27 天到店的那张配置单，不用因此锁住整条支线。
    if(s.jobs.some(j=>!j.visit&&j.story&&j.client===ep.who&&j.status==='taken'))return null;
    return ep;
  }
  function regularKey(s,b){
    if(!enabled(s)||b.pending||s.jobs.some(j=>accepted(j)&&j.visit==='regular'))return '';
    if(b.invited&&s.customers[b.invited])return b.invited;
    if(s.day<b.lastRegular+5)return '';
    const key=b.contacts.find(k=>{
      const c=s.customers[k];
      return c&&s.day-c.day>=5+hash(k)%3&&!s.jobs.some(j=>j.client===c.name)&&WCReturnJobs.canReturn(c.machine);
    });
    if(key)b.invited=key;
    return key||'';
  }

  // 普通客人带回来的就是那一台。按配置挑需求，接到手后需求不再变。
  const visits={
    drive:[
      ['照片一张都舍不得删。你看看，还能塞个盘进去吗？','能。旧盘我给你留原位。','两个盘，认得清吗？','一个叫「要整理」，另一个还叫「要整理」。'],
      ['你上回装的那台，我用来扫家里的相册了。','这么快就满了？我给你再加块盘。','相册存这块，原盘还是你的。','好。今晚轮到翻我爸那箱底片了。']
    ],
    memory:[
      ['我开了一排表格。昨天点保存，今天才想起来还没关。','先别动硬盘，我给你加点内存。','都打开试试？','不用全开。我昨天把去年的表也开了。'],
      ['我把贺卡放大，挪一下花边，得等它半天。','这回给你多留点内存。','这下能拖动了吧？','嗯。就是这朵花，我怎么摆都觉得歪。']
    ],
    video:[
      ['上次那台机器，我想拿来学做三维。','你先看看显卡的预算。别急着把整机换了。','你做的第一个模型是个凳子？','对。这个凳子转了一晚上，今天总算转得动了。'],
      ['照片调完颜色，要等好一阵子才看得到。','我量量机箱。看看能装多长的卡。','你刚调的这张，怎么全是粉的？','你家门口那棵树，今天开花了。']
    ],
    care:[
      ['刚才一开机，猫从屋里冲出来了。','这么大动静？让我看看进风口。','清出来的毛，够团个球。','……跟我家那只一个色。'],
      ['上回的机器，最近老自己关机。','这边出风都烫爪了。你等我拆开看看。','以后别贴着墙放，给它留点地方。','行。回去就把边上那摞书搬走。']
    ]
  };
  function routine(s,key){
    const c=s.customers[key];
    if(!c)return null;
    const seed=hash(key)+(c.visits||0);
    const ep={key:'regular',who:c.name,title:'老顾客又来了',task:['memory','drive','video','care'][seed%4]};
    const offer=WCReturnJobs.plan(s,ep,key);
    if(!offer)return null;
    const j=offer.job,lines=visits[j.visitMode][Math.floor(seed/4)%2];
    ep.before=[c.name+'：'+lines[0],'我：'+lines[1]];
    ep.shots={1:{pose:'work'}};
    return {ep,key,offer};
  }
  // 墨桀的自用电脑沿用原来回访的存档键。第 28 天起也能从人物页单独接，
  // 不用按顺序读齐前四封街坊来信。两个入口共享同一张委托。
  function vrAvailable(s,b){
    const ep=epByKey('quiet');
    return enabled(s)&&!b.pending&&!b.completed.quiet&&WCEconomy.operatingDay(s)>=ep.day&&
      !s.jobs.some(j=>accepted(j)&&j.visit==='quiet');
  }
  function invitation(s,kind,choice){
    const b=restore(s);
    if(kind==='regular')return routine(s,regularKey(s,b));
    if(WCPeople.find(kind))return WCPeople.invitation(s,kind,choice);
    const ep=kind==='quiet'&&vrAvailable(s,b)?epByKey('quiet'):next(s,b);
    if(!ep||kind!==ep.key)return null;
    const offer=ep.choices?null:WCReturnJobs.plan(s,ep);
    return offer||ep.choices?{ep,key:ep.who,offer}:null;
  }
  function play(ep,side,choice,done,mode,filmOnly=false){
    const owner=state;
    const start=()=>{
      if(owner!==state||!enabled(state)||!window.__inGame||sceneBusy())return;
      const cut=ep.person?WCPeople.scene(ep,side,choice,mode):scene(ep,side,choice);
      if(cut.options.filmAt!=null){
        const pending=owner.journal.pending;
        const firstRun=!filmOnly&&pending?.id===ep.key;
        if(filmOnly||firstRun&&pending.filmStarted){
          cut.options.startAt=cut.options.filmAt;
          cut.options.filmOnly=filmOnly;
          delete cut.options.listen;
        }else if(firstRun){
          cut.options.onFilm=()=>{
            if(state===owner&&owner.journal.pending===pending){
              pending.filmStarted=true;
              save();
            }
          };
        }
      }
      playTempPlot(cut.lines,()=>{if(owner===state)done();},cut.options);
    };
    const mask=$('mask');
    if(mask.classList.contains('on')){
      mask.__afterClose=start;
      closeMask(mask);
    }else start();
  }
  function launch(kind){
    const s=state,b=restore(s);
    if(!enabled(s)||$('mask').__closing)return;
    if(b.pending){resume();return;}
    const offer=invitation(s,kind);
    if(!offer)return;
    const {ep,key}=offer;
    if(ep.person&&!ep.before){
      b.pending={id:ep.key,key,day:s.day,date:s.date,choice:WCPeople.route(b,ep)};
      save();
      resume();
      return;
    }
    if(b.heard[kind]){confirm(offer);return;}
    const job=offer.offer?.job;
    play(ep,'before',job?.visitChoice,()=>{
      StoryReader.stop();
      b.heard[kind]=true;
      save();
      confirm(offer);
    },job?.visitMode);
  }
  function choose(ep){
    const s=state,b=restore(s);
    modal(ep.title,'<p class="book-question">银幕刚挂好。先给街坊们放哪段？</p><div class="book-choices">'+
      ep.choices.map((x,i)=>`<button data-film="${i}">${x.label}</button>`).join('')+'</div>');
    $('mNo').style.display='none';
    $('mYes').textContent='等会儿再选';
    for(const btn of document.querySelectorAll('[data-film]'))btn.onclick=()=>{
      if(s!==state||b.pending||next(s,b)!==ep||$('mask').__closing)return;
      b.pending={id:ep.key,key:ep.who,choice:Number(btn.dataset.film),date:s.date,day:s.day};
      save();
      resume();
    };
  }
  function chooseRoute(ep){
    const s=state;
    modal(ep.title,`<p class="book-question">${ep.question}</p><div class="book-choices">
      ${ep.routes.map((r,n)=>`<button data-route="${n}">${r.label}<small>${r.tip}</small></button>`).join('')}
      </div>`);
    $('mNo').style.display='none';
    $('mYes').textContent='稍后再选';
    for(const button of $('mBody').querySelectorAll('[data-route]'))button.onclick=()=>{
      if(s!==state||$('mask').__closing||!button.isConnected)return;
      const row=invitation(s,ep.key,Number(button.dataset.route));
      if(row)confirm(row);
      else toast('这套配置暂时配不齐，请换个方案');
    };
  }
  function confirm({ep,offer,key}){
    if(ep.routes&&!offer){chooseRoute(ep);return;}
    if(ep.choices){choose(ep);return;}
    const j=offer.job,s=state,c=j.carry&&s.customers[key];
    const lines=[...j.extra];
    if(j.minMhz)lines.unshift('内存频率至少 '+j.minMhz+'MHz');
    if(!j.repair){
      if(j.target.ram&&!c)lines.unshift('内存至少 '+j.target.ram+'G');
      lines.unshift('用途 · '+WCOrders.purpose(j));
    }
    if(!c&&j.repair)lines.unshift(...j.repair.clues);
    if(!c&&!j.repair)lines.unshift('另装一台整机');
    const info=c?`<div class="book-old">上次交机${c.date?' · '+text(c.date):''}${c.budget?' · 部件费 '+money(c.budget):''}<br><b>${text(machineSpec({build:c.machine}))}</b></div>`:'';
    modal(ep.who+' · '+j.name.replace(ep.who+'的 ',''),`<div class="book-quote">${info}
      <ul>${lines.map(l=>'<li>'+l+'</li>').join('')}</ul>
      <div class="book-pay">${partsLabel(j)} <b>${money(j.partBudget)}</b>　${workLabel(j)} <b>${money(j.labor)}</b></div>
      ${j.atCost&&j.visitMode!=='coupon'?'<div class="bill-note">配件按实收，超预算的部分自己补。</div>':''}
      <small>不赶时间。接下后可以隔天继续。</small></div>`,()=>{
      const now=s===state&&invitation(s,ep.key,j.visitChoice);
      if(!now||now.key!==key||s.journal.pending)return;
      j.id='V'+s.day+'-'+(++s.journal.seq);
      s.dayTotal=(s.dayTotal||s.jobs.length)+1;
      s.jobs.unshift(j);
      acceptJob(j.id);
    });
    if(ep.routes){
      $('mNo').textContent='换个方案';
      $('mNo').onclick=()=>{if(state===s&&!$('mask').__closing)chooseRoute(ep);};
    }else $('mNo').textContent='改天再说';
    $('mYes').textContent='接下委托';
  }
  function resume(){
    const s=state,b=s.journal,p=b?.pending;
    if(!p||!enabled(s)||$('plotEvent'))return;
    let ep=epByKey(p.id);
    if(p.id==='regular'){
      const seed=hash(p.key)+(s.customers[p.key]?.visits||1)-1;
      const lines=visits[p.mode][Math.floor(seed/4)%2];
      ep={key:p.id,after:['我：'+lines[2],p.client+'：'+lines[3]],afterShots:{0:{pose:'tease'}}};
    }
    if(!ep)return;
    play(ep,'after',p.choice,()=>{
      if(b.pending!==p)return;
      if(p.id==='regular'){
        b.regular=[p,...b.regular].slice(0,5);
      }else{
        if(!ep.person)b.lastStreet=s.day;
        delete p.filmStarted;
        b.completed[p.id]=p;
      }
      delete b.pending;
      delete b.heard[p.id];
      if(p.id==='night'||p.id==='encore')window.__GRAMO?.sync();
      save();backToJobs();
      if(p.id==='night')toast('留声机 · 店内配乐收录了《零号入场券》');
      if((ep.person||ep.key==='quiet')&&WCPeople.photoKeys(ep).length)PeopleBook.reward(ep);
    },p.mode);
  }
  function visitFigureShop(s){
    if(s!==state||!enabled(s)||!WCPeople.known(s,'mogu')||$('mask').__closing)return;
    const b=restore(s),ep=WCPeople.figureIntro;
    if(b.completed[ep.key])return WCFigure.open(s);
    play(ep,'after',0,()=>{
      if(b!==s.journal)return;
      b.completed[ep.key]={id:ep.key,day:s.day,date:s.date};
      save();
      openLife();
      WCFigure.open(s);
    });
  }
  function replay(key,tab,filmOnly=false){
    if($('mask').__closing)return;
    const ep=key==='mini'?WCPeople.figureIntro:epByKey(key),p=state.journal.completed[key];
    if(!p||!ep)return;
    const after=()=>play(ep,'after',p.choice,()=>openHistory(tab),p.mode,filmOnly);
    if(ep.before)play(ep,'before',p.choice,after,p.mode);
    else after();
  }
  function cancel(s,j){
    s.jobs=s.jobs.filter(x=>x!==j);
    s.dayTotal=Math.max(s.jobs.length,(s.dayTotal||1)-1);
    delete s.diag[j.id];
    if(j.visit==='regular')s.journal.invited=j.ownerKey;
  }

  function invitations(s=state){
    if(!enabled(s))return [];
    const b=restore(s);
    if(b.pending)return [{key:b.pending.id,name:'交机以后',title:'继续刚才的故事'}];
    const ep=next(s,b),k=regularKey(s,b),mail=[];
    if(ep)mail.push({key:ep.key,name:ep.who,title:ep.title});
    if(k)mail.push({key:'regular',name:s.customers[k].name,title:'还记得我那台电脑吗？'});
    return mail;
  }
  function card(row){
    return `<button class="book-mail" data-letter="${row.key}">
      <i aria-hidden="true"></i><span><small>${row.key==='regular'?'熟客回访':'街坊来信'} · ${text(row.name)}</small>
      <b>${text(row.title)}</b></span><em>看看 ›</em></button>`;
  }
  function peopleMail(letters){
    if(!enabled(state))return [];
    const mail=WCPeople.mail(state);
    // 旧档第 28 天可能还没读完早期来信。两个入口的自用机委托只提醒一次。
    if(!letters.some(x=>x.key==='quiet')&&vrAvailable(state,state.journal)){
      const ep=epByKey('quiet');
      mail.push({ep,person:ep});
    }
    return mail;
  }
  function strip(){
    const list=invitations(),mail=peopleMail(list);
    return (list.length?card(list[0]):'')+PeopleBook.strip(mail);
  }
  function bind(root){
    for(const btn of root.querySelectorAll('[data-letter]'))btn.onclick=()=>launch(btn.dataset.letter);
    for(const btn of root.querySelectorAll('[data-people]'))btn.onclick=()=>openHistory('people');
  }
  function mark(){
    const btn=$('btnHistory');
    if(!btn)return;
    const letters=invitations(),count=letters.length+peopleMail(letters).length;
    btn.classList.toggle('book-new',!!count);
    btn.setAttribute('aria-label',count?'记录，有 '+count+' 封来信':'记录');
  }
  const bar=(n,max)=>`<span class="book-track"><i style="width:${Math.min(100,100*n/max)}%"></i></span>`;
  function growth(s,b){
    const w=current(s,b),best=b.best;
    const name=titles.filter(t=>b.total>=t[0]).pop()?.[1]||'开门迎客';
    const upcoming=titles.find(t=>t[0]>b.total);
    const nextMark=upcoming?upcoming[0]:100*(Math.floor(b.total/100)+1);
    const toGo=7*w.n-WCEconomy.operatingDay(s);
    return `<section class="book-cover">
      <div class="book-row"><i aria-hidden="true"></i><div><small>旺财装机店 · 第 ${w.n} 周</small>
        <strong>${name}</strong></div></div>
      <div class="book-stats">${[[b.total,'合格交机'],[b.visits,'街坊委托'],[b.sealCount,'纪念章']].map(([v,l])=>
        `<span><b>${v}</b>${l}</span>`).join('')}</div>
      ${bar(b.total,nextMark)}
      <small>再交 ${nextMark-b.total} 单 · ${upcoming?upcoming[1]:'累计 '+nextMark+' 单'}</small>
    </section>
    <div class="book-label">这周想做点什么<small>${toGo?'还剩 '+(toGo+1)+' 天':'今天收尾'}</small></div>
    <div class="book-tasks">${targets(w).map(g=>`<div class="book-line${g.done>=g.need?' stamped':''}">
      <span>${g.label}</span><b>${g.done>=g.need?'已盖章':g.done+' / '+g.need}</b></div>`).join('')}</div>
    <small>随手做做就好，没做完也不扣钱。</small>
    ${b.seals.length?`<div class="book-label">最近的纪念章</div><div class="book-seals">${b.seals.slice(-6).reverse().map(x=>
      `<span><b>${x.label}</b><small>${text(x.date?.slice(5))}</small></span>`).join('')}</div>`:''}
    ${best?`<div class="book-label">我的代表作<small>最高图形分</small></div>
      <details class="book-best"><summary>${text(best.client)} · 3DMark ${best.ts.toLocaleString()}</summary>
      <p>${text(best.date)} · 内存 ${best.ram}G · 成本 ${money(best.cost)}<br>${best.parts.map(text).join(' · ')}</p></details>`:''}`;
  }
  function visitsHTML(s,b){
    const letters=invitations(s),active=s.jobs.filter(j=>accepted(j)&&!WCPeople.find(j.visit));
    const finished=episodes.filter(ep=>b.completed[ep.key]).reverse();
    return `${letters.map(card).join('')}
      ${active.map(j=>`<button class="book-current" data-working="${text(j.id)}">${text(j.client)} · ${text(j.name)}<b>去工作台 ›</b></button>`).join('')}
      ${!letters.length&&!active.length?'<p class="book-empty">今天没有新留言，先忙店里的事吧。</p>':''}
      <div class="book-label">街坊相册<small>${finished.length?'轻触重温':letters.length?'先看看来信':'等一封来信'}</small></div>
      ${finished.map(ep=>{
        const r=b.completed[ep.key];
        return `<button class="book-memory" data-memory="${ep.key}">
          ${ep.cover?`<img src="${ep.cover}" alt="">`:''}
          <span class="book-label">${ep.title}<small>${text(r.date)}</small></span>
          <span>${ep.note}</span>
          ${ep.choices?`<small>那天选了「${ep.choices[r.choice].label}」<br>留声机里多了一曲《零号入场券》</small>`:''}
          </button>`;
      }).join('')||'<p class="book-empty">老街上发生的小事，读完会收在这里。</p>'}
      ${b.regular.length?'<div class="book-label">老顾客的机器</div>':''}
      ${b.regular.map(r=>`<details class="book-best"><summary>${text(r.client)} · ${text(r.date)}</summary><p>${r.first?'初次装机 · '+text(r.first.date)+'<br>'+text(r.first.spec)+'<br>原预算 '+money(r.first.budget)+'<br><br>':''}这次交机<br>${text(r.spec)}</p></details>`).join('')}`;
  }
  function open(receipts,tab){
    const s=state,b=restore(s),letters=invitations(s);
    modal('小店手账',`<div class="book-tabs"></div><div id="bookPage"></div>`);
    $('mNo').style.display='none';
    $('mYes').textContent='关闭';
    const count=peopleMail(letters).length;
    const pages={growth:'成长簿',visits:'回访'+(letters.length?' '+letters.length:''),people:'人物'+(count?' '+count:''),history:'工单'};
    function show(k){
      const root=$('bookPage'),nav=$('mBody').querySelector('.book-tabs');
      nav.innerHTML=Object.entries(pages).map(([id,label])=>
        `<button aria-pressed="${k===id}" data-book="${id}">${label}</button>`).join('');
      for(const x of nav.children)x.onclick=()=>show(x.dataset.book);
      root.innerHTML=k==='visits'?visitsHTML(s,b):k==='people'?PeopleBook.page(s,text,vrAvailable(s,b)):k==='history'?receipts:growth(s,b);
      if(k==='people')PeopleBook.bind(root,s);
      root.scrollTop=0;
      bind(root);
      for(const x of root.querySelectorAll('[data-memory]'))x.onclick=()=>replay(x.dataset.memory,k);
      const film=root.querySelector('[data-encore]');
      if(film)film.onclick=()=>replay('encore',k,true);
      for(const x of root.querySelectorAll('[data-working]'))x.onclick=()=>{
        const j=s.jobs.find(j=>j.id===x.dataset.working&&accepted(j));
        if(!j||s!==state)return;
        closeMask($('mask'));
        if(j.status==='open')acceptJob(j.id);
        else{
          saveBench();s.activeId=j.id;build=s.benches[j.id];
          s.panel='shop';mViewSet(j.repair?'checks':'bench',true);save();renderAll();
        }
      };
    }
    show(tab==='visits'||tab==='history'||tab==='people'?tab:'growth');
  }
  return {enabled,restore,visitFigureShop,delivered,invitations,strip,bind,mark,open,resume,cancel};
})();
