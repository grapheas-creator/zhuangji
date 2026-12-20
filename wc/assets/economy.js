/* 用商店实际在售的零件给工单估价，报价只存总额，不把参考配置写进存档。
   清单在 game.js 前加载，首次派单时配件目录已完成校正。 */
window.WCEconomy=(()=>{
  'use strict';
  const prices=new Map(), quotes=new Map();
  // 墨桀常去多人房。这里是她的用机要求，和软件商标注的最低门槛分开。
  const vr={n:'VRChat（VR 模式）',g:'游戏',r:{cs:11000,ts:8900,ram:32},
    vram:12,ssd:1000,psu:650,mhz:3200,gpu:'RTX 3060 12G / RX 6700 XT',cpu:'R5 5600 / i5-12400F'};
  // 只在墨桀点名的家用平台上比较多核分。老至强的多核分不代表 VR 帧时间。
  const vrCpu=p=>p&&(['LGA1700','LGA1851','AM5'].includes(p.s)||
    p.s==='AM4'&&/^AMD Ryzen [3579] 5\d{3}/.test(p.n));
  const vrGpu=p=>p&&/^(NVIDIA GeForce RTX [3-9]|AMD Radeon RX [6-9])\d{3}/.test(p.n);
  const capacities=new Map();
  for(const [gb,names] of [
    [2,'GTX 950|GTX 960|GTX 1050|RX 460|RX 550|RX 560'],
    [4,'GTX 1050 Ti|RX 470|RX 480|RX 570|RX 590'],
    [4,'GTX 970|GTX 980|GTX 1630|GTX 1650|GTX 1650 GDDR6|GTX 1650 Super|RX 6400|RX 6500 XT|RX 5500'],
    [6,'GTX 980 Ti|GTX 1660|GTX 1660 Super|GTX 1660 Ti|RTX 2060|RX 5600|RX 5600 XT'],
    [8,'GTX 1070|GTX 1070 Ti|GTX 1080|RTX 2060 Super|RTX 2070|RTX 2070 Super|RTX 2080|RTX 2080 Super|RTX 3060 Ti|RTX 3060 Ti G6X|RTX 3070|RTX 3070 Ti|RTX 4060|RTX 5050|RTX 5060|RTX 5060 Ti|RX 5500 XT|RX 5700|RX 5700 XT|RX 6600|RX 6600 XT|RX 6650 XT|RX 7600|RX 9060 XT|Arc A750'],
    [10,'RX 6700'],[11,'GTX 1080 Ti|RTX 2080 Ti'],
    [12,'Titan X (Pascal)|Titan Xp|Titan V|RTX 3080 Ti|RTX 4070|RTX 4070 Super|RTX 4070 Ti|RTX 5070|RX 6700 XT|RX 6750 XT|RX 7700 XT|Arc B580'],
    [16,'RTX 4070 Ti SUPER|RTX 4080|RTX 4080 Super|RTX 5070 Ti|RTX 5080|VII|RX 6800|RX 6800 XT|RX 6900 XT|RX 6950 XT|RX 7600 XT|RX 7800 XT|RX 7900 GRE|RX 9070|RX 9070 XT'],
    [20,'RX 7900 XT'],[24,'RTX 3090|RTX 3090 Ti|RTX 4090|RTX 4090 D|RX 7900 XTX'],
    [32,'RTX 5090|RTX 5090 D']
  ])for(const name of names.split('|'))capacities.set(name,gb);
  // 型号有多种容量时优先按库中明确的后缀。未拆分的 5060 Ti、9060 XT 按 8G 款。
  function vram(p){
    const n=p?.n||'';
    return Number(n.match(/ (\d+)G$/)?.[1])||
      capacities.get(n.replace(/^(NVIDIA (GeForce )?|AMD Radeon |Intel )/,''))||0;
  }
  let catalog='';
  const byPrice=(a,b)=>a.price-b.price;
  function shelf(j){
    // 只读价格。没有全新售价的停产件不能参与全新报价。
    const version=Object.values(MAP).map(xs=>xs.length).join('/');
    if(version!==catalog){catalog=version;prices.clear();quotes.clear();}
    const flag=j.grade==='high', fresh=j.newOnly||flag||j.ultra;
    const key=(flag?'flag':fresh?'new':(j.newFor||[]).join('.'))+'|'+(j.linePlan||'');
    if(prices.has(key))return prices.get(key);
    const stock={key};
    for(const [cat,parts] of Object.entries(MAP)){
      const isNew=fresh||j.newFor?.includes(cat);
      stock[cat]=[];
      for(const p of parts){
        if(WCSeries.issue(j,cat,p))continue;
        if(flag&&(cat==='cpu'&&p.cs<19539||cat==='gpu'&&p.ts<30445))continue;
        const used=!isNew&&p.u>0&&(!(p.p>0)||p.u<p.p);
        const price=used?p.u:p.p;
        if(price>0&&!p.broken&&!p.faulty)stock[cat].push({cat,part:p,price,shop:used?'xianyu':'taobao'});
      }
      stock[cat].sort(byPrice);
    }
    stock.boards=new Map();
    for(const mb of stock.mb){
      const socket=mb.part.s;
      if(!stock.boards.has(socket))stock.boards.set(socket,[]);
      stock.boards.get(socket).push(mb);
    }
    prices.set(key,stock);
    return stock;
  }

  function memory(rows,mb,gb,mhz){
    // 同型号套条一次付一份钱，每根占一个槽，频率、容量同时满足。
    let best=null;
    for(const item of rows){
      const p=item.part;
      if(p.m!==mb.m||p.mhz<mhz)continue;
      const mult=p.mult||1, count=Math.ceil(gb/(p.cap*mult)), sticks=count*mult;
      if(sticks>mb.dimm||p.cap*sticks>mb.max||!sticks)continue;
      const price=item.price*count;
      if(!best||price<best.price)best={item,count,price,watts:sticks*(p.m==='DDR5'?5:3)};
    }
    return best;
  }

  function quote(j){
    const stock=shelf(j), t=j.target;
    const dual=!!j.dualGpu,archive=!!j.hddCount,water=WCOrders.water(j);
    const gb=Math.max(1,t.ram||0);
    const diskCount=j.hddCount||j.diskCount||1;
    const key=[stock.key,t.cs,t.ts,gb,j.minMhz||0,dual,archive,water,!!j.ultra,!!j.igOnly,!!j.quiet,
      !!j.smallCase,j.solidMin||0,j.gpuPref||'',diskCount,!!j.spareDisk,j.ramRoom||0,!!j.dedicated,
      j.supplied?.cat||'',j.supplied?.n||'',j.cpuLimit||0,!!j.ssdOnly,j.minVram||0,j.minPsu||0,!!j.vrHeadset,
      j.diskMin||0,!!j.decode4k].join('/');
    if(quotes.has(key))return quotes.get(key);
    // 有客供件的工单固定使用那件，算尺寸、插槽、功耗，但不算采购费。
    const candidates=cat=>j.supplied?.cat===cat?
      stock[cat].filter(r=>r.part.n===j.supplied.n).map(r=>({...r,price:0,shop:'own'})):stock[cat];
    const gpus=candidates('gpu').filter(g=>brandOK(g.part,j.gpuPref)&&(!j.ultra||g.part.ts>=48000)
      &&(!j.vrHeadset||vrGpu(g.part)&&g.part.ts>=t.ts)&&(!j.minVram||vram(g.part)>=j.minVram)
      &&(!j.decode4k||WCOrders.decode4k(g.part)));
    const mem=new Map(), cases=new Map(), watts=new Map(), disks=new Map();
    let best=null;
    for(const cpu of candidates('cpu')){
      const c=cpu.part;
      if(c.cs<t.cs||j.cpuLimit&&c.t>j.cpuLimit||j.vrHeadset&&!vrCpu(c))continue;
      if(best&&cpu.price>=best.cost)break;
      const boards=stock.boards.get(c.s);
      if(!boards)continue;
      const integrated=!!c.ig&&igScore(c)>=t.ts&&(!j.decode4k||WCOrders.decode4k(c))
        &&!dual&&!j.minVram&&!j.dedicated&&j.supplied?.cat!=='gpu'&&!j.gpuPref&&!j.ultra&&j.grade!=='high';
      if(j.igOnly&&!integrated)continue;
      const gpu=integrated?null:gpus.find(g=>g.part.ts+cpuBonusTS(c)+(dual?Math.round(g.part.ts*.85):0)>=t.ts);
      if(!gpu&&!integrated)continue;
      const base=cpu.price+(gpu?gpu.price*(dual?2:1):0);
      if(best&&base>=best.cost)continue;
      const need=coolNeed(c);
      for(const board of boards){
        const b=board.part;
        if(best&&base+board.price>=best.cost)break;
        if(b.max<Math.max(gb,j.ramRoom||0)||dual&&b.pcie<2||archive&&b.sata<diskCount)continue;
        const mk=[b.m,b.dimm,b.max].join('/');
        if(!mem.has(mk))mem.set(mk,memory(stock.ram,b,gb,j.minMhz||0));
        const ram=mem.get(mk);
        if(!ram)continue;
        const dk=(b.m2>=diskCount?2:0)+(b.sata>=diskCount?1:0);
        if(!disks.has(dk))disks.set(dk,stock.disk.find(({part:p})=>{
          if(j.ssdOnly&&p.kind==='hdd')return false;
          if(j.diskMin&&p.cap<j.diskMin)return false;
          if(j.solidMin&&(p.kind==='hdd'||p.cap<j.solidMin))return false;
          return archive?p.kind==='hdd':p.kind==='m2'?b.m2>=diskCount:b.sata>=diskCount;
        }));
        const disk=disks.get(dk);
        if(!disk)continue;
        const subtotal=base+board.price+ram.price+disk.price*diskCount;
        if(best&&subtotal>=best.cost)continue;
        const sata=disk.part.kind==='m2'?0:diskCount;
        // 预留盘位要同时有主板接口和机箱托架。M.2 不占托架。
        const bays=sata+(j.spareDisk&&b.m2===diskCount-sata?1:0);
        if(bays>b.sata)continue;
        const ck=[c.s,b.ff,need,gpu?.part.len||0,bays].join('/');
        if(!cases.has(ck)){
          let pair=null;
          for(const fan of stock.cooler){
            const h=fan.part;
            if(h.cap<need||!h.s.includes(c.s)||water&&!h.rad)continue;
            if(j.quiet&&(h.rad||h.cap<150))continue;
            if(pair&&fan.price>=pair.price)break;
            const box=stock.case.find(k=>(!j.smallCase||!k.part.ff.includes('ATX'))&&!caseConflict(k.part,b,h,gpu?.part,bays));
            if(box&&(!pair||box.price+fan.price<pair.price))pair={box,fan,price:box.price+fan.price};
          }
          cases.set(ck,pair);
        }
        const pair=cases.get(ck);
        if(!pair)continue;
        const w=30+c.t+ram.watts+(gpu?gpu.part.tbp*(dual?2:1):0)
          +({hdd:9,m2:5}[disk.part.kind]||4)*diskCount+(pair.fan.part.rad?15:4);
        if(!watts.has(w))watts.set(w,stock.psu.find(p=>p.part.w>=Math.max(w,j.minPsu||0)));
        const psu=watts.get(w);
        if(!psu)continue;
        const cost=subtotal+pair.price+psu.price;
        if(!best||cost<best.cost){
          best={cost,watts:w,items:[pair.box,board,cpu,pair.fan,...Array(ram.count).fill(ram.item),
            ...Array(diskCount).fill(disk),gpu,dual?gpu:null,psu].filter(Boolean)};
        }
      }
    }
    if(quotes.size>=512)quotes.clear();
    quotes.set(key,best);
    return best;
  }


  // 风险从重开第四天开始。四档共用一份价目表，改变的是客户条件、工期和议价空间。
  const levels={
    wangcai:{margin:.065,show:1,    days:2,urgent:.04,bad:0,   win:1,  loss:.18},
    mojie:  {margin:.035,show:.8,   days:1,urgent:.08,bad:.025,win:.9, loss:.26},
    mogu:   {margin:0,   show:.48,  days:0,urgent:.13,bad:.05, win:.8, loss:.36},
    '486':  {margin:-.03,show:.27,  days:0,urgent:.18,bad:.07, win:.8, loss:.50}
  };
  const profile=s=>levels[s.diff]||levels.mogu;
  const operatingDay=(s,day=s.day)=>Math.max(1,day-(s.story?.flags?.reopenDay||1)+1);
  const weeklyLimit=d=>d<=7?5000:d<=14?8000:d<=21?12000:d<=28?20000:Infinity;
  const pick=(a,r)=>a[Math.floor(r()*a.length)];
  const roundUp=(n,b)=>Math.ceil(n/b)*b;

  // 新签的熟人单按实际成本收件费，上限是双方谈好的预算。老档没有 atCost 字段，仍照原合同结算。
  function settlement(j,cost,labor,compensation=0){
    const parts=yuan(j.atCost?Math.min(cost,j.partBudget):j.partBudget);
    return {parts,labor,over:yuan(Math.max(0,cost-j.partBudget)),
      income:yuan(parts+labor-cost-compensation),billed:yuan(parts+labor-(j.gpuAdvance||0))};
  }
  function bulkTerms(cost,qty,atCost=false){
    const unit=atCost?cost:Math.round(cost*1.15/50)*50;
    return {atCost,bulkQty:qty,bulkDone:0,bulkUnitBudget:unit,bulkUnitCost:cost,
      partBudget:unit*qty,labor:qty*(atCost?100:180)};
  }

  // 剧情原有的约定优先。旧档只补预算、放宽附加门槛，不减少已谈妥的报酬。
  function storyTerms(j){
    if(j.storyId==='c1d4')j.minMhz=0; // 三百五的配件预算，老平台也能做。
    if(j.storyId==='c1d6')j.minMhz=Math.min(3200,j.minMhz??3200);
    if(j.repair||j.carry||j.storyId==='c1d1'||j.bulkQty)return;
    const estimate=quote(j);
    if(estimate&&j.partBudget<estimate.cost*1.08)
      j.partBudget=roundUp(estimate.cost*1.15,50);
  }

  function service(day,i,rand,os,client=pick(CLIENT_NAMES,rand)){
    const clues=os?['一进桌面就蓝屏，进安全模式倒是好好的。','文件都备份了，系统可以重装。']:
      ['视频会议开到一半就自动关机，吹出来的风烫手。','进风口堵了厚厚一层灰。'];
    return {id:'J'+day+'-'+i,dailyOffer:true,cat:'办公机',tier:0,client,
      name:os?pick(['维修 · 一进桌面就蓝屏','维修 · 前台电脑进不了系统','维修 · 开机反复重启'],rand):
        pick(['保养 · 跑一会儿就关机','保养 · 机箱里像吹风机','保养 · 温度降不下来'],rand),
      repair:{fault:os?'os':'dust',clues},target:{ts:0,cs:0,ram:0},sw:os?'办公软件':'日常应用',level:'m',
      extra:[os?'客户自带整机，无需垫付件费':'客户自带整机，耗材费已算进预算'],partBudget:os?0:20,
      labor:os?180:200,status:'open',deadline:2,bornDay:day,dueDay:day+1};
  }

  function regular(s,day,count,rand){
    const d=operatingDay(s,day), level=profile(s), flags=s.story.flags;
    const cap=weeklyLimit(d), pocket=Math.max(0,s.cash||0), jobs=[], used=new Set(), names=new Set();
    // 来信里还记着原机的老顾客、未交机的客人，不再同时生成一份陌生人的需求。
    const busy=new Set((s.jobs||[]).filter(j=>accepted(s,j)).map(j=>j.client));
    for(const id of s.journal?.contacts||[])busy.add(s.customers?.[id]?.name);
    function newClient(){
      const pool=CLIENT_NAMES.filter(n=>!busy.has(n)&&!names.has(n));
      const client=pick(pool.length?pool:CLIENT_NAMES.filter(n=>!names.has(n)),rand);
      names.add(client);
      return client;
    }
    // 第一张给当前现金能做的活。留出一部分周转金，避免所有客人都要求垫一整台大机器。
    const upkeep=pocket<780||rand()<(d<8?.10:.16);
    for(let i=0;i<count;i++){
      if(i===0&&upkeep){
        jobs.push(service(day,i,rand,pocket<100||rand()<.5,newClient()));
        continue;
      }
      const small=i===0&&!upkeep||i===1&&upkeep&&pocket<1600;
      const ceiling=Math.min(cap,small?Math.min(2700,Math.max(500,pocket)):Math.max(2400,pocket*.95));
      let job=null;
      for(let attempt=0;attempt<9;attempt++){
        const simple=attempt>=6;
        const mix=rand();
        const cat=small||simple?'办公机':d>=18&&mix<.095?'工作机':mix<(d<=7?.35:.27)?'办公机':'游戏机';
        let tier=small||simple?0:pickTier(rand,cat);
        if(d<=7&&tier===2)tier=1;
        const high=cat==='游戏机'&&tier===2&&d>=22&&ceiling>=12500&&rand()<.46;
        const ultra=high&&d>=36&&pocket>=80000&&rand()<.18;
        const pool=POOL[({'办公机':0,'游戏机':1,'工作机':2})[cat]+'-'+tier];
        const fresh=pool.filter(k=>!used.has(k));
        const swId=pick(fresh.length?fresh:pool,rand);
        const ids=[swId];
        if(!simple&&!small&&d>4&&rand()<.18){
          const mates=pool.filter(id=>id!==swId&&WCOrders.pairs(SOFTWARE[swId],SOFTWARE[id]));
          if(mates.length)ids.push(pick(mates,rand));
        }
        const sws=ids.map(id=>SOFTWARE[id]);
        let lvl=high?'k':simple?'m':rand()<(tier===0?.56:.32)?'m':(tier===2&&rand()<.45?'k':'r');
        if(lvl==='k'&&!sws.every(sw=>sw.k))lvl='r';
        const {target,...software}=WCOrders.requirements(sws,lvl);
        if(high){
          target.ts=Math.max(target.ts,ultra?48000:30445);
          target.cs=Math.max(target.cs,19539);
        }
        const newOnly=high||(!simple&&!small&&rand()<[.16,.29,.44][tier]);
        const tight=!newOnly&&(simple||rand()<(d<=7?.28:.36));
        const newFor=tight||newOnly?null:(rand()<.45?['case','psu','cooler']:['psu']);
        const gpuPref=ultra?'nvidia':pickGpuPref(rand,cat,tier);
        // 只有明确点名的用途才增加硬件条款。分档只负责抽软件和预算。
        const minMhz=high?6000:0;
        const dualGpu=sws[0].use==='render'&&tier>0&&rand()<.38;
        const hddCount=sws[0].use==='post'&&tier===2&&rand()<.35?4:0;
        const waterCooling=ultra||high&&rand()<.55;
        const igOnly=cat==='办公机'&&!software.dedicated&&target.ts<=800&&!simple&&rand()<(small?.45:.15);
        const grade=high?'high':tight?'low':'mid';
        const spec={cat,tier,use:sws[0].use,target,...software,newOnly,tight,ultra,gpuPref,grade,minMhz,igOnly,
          dualGpu,hddCount,waterCooling};
        // 定位是明确写在单上的附加条件。普通低预算单仍可用旧旗舰。
        if(high){
          spec.linePlan='flag';
          spec.solidMin=Math.max(1000,spec.solidMin||0);
        }else if(tight&&!simple&&tier<2&&cat!=='工作机'&&d>=4&&rand()<.55){
          spec.linePlan='value';
        }
        if(newFor)spec.newFor=newFor;
        const ref=quote(spec);
        if(!ref)continue;
        const cost=ref.cost;
        // 大单按滑动比例留余量。小单给出一点挑件的空间，避免只买得到唯一一套。
        const rate=cost<=900?.26:cost<=3000?.17:cost<=8000?.125:cost<=20000?.09:.065;
        const pad=rate+level.margin+rand()*.055+(d<=7?.055:0)-(tight?.035:0);
        // 熟客介绍提高的是能谈下来的价差。不能让昂贵硬件的整笔进价反复乘上加成。
        const bonus=(flags.supplier?1.05:1)*(flags.bargain?1.06:1)*(flags.workPro&&cat==='工作机'?1.08:1);
        const cushion=cost*Math.max(.02,pad)*.85+Math.max(0,75-cost*.045);
        const partBudget=roundUp(cost+Math.min(cushion*bonus,1750+cost*.022),cost<=900?20:50);
        if(partBudget>ceiling)continue;
        const urgent=d>4&&!small&&rand()<level.urgent;
        const deadline=urgent?1:Math.min(7,2+level.days+Math.floor(rand()*2)+(d<5||tier===2?1:0));
        const ratePay=135+Math.sqrt(cost)*3.2+Math.min(780,cost*.022);
        const labor=roundUp(ratePay*(urgent?1.38:1),10);
        const extra=[];
        if(newOnly)extra.push('只收全新件');
        else if(tight)extra.push('可用二手件，内存允许混搭');
        else extra.push(newFor.length>1?'机箱、电源、散热用全新件':'电源用全新件');
        if(igOnly)extra.push('用 CPU 核显，别装独立显卡');
        if(gpuPref)extra.push('显卡只要 '+prefName(gpuPref));
        if(ultra)extra.push('指定 RTX 5090 级别显卡');
        if(dualGpu)extra.push('两张同型号显卡一起渲染');
        if(hddCount)extra.push('素材分盘归档，至少装 '+hddCount+' 块机械硬盘');
        if(waterCooling)extra.push('散热器指定水冷');
        if(high)extra.push('主板、电源、散热器选旗舰系列，机箱、显卡和内存从主流款起挑。',
          'CPU 至少要 9700X 这一级，显卡得有 9070 XT 的性能。');
        if(spec.linePlan==='value')extra.push('我想要性价比。主板、电源和散热器，入门或主流款就行。');
        if(urgent)extra.push('今天交机，已加急付费');
        ids.forEach(id=>used.add(id));
        const sw=sws.map(x=>x.n).join(' + ');
        const client=newClient();
        const [clientRole,name]=WCOrders.customer(sws[0],rand,high);
        job={...spec,id:'J'+day+'-'+i,dailyOffer:true,baseCost:cost,client,clientRole,
          name:(urgent?'急单 · ':'')+name,sw,swList:sw,level:lvl,
          partBudget,labor,extra,status:'open',deadline,dueDay:day+deadline-1,bornDay:day,
          hideScore:d>4&&!high&&rand()>=level.show};
        break;
      }
      jobs.push(job||service(day,i,rand,pocket<100||i%2===0,newClient()));
    }
    return jobs;
  }


  const reserve=1200;
  const hireLimit=3;
  const dailyRate=s=>Math.round(s.hirePerDay||330+60*Math.max(1,Math.min(5,Math.round(s.rep?.score||3))));
  const hiredIncome=s=>{
    const total=s.hireN||0;
    const prior=Math.min(total,s.earlyStaff??total);
    return prior*Math.round(s.hirePerDay||900)+(total-prior)*dailyRate(s);
  };

  // 以重开张为首个账期的起点。旧档如果已经结过账，沿用上一次实际结算日。
  function bill(s){
    const r=s.rent,d=s.debt2;
    const start=r?.lastDay||d?.lastDay||(s.diff&&s.story?.flags?.reopenDay)||1;
    const days=Math.max(0,30+start-s.day);
    const principal=d&&d.paid<d.periods?Math.min(d.remain,Math.round(d.monthly)):0;
    const interest=principal?Math.round(d.remain*(d.rate??.05)/12):0;
    const fixed=(r?.month||0)+(r?.util||0)+(r?.tax||0);
    const total=fixed+principal+interest;
    return {days,principal,interest,fixed,total};
  }
  // 每次进出账都归到分。只在显示时取整，会让 8099.99 还掉 8000 后买不起 99.99 的卡。
  function post(s,delta){
    const field=delta<0?'todayOut':'todayIn';
    s.cash=yuan(s.cash+delta);
    s[field]=yuan((s[field]||0)+Math.abs(delta));
  }
  function settle(s){
    if(s.lastEconomyDay===s.day)return null;
    s.lastEconomyDay=s.day;
    const income=hiredIncome(s);
    post(s,income);
    const r=s.rent,d=s.debt2;
    const b=bill(s),lines=[];
    let due=s.arrears||0;
    const monthly=b.days===0&&b.total>0;
    if(monthly){
      const entries=[['房租',r?.month],['水电',r?.util],['税',r?.tax]];
      for(const [label,value] of entries)if(value)lines.push(label+' '+money(value));
      if(r)r.lastDay=s.day;
      if(b.principal){
        d.remain-=b.principal;
        d.paid++;d.lastDay=s.day;
        lines.push('重建贷款第 '+d.paid+' 期 · 本金 '+money(b.principal)+' + 利息 '+money(b.interest));
      }
      if(due)lines.push('上期未付 '+money(due));
      due+=b.total;
    }
    // 到期先留一笔周转金，未付部分记账，之后有结余就补上。延期不抹掉欠款。
    const paid=Math.min(due,Math.floor(Math.max(0,s.cash-reserve)));
    s.arrears=due-paid;
    post(s,-paid);
    if(monthly&&s.arrears)lines.push('余款 '+money(s.arrears)+' 暂记账，以后每天从超过 '+money(reserve)+' 的现金中补缴。');
    return {income,monthly,lines,paid};
  }
  function readyToRepay(s,amount){
    const b=bill(s);
    return !s.arrears&&s.cash>=amount+reserve+(b.days<=3?b.total:0);
  }
  function ledger(s){
    if(!s.rent&&!s.debt2&&!s.arrears)return '';
    const b=bill(s);
    const line=b.principal?'固定 '+money(b.fixed)+' · 贷款第 '+(s.debt2.paid+1)+' 期 '+money(b.principal+b.interest):'房租、水电和税费合计 '+money(b.fixed);
    const left=s.cash-(s.arrears||0)-b.total;
    return `<div class="cash-plan"><strong>下次月账 · ${b.days} 天后</strong><b>${money(b.total)}</b>
      <div>${line}</div>
      ${s.arrears?'<div class="warn">还有 '+money(s.arrears)+' 待补缴。每天保留 '+money(reserve)+' 周转，结余先补账。</div>':''}
      <div class="${left<0?'warn':''}">${left<0?'付清还差 '+money(-left):'预留账款后可用 '+money(left)}</div>
      ${s.story.flags.repaid?'':'<div>另欠墨桀 ¥8,000。重开第 15 天起，留足 ¥1,200 和三天内到期的月账后自动还。</div>'}
    </div>`;
  }

  function accepted(s,j){
    return !!(j.acceptedDay||j.status==='taken'||s.benches?.[j.id]);
  }
  function closing(s){
    const expired=[],carry=[];
    let penalty=0;
    for(const j of s.jobs){
      if(j.status!=='open'&&j.status!=='taken')continue;
      const taken=accepted(s,j);
      if(j.dueDay!=null&&j.dueDay<=s.day){
        if(taken){
          expired.push(j);
          penalty+=Math.round(Math.min(500,j.labor||0)*profile(s).loss);
        }
      }else if(taken||!j.dailyOffer)carry.push(j);
    }
    return {expired,carry,penalty};
  }
  return {vr,vrCpu,vrGpu,vram,quote,stock:()=>shelf({}),settlement,bulkTerms,storyTerms,regular,weeklyLimit,operatingDay,profile,service,
    post,settle,bill,reserve,readyToRepay,ledger,hireLimit,dailyRate,hiredIncome,accepted,closing};
})();
