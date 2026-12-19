// Exercise an isolated client, with the real slot planner, acceptance and delivery code.
({machines=64})=>{
  const stats={machines:0,returns:0,plans:{},full:0,psu:0,maxSize:0};
  const E=WCEconomy,R=WCReturnJobs,s=state;
  const assert=(value,why,info)=>{if(!value)throw Error(why+' '+JSON.stringify(info));};
  const empty=()=>{};
  renderAll=save=toast=mViewSet=playHandover=empty;
  window.__GRAMO=undefined;
  const place=({cat,part,shop,price})=>{
    assert(MAP[cat].includes(part)&&price===(shop==='taobao'?part.p:part.u),'changed price',part.n);
    if(cat==='cooler')build.paste=true;
    const error=placePart(cat,part,price,shop,null,'t'+uidSeq++);
    assert(error==='ok','slot',[cat,part.n,error]);
  };
  const before=JSON.stringify(Object.values(MAP).map(xs=>xs.map(x=>[x.n,x.p,x.u])));
  const random=rngFrom(15159);
  s.story={done:{},flags:{opening:1,reopen:1,reopenDay:17,robbery:1,policeDone:1}};
  s.tut={done:{},guideOff:true};
  s.cash=700000;s.day=90;s.inv=[];s.jobs=[];
  const kinds=['memory','drive','video','care'];
  const difficulties=['wangcai','mojie','mogu','486'];
  for(let k=0;k<machines;){
    s.diff=difficulties[k%4];
    const offers=E.regular(s,s.day,5,random).filter(j=>!j.repair);
    for(const offer of offers){
      const quote=E.quote(offer);
      s.jobs=[offer];s.activeId=offer.id;build=newBuild();
      for(const row of quote.items)place(row);
      const original=JSON.parse(JSON.stringify(build));
      assert(R.canReturn(original),'ineligible original',[offer.name,machineSpec({build})]);
      const owner='reg_'+offer.id;
      s.customers={[owner]:{name:offer.client,machine:original,day:s.day-10}};
      for(const task of kinds){
        delete s.journal;
        s.activeId=null;s.benches={};s.diag={};s.jobs=[];s.done=[];s.inv=[];s.machines=[];
        s.customers[owner].machine=original;
        build=newBuild();
        const ep={key:'regular',who:offer.client,task};
        const {job:j,ref}=R.plan(s,ep,owner);
        if(j.visitMode!==task)stats.full++;
        if(ref.remove.includes('psu'))stats.psu++;
        stats.plans[j.visitMode]=(stats.plans[j.visitMode]||0)+1;
        j.id='V'+(++stats.returns);s.jobs=[j];
        acceptJob(j.id);
        const balance=s.cash;
        assert(totalCost()===0&&!s.inv.length&&machineSpec({build})===machineSpec({build:original}),
          'old machine not on bench',[j.id,machineSpec({build:original}),machineSpec({build}),s.inv.length]);
        if(j.repair)doRepairFix(j.id,'dust');
        for(const key of ref.remove){
          if(key==='rams')build.rams.forEach((r,i)=>{if(r)removeSlot('ram'+i);});
          else removeSlot(key);
        }
        for(const row of ref.items){place(row);s.cash-=row.price;}
        const issues=inspection(j).filter(c=>!c.ok&&!c.soft);
        assert(!issues.length&&powerNeed()<=build.psu.part.w&&totalCost()===ref.cost&&totalCost()<=j.partBudget,
          'wrong estimate',[j,ref,issues,powerNeed(),totalCost()]);
        const firstDisk=[...build.sata,...build.m2].find(r=>r?.owner===j.id);
        firstDisk.owner=null;
        assert(checks().some(x=>x.contract&&x.m.includes('资料')),'accepted missing customer disk',j.id);
        firstDisk.owner=j.id;
        deliver();
        const bill=s.done.at(-1);
        assert(!s.jobs.length&&!s.inv.length&&!s.machines.length&&bill?.id===j.id&&Math.round(100*bill.income)===Math.round(100*(s.cash-balance)),
          'payment',[j.id,bill,s.cash-balance]);
        const b=s.customers[owner].machine;
        const old=R.recover(JSON.parse(JSON.stringify(bill)));
        assert(old&&machineSpec({build:b})===machineSpec({build:old}),'legacy config lost',bill);
        stats.maxSize=Math.max(stats.maxSize,JSON.stringify(s.journal).length);
      }
      stats.machines++;
      if(++k===machines)break;
    }
  }
  assert(before===JSON.stringify(Object.values(MAP).map(xs=>xs.map(x=>[x.n,x.p,x.u]))),'catalog changed');
  return stats;
}
