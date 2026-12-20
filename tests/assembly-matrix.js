()=>{
  // 测游戏目录的整机可达性。所有零件经正常装配与交机检查，测试中不生成面向玩家的配置单。
  const requireFit=(ok,reason)=>{if(!ok)throw Error(reason)};
  const ordered=arr=>arr.slice().sort((a,b)=>(a.p??a.u)-(b.p??b.u));
  const ram=ordered(M).filter(x=>(x.mult||1)===1&&x.cap>=4);
  const drives=ordered(ST),boxes=ordered(K),fans=ordered(H),power=ordered(P);
  const gpu=ordered(G).find(p=>p.len<=185&&p.tbp<=75);
  const orders=Object.create(null),seen=new Set();
  let builds=0,steps=0,miss=0,estimatedUses=0,management=0;
  Object.assign(job(),{sw:'',target:{ts:0,cs:0,ram:4},partBudget:1000000,extra:[],level:null,
    grade:null,linePlan:null,igOnly:false,story:false,tight:false,gpuPref:null});
  for(const mb of B){
    const cpus=C.filter(c=>c.s===mb.s);
    const memory=ram.find(r=>r.m===mb.m&&r.cap<=mb.max);
    const drive=drives.find(p=>mb.m2?p.kind==='m2':p.kind==='sata');
    let fits=0;
    for(const cpu of cpus){
      const key=mb.n+' / '+cpu.n;
      const managed=managementDisplay(mb)&&!cpu.ig&&!mb.pcie;
      const graphics=cpu.ig||managed?null:gpu;
      const boxesForBoard=boxes.filter(k=>k.ff.includes(mb.ff)&&(!graphics||graphics.len<=k.mg)&&(mb.m2||k.bay));
      const coolers=fans.filter(h=>h.s.includes(mb.s)&&h.cap>=coolNeed(cpu));
      for(const caseFirst of [true,false]){
        build=state.benches[state.activeId]=newBuild();
        let sum=0;
        const add=(category,p)=>{
          requireFit(p,'No '+category+' for '+key);
          const value=p.p??p.u;
          requireFit(value>0,key+' price '+p.n);
          const res=placePart(category,p,value,p.p==null?'xianyu':'taobao',null,'i'+uidSeq++);
          requireFit(res==='ok',key+' · '+p.n+' · '+res);steps++;sum+=value;
        };
        const h=coolers.find(h=>boxesForBoard.some(k=>h.rad<=k.rad&&h.h<=k.mc)&&
          (mb.s!=='sTR5'||!!h.rad!==caseFirst));
        requireFit(h,'No cooling '+key);
        const k=boxesForBoard.find(k=>h.rad<=k.rad&&h.h<=k.mc);
        if(caseFirst)add('case',k);
        add('mb',mb);
        if(!cpuMemoryFits(cpu,mb)){
          requireFit(!!planPart('cpu',cpu).error&&!benchFits('cpu',cpu),key+' memory accepted');
          miss++;continue;
        }
        add('cpu',cpu);
        requireFit(!!planPart('cooler',h).error,key+' no paste');
        build.paste=true;
        add('ram',memory);requireFit(build.paste,key+' lost paste');
        add('cooler',h);
        add('disk',drive);
        if(graphics)add('gpu',graphics);
        if(!caseFirst)add('case',k);
        const need=powerNeed();
        add('psu',power.find(p=>p.w>=need));
        const errors=inspection(job()).filter(x=>!x.ok&&!x.soft);
        requireFit(errors.length===0,key+' '+JSON.stringify(errors));
        requireFit(yuan(sum)===totalCost(),key+' price '+sum+' '+totalCost());
        if(managed)management++;
        if(h.estimated)estimatedUses++;
        fits++;builds++;seen.add(cpu.n);
        orders[mb.s]=(orders[mb.s]||0)+1;
      }
    }
    requireFit(fits>0,mb.n+' no complete build');
  }
  requireFit(C.every(c=>seen.has(c.n)),'Unserved CPUs '+C.filter(c=>!seen.has(c.n)).map(c=>c.n));
  requireFit(SOCKETS.every(s=>orders[s]>0),'missing socket');
  return {boards:B.length,cpus:C.length,sockets:Object.keys(orders).length,builds,steps,miss,estimatedUses,management,orders};
}
