// Disposable Playwright page only. Leave game rules in place and skip UI, audio and disk writes.
({seeds,days})=>{
  const E=WCEconomy, silent=()=>{};
  renderAll=save=mViewSet=forceDocsView=dayCurtainOn=coachHide=setGuideLayout=playDayOpen=playHandover=toast=silent;
  playDaySummary=(data,done)=>done();
  window.__GRAMO=undefined;
  const check=(v,label,detail)=>{if(!v)throw Error(label+' '+JSON.stringify(detail));};
  const stats={builds:0,orders:0,services:0,deliveries:0,days:0,offerTypes:{},maxOffers:0};
  const result=[];
  function reset(diff,seed,cash){
    const rent={month:diff==='486'?15000:diff==='mogu'?5000:0,util:1000,tax:diff==='486'?2000:0,lastDay:0};
    state={day:18,date:'2027-01-05',seed,diff,cash,dayStartCash:cash,rent,
      jobs:[],activeId:null,benches:{},customers:{},diag:{},machines:[],benchMachines:{},inv:[],
      rep:{score:3,log:[]},story:{flags:{robbery:1,policeDone:1,reopen:1,reopenDay:17,opening:1},done:{}},
      todayIn:0,todayOut:0,todayStory:0,done:[],tut:{done:{},guideOff:true}};
    if(diff==='486')state.debt2={remain:30000,periods:12,paid:0,rate:.05,monthly:2500};
    // Conservative baseline. No startup stock, non-repeatable story rewards, fan orders or paid employees.
    STORY.filter(Boolean).forEach(x=>state.story.done[x.id]=true);
    state.jobs=makeJobs(state.date,state.day);
    state.dayTotal=state.jobs.length;
    build=newBuild();
  }

  function assemble(j,ref){
    state.activeId=j.id;
    build=newBuild();
    for(const {cat,part,shop,price} of ref.items){
      check(MAP[cat].includes(part)&&price===(shop==='xianyu'?part.u:part.p),'SKU/price',[part.n,price]);
      if(cat==='cooler')build.paste=true;
      const msg=placePart(cat,part,price,shop,null,'t'+uidSeq++);
      check(msg==='ok','slot',[j,cat,part.n,msg]);
    }
    const bad=checks().filter(x=>!x.ok&&!x.soft);
    check(!bad.length&&Math.abs(totalCost()-ref.cost)<.01&&powerNeed()<=part('psu').w&&powerNeed()===ref.watts,
      'unbuildable',[j,bad,ref.cost,totalCost(),powerNeed(),ref.watts]);
    stats.builds++;
  }
  function verify(j){
    const kind=j.repair?'service':j.ultra?'ultra':j.igOnly?'iGPU':j.grade==='high'?'flagship':j.cat+j.tier;
    stats.offerTypes[kind]=(stats.offerTypes[kind]||0)+1;
    stats.orders++;
    check(j.partBudget<=E.weeklyLimit(gday()),'weekly limit',j);
    if(j.repair){
      stats.services++;
      return {j,cost:j.repair.fault==='dust'?20:0};
    }
    const ref=E.quote(j);
    check(ref&&ref.cost<=j.partBudget,'underfunded',[j,ref?.cost]);
    assemble(j,ref);
    state.activeId=null;build=newBuild();
    return {j,ref,cost:ref.cost};
  }
  function complete(offer){
    const {j,ref,cost,overhead}=offer;
    const before=state.cash;
    j.status='taken';j.acceptedDay=state.day;state.activeId=j.id;
    if(j.repair){
      build=repairMachine(j);
      doRepairFix(j.id,j.repair.fault);
    }else{
      assemble(j,ref);
      state.cash-=cost+overhead;state.todayOut+=cost+overhead;
    }
    state.benches[j.id]=build;
    deliver();
    const receipt=state.done.at(-1);
    check(!state.jobs.includes(j)&&receipt?.id===j.id&&!receipt.missed.length&&!receipt.caught,
      'delivery',[j,receipt,checks()]);
    const expected=j.partBudget+j.labor-cost-overhead;
    check(Math.abs((state.cash-before)-expected)<.01,'payment',[j,expected,state.cash-before]);
    stats.deliveries++;
  }
  for(const diff of ['wangcai','mojie','mogu','486']){
    for(const style of ['casual','steady','skilled','recovery','comeback']){
      for(let seed=1;seed<=seeds;seed++){
        const random=rngFrom(seed*3343);
        Math.random=rngFrom(seed*71);
        const short=style==='recovery',expert=style==='skilled',light=style==='casual';
        const pause=style==='comeback';
        reset(diff,seed*9973,short||pause?0:8500);
        let low=Infinity,late=0,worked=0,peakDebt=0,loans=0,firstBill=0,loanPaid=0;
        const series=[];
        for(let i=1;i<=days;i++){
          const offers=state.jobs.filter(x=>!x.story&&!x.bulkQty&&x.dailyOffer).map(verify);
          stats.maxOffers=Math.max(stats.maxOffers,offers.length);stats.days++;
          check(offers.some(x=>x.cost<=state.cash),'no affordable order',[state.cash,diff,style,i,offers]);
          for(const row of offers){
            // Extra spending models imperfect parts choices, trips and failed used purchases.
            const risk=E.profile(state);
            row.overhead=row.ref?Math.ceil(row.cost*((expert?.035:light?.125:.085)*(.5+random()))):0;
            for(const item of row.ref?.items||[]){
              if(item.shop==='xianyu'&&item.cat!=='case'&&gday()>=4&&random()<risk.bad&&random()>=risk.win)
                row.overhead+=Math.ceil(item.price*.8);
            }
            row.value=row.j.labor+(expert?.15:.07)*row.j.partBudget;
          }
          if(!light)offers.sort((a,b)=>b.value-a.value);
          // Comeback closes for the entire first month, then takes up to three orders a day.
          const quota=pause?(i<=29?0:3):expert?3:light?1:2;
          let done=0;
          if(short||expert||pause||i%7!==0)for(const row of offers){
            if(done>=quota||row.cost+row.overhead>state.cash)continue;
            complete(row);worked++;done++;
          }
          if(gday()===30)firstBill=E.bill(state).total;
          const before=state.day;
          closeBusinessDay();
          check(state.day===before+1&&state.cash>=0,'day change',[state.day,state.cash]);
          check(!E.settle(state),'duplicate bill',state.day);
          if(state.debt2?.paid>loans){loans=state.debt2.paid;loanPaid=30000-state.debt2.remain;}
          if(state.arrears)late++;
          peakDebt=Math.max(peakDebt,state.arrears||0);low=Math.min(low,state.cash);
          if([7,14,29,59,89,179,359,days].includes(i))series.push(Math.round(state.cash));
        }
        const expected=Math.min(12,Math.floor((days+1)/30));
        check(diff!=='486'||(loans===expected&&loanPaid===2500*expected),'loan schedule',[loans,loanPaid,days]);
        check(days<29||firstBill===({wangcai:1000,mojie:1000,mogu:6000,'486':20625})[diff],'bill',firstBill);
        result.push({diff,style,seed,worked,low:Math.round(low),series,late,peakDebt,
          owed:Math.round(state.arrears||0),repaid:debtPaid(),cash:Math.round(state.cash)});
      }
    }
  }
  return {stats,result};
}
