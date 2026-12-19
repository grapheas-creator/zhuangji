// 回访只读客户上次取走的配置。估价时不占用工作台，也不把参考答案塞进存档。
window.WCReturnJobs=(()=>{
  'use strict';
  const disks=b=>[...b.m2,...b.sata].filter(Boolean);
  const cards=b=>[b.gpu1,b.gpu2].filter(Boolean);
  const count=a=>a.filter(Boolean).length;
  const solid=(p,min)=>p.kind!=='hdd'&&p.cap>=min;
  const spare=(n,b)=>Math.ceil(n/b)*b;
  const cell=part=>({part});
  const complete=b=>b&&['case','cpu','mb','cooler','psu'].every(k=>b[k]?.part)
    &&[b.rams,b.m2,b.sata].every(Array.isArray)&&count(b.rams)&&disks(b).length;

  // 旧档只有工单明细时，也能找回原装的机器。型号缺失或套条不齐就不猜。
  let byName;
  function recover(d){
    if(!d?.parts?.length||d.caught||d.missed?.length)return null;
    if(!byName){
      byName=new Map();
      for(const [cat,parts] of Object.entries(MAP))for(const part of parts){
        if(byName.has(part.n))byName.set(part.n,null);
        else byName.set(part.n,{cat,part});
      }
    }
    const parts=d.parts.map(n=>byName.get(n));
    if(parts.some(x=>!x))return null;
    const b=partsToBuild(parts);
    if(!complete(b))return null;
    for(let i=0;i<b.rams.length;i++){
      const p=b.rams[i]?.part;
      if(!p||!(p.mult>1))continue;
      const kit='old'+i;
      for(let r=0;r<p.mult;r++){
        if(b.rams[i+r]?.part!==p)return null;
        b.rams[i+r].kitId=kit;
      }
      i+=p.mult-1;
    }
    b.paste=true;
    return ramCapacity(b.rams)===d.ram&&canReturn(b)?b:null;
  }
  function canReturn(b){
    if(!complete(b))return false;
    const mb=b.mb.part,cpu=b.cpu.part,fan=b.cooler.part;
    return cpu.s===mb.s&&fan.s.includes(mb.s)&&fan.cap>=coolNeed(cpu)
      &&!caseConflict(b.case.part,mb,fan,b.gpu1?.part,count(b.sata))
      &&count(b.m2)<=mb.m2&&count(b.sata)<=mb.sata
      &&count(b.rams)<=mb.dimm&&ramCapacity(b.rams)<=mb.max
      &&b.rams.every(s=>!s||s.part.m===mb.m)
      &&(cpu.ig||!!b.gpu1)&&(!b.gpu2||mb.pcie>=2&&b.gpu1?.part.n===b.gpu2.part.n)
      &&b.psu.part.w>=powerNeed(b);
  }

  function upgrade(b,kind){
    const stock=WCEconomy.stock(),mb=b.mb.part,box=b.case.part;
    let best=null;
    function consider(item,changes,remove=[],qty=1){
      const price=item.price*qty;
      if(best&&price>=best.cost)return;
      const watts=powerNeed({...b,...changes}),needsSupply=b.psu.part.w<watts;
      const psu=needsSupply&&stock.psu.find(p=>p.part.w>=watts);
      if(needsSupply&&!psu)return;
      const cost=price+(psu?psu.price:0);
      if(!best||cost<best.cost){
        const items=Array(qty).fill(item);
        if(psu){items.push(psu);remove=[...remove,'psu'];}
        best={cost,items,remove,watts};
      }
    }
    if(kind==='drive'){
      for(const row of stock.disk){
        const p=row.part;
        if(!solid(p,500))continue;
        if(p.kind==='m2'&&count(b.m2)<mb.m2)consider(row,{m2:[...b.m2,cell(p)]});
        if(p.kind==='sata'&&count(b.sata)<Math.min(mb.sata,box.bay))consider(row,{sata:[...b.sata,cell(p)]});
      }
    }else if(kind==='video'&&!b.gpu2){
      const score=Math.max(3000,Math.ceil((b.gpu1?.part.ts||igScore(b.cpu.part))*1.3/100)*100);
      for(const row of stock.gpu){
        const p=row.part;
        if(p.len>box.mg||p.ts+cpuBonusTS(b.cpu.part)<score||p.n===b.gpu1?.part.n)continue;
        consider(row,{gpu1:cell(p)},b.gpu1?['gpu1']:[]);
      }
      if(best)best.ts=score;
    }else if(kind==='memory'){
      const current=ramCapacity(b.rams),gb=Math.min(mb.max,Math.max(8,current*2));
      if(current>=gb)return null;
      for(const row of stock.ram){
        const p=row.part;
        if(p.m!==mb.m)continue;
        for(const keep of [true,false]){
          const mult=p.mult||1,n=keep?current:0;
          const qty=Math.ceil((gb-n)/(mult*p.cap)),slots=qty*mult;
          const ram=keep?b.rams.filter(Boolean):[];
          if(ram.length+slots>mb.dimm||n+slots*p.cap>mb.max)continue;
          consider(row,{rams:ram.concat(Array(slots).fill(cell(p)))},keep?[]:['rams'],qty);
        }
      }
      if(best)best.ram=gb;
    }else if(kind==='care'||kind==='coupon'){
      best={cost:20,items:[],remove:[],watts:powerNeed(b)};
    }
    return best;
  }

  // 日常委托给出一条可行的升级路线。游戏剧情里的需求固定，旧机没有扩展位时另配一台。
  const uses={
    drive:['加装素材盘','照片和视频归档',180],memory:['扩充内存','多任务处理',180],
    video:['升级显卡','双屏播放',260],care:['整机保养','清灰换硅脂',180],
    coupon:['传单上的约定','清灰换硅脂',0],
    menu:['橱窗里的菜单','菜单轮播',260,0,3500,8],
    club:['街道活动室','高清视频播放',300,1500,5200,8],
    quiet:['夜里的游戏机','游戏和语音通话',380,6000,7000,16],
    copy:['另配一台拷片机','素材备份',240,0,4200,8],
    scan:['扫描照片的专机','扫描和修图',280,0,5000,16],
    edit:['另配一台剪辑机','视频剪辑',360,4300,7300,32],
    project:['放映专机','投影和播放',280,3000,4200,8]
  };
  function plan(s,ep,key=ep.who){
    const record=s.customers[key],b=record?.machine;
    const regular=ep.key==='regular';
    let kind=ep.task,carry=false,ref=null;
    if(!uses[kind])return null;
    if(canReturn(b)){
      const route=regular?[...new Set([kind,'drive','memory','video','care'])]:[kind];
      for(const k of route){
        const found=upgrade(b,k);
        if(found){carry=true;ref=found;kind=k;break;}
      }
    }
    if(!carry&&regular)return null;
    if(!carry){
      if(kind==='memory')kind=ep.key==='poster'?'scan':'edit';
      if(kind==='drive')kind='copy';
      if(kind==='video')kind='project';
    }
    const [name,sw,labor,ts=0,cs=0,ram=0]=uses[kind];
    const j={visit:ep.key,visitMode:kind,ownerKey:key,carry:carry?key:null,
      client:ep.who,clientRole:regular?'老顾客':'街坊',cat:['quiet','edit'].includes(kind)?'游戏机':'办公机',
      tier:0,name,sw,level:'m',minMhz:0,target:{ts,cs,ram},tight:carry,hideScore:false,extra:[],
      partBudget:0,labor,status:'open',bornDay:s.day,dueDay:null};
    if(kind==='care'||kind==='coupon'){
      j.repair={fault:'dust',clues:['开一会儿就自己关机。','出风口很烫，滤网上积了厚厚一层灰。']};
      if(kind==='coupon')j.extra.push('兑现免费清灰券，店里出 ¥20 耗材费');
      else j.extra.push('清灰耗材 ¥20 已算进部件费');
      ref=ref||{cost:20,items:[],remove:[]};
    }else if(carry){
      if(kind==='memory'){
        j.target.ram=ref.ram;
        j.extra.push('内存从 '+ramCapacity(b.rams)+'G 升到至少 '+ref.ram+'G，原条可换');
      }
      if(kind==='drive'){
        j.solidMin=500;
        j.extra.push('另加一块 500G 以上的固态硬盘');
      }
      if(kind==='video'){
        j.target.ts=ref.ts;
        j.extra.push(b.gpu1?'换一张更快的独显':'加装独立显卡');
        if(regular)j.sw='图像处理';
      }
      if(ref.remove.includes('psu'))j.extra.push('注意整机功耗，预算留了换电源的钱');
    }else{
      if(kind==='copy'){j.solidMin=500;j.extra.push('至少一块 500G 固态硬盘');}
      if(kind==='menu'){j.smallCase=true;j.igOnly=true;j.extra.push('用核显，选最大支持 MATX 或 ITX 的小机箱');}
      if(kind==='quiet'){j.quiet=true;j.extra.push('用标称 150W 以上的风冷，留些散热余量');}
      ref=WCEconomy.quote(j);
      if(!ref)return null;
    }
    if(carry){
      const keep=['机箱','主板','CPU','散热器'];
      if(kind!=='video'&&b.gpu1)keep.push('显卡');
      if(kind!=='memory')keep.push('内存');
      j.extra.push('保留原机的'+keep.join('、')+'和全部硬盘');
    }
    j.partBudget=j.repair?(kind==='coupon'?0:20):spare(ref.cost*1.16+20,20);
    return {job:j,ref};
  }

  function issues(j,b,s){
    const list=[];
    if(j.smallCase&&b.case?.part.ff.includes('ATX'))list.push('柜台放不下大机箱，请选最大支持 MATX 或 ITX 的小机箱');
    if(j.quiet&&b.cooler&&(b.cooler.part.rad||b.cooler.part.cap<150))list.push('请用散热能力至少 150W 的风冷');
    if(j.solidMin&&!disks(b).some(r=>r.owner!==j.id&&solid(r.part,j.solidMin))){
      list.push((j.carry?'另加':'需要')+'一块至少 '+j.solidMin+'G 的固态硬盘');
    }
    if(!j.carry)return list;
    const old=s.customers[j.carry]?.machine;
    if(!old){list.push('原机记录不全，请先撤回这份委托');return list;}
    const own=r=>r?.owner===j.id;
    const lost=['case','mb','cpu','cooler'].filter(k=>!own(b[k])).map(k=>CNAME[k]);
    if(lost.length)list.push('请装回原机的'+lost.join('、'));
    if(disks(b).filter(own).length!==disks(old).length)list.push('请保留原来的全部硬盘，资料还在里面');
    if(j.visitMode==='video'){
      if(!b.gpu1||own(b.gpu1)||b.gpu1.part.n===old.gpu1?.part.n)list.push('请给这台机器装上新的独显');
    }else if(cards(b).filter(own).length!==cards(old).length)list.push('请装回原来的显卡');
    if(j.visitMode!=='memory'&&b.rams.filter(own).length!==count(old.rams))list.push('请把原来的内存装回去');
    return list;
  }
  function result(j,b,s){
    const old=s.customers[j.carry]?.machine;
    switch(j.visitMode){
      case 'drive':{
        const slot=disks(b).find(r=>r.owner!==j.id&&solid(r.part,j.solidMin));
        return '已加装 '+slot.part.cap+'G 固态硬盘，原盘和资料都保留了。';
      }
      case 'memory':return '内存从 '+ramCapacity(old.rams)+'G 升到 '+ramCapacity(b.rams)+'G，原盘没动。';
      case 'video':return '装好了 '+b.gpu1.part.n+(j.visit==='sheet'?'，投影和菜单可以一起开了。':'，原盘里的资料都在。');
      case 'menu':return '橱窗里的小主机只用核显，菜单已经在轮播了。';
      case 'club':return '试放了一遍，嘴形和声音对上了。';
      case 'quiet':return '换上大风冷，麦克风旁边安静多了。';
      case 'coupon':return '清灰券已核销。耗材记在店里。';
      case 'care':return '清完积灰，换好新硅脂。再跑一遍，温度稳住了。';
      default:return '新机已经调好，旧机器留给客人照常用。';
    }
  }
  return {plan,issues,canReturn,recover,result};
})();
