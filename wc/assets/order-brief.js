// 工单先定任务，再从同一种用途中选客户。机器的价位不决定它要几张显卡或几块硬盘。
window.WCOrders=(()=>{
  'use strict';
  const clients={
    docs:[['文员','办公室的文档机'],['中学老师','备课电脑'],['小店店主','前台打单机']],
    print:[['打印店老板','打印店的开票电脑'],['店员','前台开票机']],
    meeting:[['培训老师','网课电脑'],['上班族','在家开会用的电脑']],
    books:[['会计','月底结账的电脑'],['店主','店里的账目机']],
    web:[['网店店主','查订单的电脑'],['资料员','查资料的电脑']],
    seller:[['电商客服','客服多开机'],['网店店主','网店接单机']],
    cinema:[['影迷','客厅看片的电脑'],['家庭用户','客厅影音机']],
    lesson:[['培训老师','录课电脑'],['中学老师','网课直播机']],
    code:[['程序员','开发环境主机'],['计算机系学生','写代码的电脑']],
    photo:[['摄影师','摄影棚修图机'],['美工','商品图精修机']],
    video:[['视频博主','剪片的电脑'],['剪辑师','剪辑台']],
    drawing:[['制图员','施工图电脑'],['室内设计师','平面绘图机']],
    game:[['大学生','宿舍游戏机'],['玩家','下班打游戏的电脑'],['玩家','客厅游戏机']],
    esports:[['大学生','宿舍开黑机'],['电竞社社员','社团训练机'],['网吧老板','电竞区样机']],
    stream:[['游戏主播','直播推流机'],['主播','直播间主机']],
    post:[['调色师','调色工作台'],['后期剪辑师','后期工作站']],
    render:[['动画师','动画渲染机'],['三维工作室','渲染节点']],
    corona:[['建筑设计师','效果图渲染机'],['室内设计师','室内效果图工作站']],
    model:[['机械设计师','三维建模机'],['工程师','零件建模工作站']],
    compute:[['实验室工程师','仿真工作站'],['研究生','有限元计算机']],
    vm:[['开发工程师','虚拟机测试台'],['网络管理员','虚拟化主机']],
    ai:[['算法工程师','本地推理机'],['研究生','实验室的推理工作站']]
  };
  // 只搭配同一份工作会用到的程序。以第一个程序决定委托人身份。
  const related={
    docs:['books','web','meeting','print'],print:['docs','books'],books:['docs','web','print'],
    meeting:['docs','web','lesson'],lesson:['meeting','video'],web:['docs','seller'],seller:['web'],
    photo:['video'],video:['photo','post','video'],drawing:['model'],model:['drawing','render'],
    game:['game','esports'],esports:['esports'],stream:['game','esports'],post:['video','post'],
    code:['vm'],vm:['code'],render:['render','model']
  };
  const pairs=(a,b)=>!!related[a.use]?.includes(b.use);
  function customer(sw,rand,flagship){
    if(flagship)return ['硬件爱好者',rand()<.5?'自选配置的旗舰机':'高画质游戏主机'];
    const pool=clients[sw.use];
    return pool[Math.floor(rand()*pool.length)];
  }
  // 同一张单的软件取各项上限。只记录数值，读旧档不重新生成目标或改价。
  function requirements(apps,level){
    const target={ts:0,cs:0,ram:0},spec={target};
    for(const app of apps){
      const need=app[level];
      for(const key of Object.keys(target))target[key]=Math.max(target[key],need[key]||0);
      for(const key of ['minVram','diskMin','solidMin']){
        const value=need[key]||app[key];
        if(value)spec[key]=Math.max(spec[key]||0,value);
      }
      if(app.decode4k)spec.decode4k=true;
      if(app.dualGpu)spec.dualGpu=true;
    }
    if(spec.minVram)spec.dedicated=true;
    if(spec.solidMin&&spec.solidMin>=spec.diskMin)delete spec.diskMin;
    return spec;
  }
  // 按店里能买到的型号分组，估算常见 HEVC 10-bit 片源的硬解能力。
  function decode4k(p){
    if(!p)return false;
    if(p.s)return !!p.ig&&(['LGA1151V2','LGA1200','LGA1700','LGA1851','AM4','AM5'].includes(p.s)
      ||p.s==='LGA1151'&&/i[357]-7\d{3}/.test(p.n));
    return /GeForce (GT 1030|GTX 1\d{3}|RTX )|Titan (X \(Pascal\)|Xp|V)|Radeon (RX [4-9]\d{2,3}|VII)|Intel Arc /.test(p.n);
  }
  function equipment(j){
    const bits=[];
    if(j.minVram)bits.push('单卡显存 ≥ '+j.minVram+'G');
    if(j.diskMin)bits.push('单盘 ≥ '+j.diskMin+'G');
    if(j.solidMin)bits.push('固态硬盘 ≥ '+j.solidMin+'G');
    if(j.decode4k)bits.push('支持 4K 硬解');
    return bits;
  }
  function performanceIssues(j,b){
    const issues=[],gpu=b.gpu1?.part,disks=[...b.sata,...b.m2].filter(Boolean);
    if(j.minVram&&(!gpu||WCEconomy.vram(gpu)<j.minVram))
      issues.push('选一张显存至少 '+j.minVram+'G 的独显，双卡显存不能相加');
    if(j.decode4k&&(gpu||b.cpu)&&!decode4k(gpu||b.cpu.part))
      issues.push('播放 4K 影片需要支持硬解的核显或独显');
    if(j.diskMin&&!disks.some(x=>x.part.cap>=j.diskMin))issues.push('需要一块至少 '+j.diskMin+'G 的硬盘');
    if(j.solidMin&&!disks.some(x=>x.part.kind!=='hdd'&&x.part.cap>=j.solidMin))
      issues.push('需要一块至少 '+j.solidMin+'G 的固态硬盘');
    return issues;
  }
  function levelName(j){
    if(j.use==='ai')return j.level==='r'?'14B 量化模型':'7B 量化模型';
    if(j.cat==='工作机')return j.level==='k'?'高负载':j.level==='r'?'大型项目':'常规项目';
    if(j.sw?.includes('OBS'))return j.level==='r'?'稳定推流':'日常直播';
    if(j.level==='k')return j.cat==='游戏机'?'4K 高画质':'高负载';
    if(j.level==='r')return j.cat==='游戏机'?'流畅游玩':'流畅使用';
    return j.cat==='游戏机'?'基础画质':'日常使用';
  }
  // 只为按软件库档位验收的机器标注档位。维修、回访等单子的 level 常是占位值。
  function softwareLevel(j){
    if(j.repair||j.visit||j.carry||j.bulkQty||!j.level||j.story&&!j.use)return '';
    return levelName(j);
  }
  function brief(j){
    const level=softwareLevel(j);
    return (j.repair?j.name:j.sw)+(level?' · '+level:'');
  }
  function task(j){
    if(j.repair)return j.visitMode==='coupon'?'兑现清灰券':'排查故障，恢复正常使用';
    if(j.bulkQty)return '批量采购 · '+j.bulkQty+' 台';
    if(j.carry)return '原机升级';
    const level=softwareLevel(j);
    if(j.sampleQty)return '共 '+j.sampleQty+' 台，先验一台样机'+(level?' · '+level:'');
    if(j.visit)return j.vrHeadset?'头显多人房':'街坊委托';
    return level||'按用途装机';
  }
  function purpose(j){
    if(j.repair)return j.repair.clues?.[0]||'排查故障';
    return j.sw;
  }
  function summary(j){
    if(j.repair)return ({dust:'清灰换硅脂',os:'重装系统',gpu1:'更换故障显卡',psu:'更换故障电源',
      ram:'更换故障内存',disk:'更换故障硬盘'})[j.repair.fault]||'检修电脑';
    return j.sw;
  }
  const trials={
    docs:'打开文档，切换到打印预览',print:'打开月账表，试打一张发票',meeting:'接通会议，试着共享屏幕',
    books:'载入账套，导出月报',web:'恢复标签页，切换网页',seller:'同时登录客服窗口，调出订单',
    cinema:'播放 4K 片源，检查硬解',lesson:'开始直播，同时录一段课',code:'启动开发环境，运行项目',
    photo:'打开分层文件，批量导出图片',video:'拖动时间线，导出一段视频',drawing:'打开图纸，检查缩放和平移',
    game:'载入存档，试跑游戏',esports:'进入训练场，检查画面流畅度',stream:'开启推流，检查掉帧',
    post:'载入 4K 素材，预览成片',render:'打开场景，试渲一帧',corona:'载入室内场景，试渲一张效果图',
    model:'打开三维模型，旋转预览',compute:'读取网格，求解测试算例',vm:'同时启动八台虚拟机',
    ai:'载入量化模型，测试本地推理'
  };
  function trial(j){
    if(j.repair)return ({dust:'持续运行，复测温度和稳定性',os:'重启电脑，登录系统',ram:'检查内存，复测蓝屏',
      gpu1:'运行游戏，检查画面和驱动',disk:'读写硬盘，复查卡顿',psu:'断电后重新开机，检查供电'})[j.repair.fault]||'复测故障';
    if(j.vrHeadset)return '连接头显，进入 VRChat 多人房';
    if(j.dualGpu)return '启用双卡，试渲一帧';
    if(j.hddCount)return '检查素材盘，载入 4K 素材';
    if(j.visit)return ({drive:'拷贝文件，确认原盘资料还在',memory:'打开几个程序，检查内存占用',
      video:'接上两台显示器，检查画面',footage:'拷贝素材，核对两份文件',lesson:'用核显剪一段短片',
      rain:'录一段环境声，戴耳机回听',mix:'载入音轨，试听混音',oldCard:'接入采集卡，检查录像',
      oldChip:'接入采集卡，检查录像'})[j.visitMode]||'试用 · '+j.sw;
    return trials[j.use]||'试用 · '+j.sw;
  }
  // 老档的顶配单用 ultra 表示整套要求，不一定另存水冷字段。
  const water=j=>j.waterCooling??!!j.ultra;
  function restore(j){
    if(j.repair||j.bulkQty)return;
    // 01450 保存的是写在工单上的附加条款。只恢复明示条款，不能由机器档次再推断。
    if(j.extra?.includes('显卡 ×2（同型号）'))j.dualGpu=true;
    if(j.extra?.includes('机械硬盘至少 4 块'))j.hddCount=4;
    if(j.extra?.includes('必须水冷'))j.waterCooling=true;
    const def=j.storyId&&STORY.find(s=>s?.id===j.storyId)?.job;
    if(!def)return;
    if(j.storyId==='c1d3'){
      // 打印店的旧单和新单采用同一项用途，保留原报价、交期、持有部件及在做的机器。
      for(const k of ['sw','name','use','level','extra','tight','newOnly'])j[k]=def[k];
      j.target={...def.target};
    }
    for(const k of ['dualGpu','hddCount','sampleQty'])if(def[k])j[k]=def[k];
  }
  return {pairs,customer,requirements,decode4k,equipment,performanceIssues,levelName,softwareLevel,brief,purpose,summary,trial,task,water,restore};
})();
