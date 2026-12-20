// Disposable client page. Quote against the real catalogue and go through normal placement and inspection.
()=>{
  const E=WCEconomy,O=WCOrders,rand=rngFrom(514003);
  const check=(v,k,data)=>{if(!v)throw Error(k+' '+JSON.stringify(data));};
  const stats={orders:0,software:0,stories:0,classes:{},types:{},flags:{},services:0,combined:0};
  const verifyLibrary=(j,list)=>{
    const programs=O.programs(j);
    check(programs.length===list.length&&list.every((a,i)=>a===programs[i]),'library match',j);
    const labels=list.map(a=>O.appLevel(a,j.level));
    check(O.softwareLevel(j)===[...new Set(labels)].join(' / '),'usage level',j);
    for(const a of list){
      const rows=softwareRows(a,j);
      check((rows.match(/reqrow requested/g)||[]).length===1&&
        rows.includes('reqrow requested" data-level="'+j.level+'"'),'requested row',[j.sw,a.n,j.level]);
    }
  };
  const active=j=>{
    state.jobs=[j];state.activeId=j.id;state.benches={[j.id]:build=newBuild()};j.status='taken';
  };
  const assemble=j=>{
    const ref=E.quote(j);
    check(ref&&ref.cost<=j.partBudget,'budget',[j,ref?.cost]);
    active(j);
    for(const r of ref.items){
      check(MAP[r.cat].includes(r.part)&&r.price===(r.shop==='taobao'?r.part.p:r.part.u),'price',r.part.n);
      if(r.cat==='cooler')build.paste=true;
      const msg=placePart(r.cat,r.part,r.price,r.shop,null,'matrix'+uidSeq++);
      check(msg==='ok','install',[j,r.part.n,msg]);
    }
    const bad=inspection(j).filter(x=>!x.ok&&!x.soft);
    check(!bad.length&&Math.abs(totalCost()-ref.cost)<.01&&powerNeed()===ref.watts&&powerNeed()<=part('psu').w,
      'inspection',[j,bad,ref.cost,totalCost(),powerNeed(),ref.watts]);
    if(j.newOnly)check(ref.items.every(x=>x.shop==='taobao'),'whole machine new',j);
    if(j.igOnly)check(!build.gpu1&&part('cpu').ig,'integrated',j);
    if(j.minVram)check(E.vram(part('gpu1'))>=j.minVram,'vram',j);
    if(j.decode4k)check(O.decode4k(part('gpu1')||part('cpu')),'4K',j);
    if(j.dualGpu){
      const combined=totalScore().ts;
      const g2=build.gpu2;
      check(g2&&part('gpu1').n===g2.part.n,'pair',j);
      j.dualGpu=false;
      const single=totalScore().ts;
      build.gpu2=null;
      check(totalScore().ts===single&&single<combined,'single GPU game score',j);
      build.gpu2=g2;j.dualGpu=true;
    }
  };
  state.day=95;state.cash=800000;state.diff='wangcai';
  check(C.find(c=>c.n==='Intel Core i3-14100')?.tier==='budget','CPU class','i3-14100');
  check(G.find(g=>g.n==='AMD Radeon RX 9070 XT')?.tier==='flag','GPU series','9070 XT');
  check(G.find(g=>g.n==='NVIDIA GeForce RTX 5080')?.tier==='high','GPU series','5080');
  for(const [cat,list] of Object.entries(MAP))for(const p of list){
    check(p.tier===WCSeries.tier(cat,{n:p.n,p:1,u:9999,cs:0,ts:0}),'stable series',[cat,p.n]);
  }
  const categories={'办公':'办公机','游戏':'游戏机','工作站':'工作机'};
  const pool=new Set(Object.values(POOL).flat());
  for(const [key,ids] of Object.entries(POOL))for(const i of ids){
    const s=SOFTWARE[i];
    check(s.g===Object.keys(categories)[+key[0]],'category',[key,s]);
  }
  const apps=new Map();
  for(const i of pool){
    const a=SOFTWARE[i];
    apps.set(a.n,[a]);
    for(const k of pool){
      const b=SOFTWARE[k];
      if(k!==i&&O.pairs(a,b))apps.set(a.n+' + '+b.n,[a,b]);
    }
  }
  for(const a of SOFTWARE){
    if(a===E.vr)continue; // Dedicated headset and return paths have their own end-to-end matrix.
    const rows=softwareRows(a);
    check(!/undefined|NaN/.test(rows),'library',a.n);
    for(const l of ['m','r','k'])if(a[l]){
      const j={...useSoftware(a.n,l),id:'sample',cat:categories[a.g],partBudget:1e6};
      verifyLibrary(j,[a]);
      assemble(j);stats.software++;
      // A valid build must exist, but the software library should leave the choice of parts to the player.
      check(!rows.includes(part('cpu').n)&&(!build.gpu1||!rows.includes(part('gpu1').n)),
        'library gives away a model',[a.n,l,rows]);
      check(rows.includes(fmtTarget({...a[l],ram:0}))&&rows.includes('<b>'+a[l].ram+'G</b>'),
        'missing performance requirement',[a.n,l,rows]);
    }
  }
  for(const s of STORY.filter(s=>s&&!s.job.repair&&!s.carry)){
    const j=buildStoryJob(s);
    check(O.programs(j).length>0,'story has no matching app',s.id);
    verifyLibrary(j,O.programs(j));
    assemble(j);stats.stories++;
    check(!/Cinebench|3DMark|\b(?:CB|TS)\s*\d/.test(jobsHTML()),'dialogue',s.id);
    if(s.day===3)check(!j.newOnly&&part('cpu').ig&&!build.gpu1&&totalCost()<600&&ramTotal()>=8,'print store',j);
    if(s.day===5)check(build.psu.shop==='taobao'&&!j.newOnly,'new PSU only',j);
    if(s.day===6)check(isAMD(part('gpu1')),'AMD contract',j);
    if(s.day===7)check(j.dualGpu&&build.gpu2,'render',j);
    if(s.day===14)check(j.sampleQty===3&&build.sata.filter(x=>x?.part.kind==='hdd').length>=4,'archive',j);
    if(s.day===16||s.day===17)check(j.sampleQty===(s.day===16?10:30),'sample',j);
  }
  for(const diff of ['wangcai','mojie','mogu','486']){
    state.diff=diff;
    for(const d of [2,7,15,22,37,59,90,100,120,140,160,180,200,240,250,300]){
      state.jobs=[];state.activeId=null;state.diag={};state.day=d+16;
      const set=E.regular(state,state.day,7,rand);
      for(const j of set){
        stats.orders++;
        check(!/Cinebench|3DMark|\b(?:CB|TS)\s*\d/.test([j.name,j.sw,...j.extra].join(' ')),'customer language',j);
        if(j.repair){
          active(j);build=repairMachine(j);
          check(inspection(j).some(x=>x.m.includes('故障未排除')),'service',j);
          repState(j.id)[j.repair.fault]=true;
          check(!inspection(j).some(x=>!x.ok&&!x.soft),'service done',j);
          stats.services++;continue;
        }
        const list=apps.get(j.sw);
        check(list&&j.use===list[0].use&&j.clientRole,'workload',j);
        verifyLibrary(j,list);
        check(list.every(a=>categories[a.g]===j.cat&&a[j.level]),'app group',j);
        check(!(j.newOnly&&(j.newFor||j.tight))&&!(j.igOnly&&(j.dedicated||j.gpuPref||j.dualGpu)),'contradiction',j);
        const bill=E.settlement(j,j.baseCost,j.labor);
        check(bill.income>0&&bill.income<=(j.baseCost*.022+1800+j.labor+.01),'margin',j);
        check(!j.dualGpu||j.use==='render','dual render',j);
        check(!j.hddCount||j.use==='post','archiving',j);
        check(!O.water(j)||j.grade==='high','liquid cooling',j);
        if(j.linePlan){
          stats.flags[j.linePlan]=(stats.flags[j.linePlan]||0)+1;
          const items=E.quote(j).items;
          for(const item of items)check(!WCSeries.issue(j,item.cat,item.part),'series mismatch',[j.id,item.part.n]);
          if(j.linePlan==='value')check(j.extra.some(x=>x.includes('性价比'))&&j.tight,'value language',j);
          if(j.linePlan==='flag')check(j.solidMin>=1000&&j.newOnly,'flagship contract',j);
        }
        for(const key of ['cs','ts','ram']){
          const need=Math.max(...list.map(a=>a[j.level][key]||0));
          check(j.target[key]===need||(j.grade==='high'&&key!=='ram'&&j.target[key]>=need),'workload minimum',[j,key,need]);
        }
        const min=O.requirements(list,j.level);
        for(const key of ['minVram','minMhz','minPsu','solidMin','diskMin']){
          const actual=key==='diskMin'?Math.max(j.diskMin||0,j.solidMin||0):j[key]||0;
          check(actual>=(min[key]||0),'lower than software spec',[j.sw,key,actual,min[key]]);
        }
        stats.types[j.use]=(stats.types[j.use]||0)+1;
        stats.classes[j.cat]=(stats.classes[j.cat]||0)+1;
        if(list.length>1)stats.combined++;
        for(const flag of ['igOnly','newFor','newOnly','dualGpu','hddCount','minVram','ultra','decode4k']){
          if(j[flag])stats.flags[flag]=(stats.flags[flag]||0)+1;
        }
        assemble(j);
      }
    }
  }
  return stats;
}
