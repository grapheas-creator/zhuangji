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
    return cpu.s===mb.s&&(b.legacyMemoryPair||cpuMemoryFits(cpu,mb))&&fan.s.includes(mb.s)&&fan.cap>=coolNeed(cpu)
      &&!caseConflict(b.case.part,mb,fan,b.gpu1?.part,count(b.sata))
      &&count(b.m2)<=mb.m2&&count(b.sata)<=mb.sata
      &&count(b.rams)<=mb.dimm&&ramCapacity(b.rams)<=mb.max
      &&b.rams.every(s=>!s||s.part.m===mb.m)
      &&(cpu.ig||!!b.gpu1||managementDisplay(mb))&&(!b.gpu1||mb.pcie>0)&&(!b.gpu2||mb.pcie>=2&&b.gpu1?.part.n===b.gpu2.part.n)
      &&b.psu.part.w>=powerNeed(b);
  }

  // 陈默的剪辑机和周芹的账目机已经在店里装过。让他们带回上次交付的机器。
  function prepareRepair(j,s){
    const old=s?.customers?.[j.client]?.machine;
    if(!canReturn(old))return;
    const fault=j.repair.fault;
    const item=fault==='ram'?ramKits(old.rams)[0]?.first:old.psu;
    if(!item)return;
    // 高配旧机若需换整套内存，预算至少要够原样换一套。
    const row=WCEconomy.stock()[fault].find(r=>r.part.n===item.part.n);
    if(row)j.partBudget=Math.max(j.partBudget,spare(row.price,10));
    j.returnRepair={ram:ramCapacity(old.rams)};
    j.extra=[...j.extra,'上次交付的原机，只换坏件，其余配件原样保留'];
  }
  function forRepair(j,s){
    if(!j.returnRepair)return null;
    const old=s?.customers?.[j.client]?.machine;
    if(!canReturn(old))return null;
    const b=JSON.parse(JSON.stringify(old));
    // 不复用历史库存编号，也不把上次的采购额再收一遍。套条在拆装时仍算一件。
    for(const x of [b.case,b.cpu,b.mb,b.cooler,b.psu,...cards(b),...disks(b),...b.rams.filter(Boolean)]){
      delete x.uid;
      Object.assign(x,{owner:j.id,shop:'own',paid:0});
    }
    const damaged=j.repair.fault==='psu'?[b.psu]:ramKits(b.rams)[0].indices.map(i=>b.rams[i]);
    for(const x of damaged){x.faulty=true;x.part.faulty=true;}
    return b;
  }
  function upgrade(b,kind,ramGoal){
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
        if(p.len>box.mg||graphicsScore(b.cpu.part,p)<score||p.n===b.gpu1?.part.n)continue;
        consider(row,{gpu1:cell(p)},b.gpu1?['gpu1']:[]);
      }
      if(best)best.ts=score;
    }else if(kind==='memory'){
      const current=ramCapacity(b.rams),gb=ramGoal||Math.min(mb.max,Math.max(8,current*2));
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
  const {vr}=WCEconomy;
  const uses={
    drive:['加装素材盘','照片和视频归档',180],memory:['扩充内存','多任务处理',180],
    video:['升级显卡','双屏播放',260],care:['整机保养','清灰换硅脂',180],
    coupon:['传单上的约定','清灰换硅脂',0],
    menu:['橱窗里的菜单','菜单轮播',260,0,3500,8],
    club:['街道活动室','高清视频播放',300,1500,5200,8],
    quiet:['墨桀的 VRChat 主机',vr.n,430,vr.r.ts,vr.r.cs,vr.r.ram],
    copy:['另配一台拷片机','素材备份',240,0,4200,8],
    scan:['扫描照片的专机','扫描和修图',280,0,5000,16],
    edit:['另配一台剪辑机','视频剪辑',360,4300,7300,32],
    project:['放映专机','投影和播放',280,3000,4200,8],
    counter:['收银台底下','视频通话',240,0,4000,8],
    windowSeat:['窗边的电脑','视频通话',260,0,4000,8],
    outline:['灯牌描图机','平面制图',300,0,6200,16],
    model:['灯牌打样机','三维预览',360,5000,6200,16],
    lesson:['剪辑课样机','剪辑短片',310,0,6800,16],
    school:['实训室里的故障机','找出关机原因',190],
    footage:['双盘剪辑机','剪辑和备份',390,4200,8000,16],
    rain:['窗前的录音机','采集环境声',300,0,4000,8],
    mix:['七秒的掌声','多轨音频混合',360,0,8100,32],
    oldChip:['抽屉里的处理器','老录像转存',220,0,0,8],
    oldCard:['纸盒里的显卡','老录像转存',220,0,2400,8]
  };
  // 人物篇的委托与放映会分开保管。只有同一台电脑才共用 ownerKey。
  function plan(s,ep,key=ep.ownerKey||ep.who){
    const record=s.customers[key],b=record?.machine;
    const regular=ep.key==='regular';
    let kind=ep.task,carry=false,ref=null;
    if(!uses[kind])return null;
    if(canReturn(b)){
      const route=regular?[...new Set([kind,'drive','memory','video','care'])]:[kind];
      for(const k of route){
        const found=upgrade(b,k,ep.ramGoal);
        if(found){carry=true;ref=found;kind=k;break;}
      }
    }
    if(!carry&&regular)return null;
    if(!carry){
      if(ep.ramGoal&&canReturn(b)){
        kind='care';carry=true;ref=upgrade(b,kind);
      }
      if(kind==='memory')kind=ep.key==='poster'?'scan':'edit';
      if(kind==='drive')kind='copy';
      if(kind==='video')kind='project';
    }
    const [name,sw,labor,ts=0,cs=0,ram=0]=uses[kind];
    const j={visit:ep.key,visitMode:kind,ownerKey:key,carry:carry?key:null,atCost:!regular,
      client:ep.who,clientRole:regular?'老顾客':'街坊',cat:kind==='quiet'?'游戏机':
        ['edit','model','footage','rain','mix'].includes(kind)?'工作机':'办公机',
      tier:0,name,sw,level:'m',minMhz:0,target:{ts,cs,ram},tight:carry,hideScore:false,extra:[],
      partBudget:0,labor:regular?Math.round(labor*.82/10)*10:Math.round(labor*.4/10)*10,
      status:'open',bornDay:s.day,dueDay:null};
    if(kind==='care'||kind==='coupon'||kind==='school'){
      j.repair={fault:'dust',clues:['开一会儿就自己关机。','出风口很烫，滤网上积了厚厚一层灰。']};
      if(kind==='school'){
        j.repair.clues=['剪视频不到十分钟，机器就自己断电。','先晾凉一会儿，又能开机。机箱后面几乎吹不出风。'];
      }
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
      if(kind==='menu'||kind==='counter'){j.smallCase=true;j.igOnly=true;j.extra.push('用核显，选最大支持 MATX 或 ITX 的小机箱');}
      if(kind==='quiet'||kind==='windowSeat'){j.quiet=true;j.extra.push('用标称 150W 以上的风冷，留些散热余量');}
      if(kind==='quiet'){
        Object.assign(j,WCOrders.software([vr],'r'));
        j.extra.unshift('墨桀常戴头显进多人房。CPU 选锐龙 5000 系或酷睿 12 代起（含 Core Ultra）',
          '显卡选 RTX 30 系或 RX 6000 系起，主卡至少 '+j.minVram+'G 显存',
          '至少一块 '+j.solidMin/1000+'TB 固态，电源额定 '+j.minPsu+'W 起');
      }
      if(kind==='counter'||kind==='windowSeat'){
        j.solidMin=240;j.spareDisk=true;
        j.extra.push('装一块至少 240G 的固态，另留一个可用的 M.2 或 SATA 盘位');
      }
      if(kind==='outline'||kind==='model'){
        j.igOnly=kind==='outline';j.dedicated=!j.igOnly;j.ramRoom=32;
        j.extra.push((j.igOnly?'只用核显':'装独立显卡')+'，主板至少能扩到 32G 内存');
      }
      if(kind==='lesson'){j.solidMin=500;j.igOnly=true;j.extra.push('只用核显，至少一块 500G 固态硬盘');}
      if(kind==='footage'){j.solidMin=500;j.diskCount=2;j.extra.push('素材和副本分开存，至少两块固态硬盘，每块至少 500G');}
      if(kind==='rain'||kind==='mix'){
        j.solidMin=kind==='rain'?240:500;j.ssdOnly=true;
        j.extra.push('只装固态硬盘，至少一块 '+j.solidMin+'G');
        if(kind==='rain'){
          j.igOnly=true;j.quiet=true;j.cpuLimit=65;
          j.extra.push('只用核显，CPU 不超过 65W，风冷散热能力至少 150W');
        }
      }
      if(kind==='oldChip'||kind==='oldCard'){
        j.igOnly=kind==='oldChip';
        j.supplied=j.igOnly?{cat:'cpu',n:'Intel Core i5-3470S'}:{cat:'gpu',n:'NVIDIA GeForce GTX 650 Ti'};
        j.extra.push('装上爸爸带的 '+j.supplied.n+'（在仓库里，不用买）');
        if(j.igOnly)j.extra.push('先用核显，主板选 LGA1155 接口');
        if(!j.igOnly){j.spareDisk=true;j.extra.push('另留一个可用的 M.2 或 SATA 盘位');}
      }
      ref=WCEconomy.quote(j);
      if(!ref)return null;
    }
    if(carry){
      const keep=['机箱','主板','CPU','散热器'];
      if(kind!=='video'&&b.gpu1)keep.push('显卡');
      if(kind!=='memory')keep.push('内存');
      j.extra.push('保留原机的'+keep.join('、')+'和全部硬盘');
    }
    // 给 VR 机留出选另一个平台、双通道内存和机箱的差价。
    j.partBudget=j.repair?(kind==='coupon'?0:20):
      j.vrHeadset?spare(ref.cost*1.2+20,100):spare(ref.cost*(regular?1.12:1.16)+20,20);
    return {job:j,ref};
  }

  function issues(j,b,s){
    const list=[];
    if(j.smallCase&&b.case?.part.ff.includes('ATX'))list.push('柜台放不下大机箱，请选最大支持 MATX 或 ITX 的小机箱');
    if(j.quiet&&b.cooler&&(b.cooler.part.rad||b.cooler.part.cap<150))list.push('请用散热能力至少 150W 的风冷');
    if(j.solidMin&&disks(b).filter(r=>r.owner!==j.id&&solid(r.part,j.solidMin)).length<(j.diskCount||1)){
      list.push(j.diskCount?'素材和副本各用一块固态硬盘，每块至少 '+j.solidMin+'G':
        (j.carry?'另加':'需要')+'一块至少 '+j.solidMin+'G 的固态硬盘');
    }
    if(j.ssdOnly&&disks(b).some(r=>r.part.kind==='hdd'))list.push('录音室怕噪音，只用固态硬盘');
    if(j.cpuLimit&&b.cpu?.part.t>j.cpuLimit)list.push('处理器功耗不能超过 '+j.cpuLimit+'W');
    const mb=b.mb?.part;
    if(j.spareDisk&&mb&&b.case&&count(b.m2)>=mb.m2&&count(b.sata)>=Math.min(mb.sata,b.case.part.bay))
      list.push('再留一个 M.2 或 SATA 盘位。SATA 还需要机箱有空位');
    if(j.ramRoom&&mb&&mb.max<j.ramRoom)list.push('请换一块能装下 '+j.ramRoom+'G 内存的主板');
    if(j.minPsu&&b.psu&&b.psu.part.w<j.minPsu)list.push('请选额定功率至少 '+j.minPsu+'W 的电源');
    if(j.dedicated&&!b.gpu1)list.push((j.minVram?'VRChat 头显模式':'三维预览')+'要用独立显卡');
    if(j.vrHeadset&&b.cpu&&!WCEconomy.vrCpu(b.cpu.part))list.push('墨桀想用锐龙 5000 系或酷睿 12 代起的 CPU（含 Core Ultra）');
    if(j.vrHeadset&&b.gpu1&&!WCEconomy.vrGpu(b.gpu1.part))list.push('墨桀要用 RTX 30 系或 RX 6000 系起的显卡');
    if(j.minVram&&b.gpu1){
      const gpu=b.gpu1.part;
      if(WCEconomy.vram(gpu)<j.minVram)list.push('主显卡显存要有 '+j.minVram+'G，双卡不能叠加显存');
      if(gpu.ts<j.target.ts)list.push('主显卡性能不足，头显多人房需要更快的单卡');
    }
    if(j.supplied){
      const parts=j.supplied.cat==='cpu'?[b.cpu]:cards(b);
      if(!parts.some(r=>r&&r.owner===j.id&&r.part.n===j.supplied.n))list.push('请从仓库装回爸爸带来的 '+j.supplied.n);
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
      case 'counter':case 'windowSeat':return '摄像头和麦克风都试过了，还留了个空盘位。';
      case 'outline':case 'model':return '样稿打开了，可以拖着看细节。';
      case 'lesson':return '核显剪完第一条片子，导出正常。';
      case 'rain':return '关上门试听了一遍，能听见窗台上的雨滴。';
      case 'mix':return '几条音轨都能同时预听了。';
      case 'school':return '清灰换好硅脂，剪到下课也没再关机。';
      case 'footage':return '素材盘和备份盘分好了。';
      case 'oldChip':case 'oldCard':return '爸爸带来的旧件还能用，采集卡也认出来了。';
      case 'menu':return '橱窗里的小主机只用核显，菜单已经在轮播了。';
      case 'club':return '试放了一遍，嘴形和声音对上了。';
      case 'quiet':return j.minVram?'VRChat 连上了头显。麦克风里也听不见风扇了。':'换上大风冷，麦克风旁边安静多了。';
      case 'coupon':return '清灰券已核销。耗材记在店里。';
      case 'care':return '清完积灰，换好新硅脂。再跑一遍，温度稳住了。';
      default:return '新机已经调好，旧机器留给客人照常用。';
    }
  }
  return {plan,issues,canReturn,recover,result,prepareRepair,forRepair};
})();
