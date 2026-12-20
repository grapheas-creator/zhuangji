/* 用临时机箱生成每个拍段的装配状态。经营仓库、报价和客户的实物互不影响。 */
window.WCRhythmWork=(()=>{
  'use strict';
  function plan(job,choices){
    const {key,ep}=job;
    const route=ep?.routes?.[choices[key]]?.task;
    const task=route||ep?.tasks?.[choices.drawer||0]||ep?.task;
    const fault=job.main?.job.repair?.fault;
    let kind=fault||({drive:'drive',memory:'memory',video:'video',
      care:'dust',coupon:'dust',school:'dust'})[task]||'build';
    if(key==='c1d2')kind='video';
    let gpu=job.rig!=='office';
    if(['outline','lesson','school','oldChip','rain','mix'].includes(task))gpu=false;
    if(['model','oldCard','video','film'].includes(task)||['auditorium','flyer','tape'].includes(key))gpu=true;
    if(key==='proof')gpu=choices.pencil===1;
    if(key==='c1d7')kind='dual';
    const boot=gpu?'light':'office';
    return {kind,gpu,task,boot};
  }
  function sequence(job,choices){
    const {kind,gpu,task,boot}=plan(job,choices);
    const b=newBuild(),steps=[],{key}=job;
    const part=(data={})=>({part:data});
    const card=()=>part({len:258,tbp:165});
    const fit={
      case:()=>b.case=part(['menu','counter'].includes(task)?
        {ff:['MATX','ITX'],mg:260}:{ff:['ATX','MATX'],mg:350}),
      mb:()=>b.mb=part({dimm:4,m2:2}),cpu:()=>b.cpu=part(),
      paste:()=>b.paste=true,cooler:()=>b.cooler=part({h:65}),
      ram:()=>{b.rams[0]=part();b.rams[2]=part();},
      disk:()=>b.m2[0]=part(),psu:()=>b.psu=part(),gpu:()=>b.gpu1=card()
    };
    function add(percent,art,tag,cat,action=fit[cat]){
      action?.();
      const markup=WCAssembly.scene(b,'b760',tag,{cat}).markup;
      steps.push({at:percent/100,art,tag,markup});
    }
    // 回头客带来装好的旧机。仅拆下本次要维修的部件。
    const fresh=kind==='build'||kind==='dual';
    if(!fresh){
      for(const k of ['case','mb','cpu','paste','cooler','ram','disk','psu'])fit[k]();
      if(gpu&&kind!=='video')fit.gpu();
      if(kind==='memory')b.rams[2]=null;
      add(0,'screw','拆开侧板');
    }
    switch(kind){
      case 'cpu':
        add(16,'screw','取下散热器','cooler',()=>{b.cooler=null;b.paste=false;});
        add(30,'cpu','取出旧 CPU','cpu',()=>b.cpu=null);
        add(45,'cpu','换上 CPU','cpu');
        add(53,'screw','补涂硅脂','paste');
        add(64,'screw','装回散热器','cooler');
        add(77,'wire','保留原硬盘');
        break;
      case 'psu':
        add(15,'wire','断开旧电源','psu',()=>b.psu=null);
        add(36,'screw','换上新电源','psu');
        add(58,'wire','接主板供电');
        add(75,'wire','检查显卡供电');
        break;
      case 'ram':
      case 'memory':
        add(18,'ram',kind==='ram'?'取出故障条':'打开内存卡扣','ram',
          ()=>{if(kind==='ram')b.rams[0]=null;});
        add(48,'ram',kind==='ram'?'换上新内存':key==='proof'?'内存扩至 32G':'加装内存','ram');
        add(63,'wire','检查接线');
        add(78,'screw','装回侧板');
        break;
      case 'disk':
      case 'drive':
        add(16,'screw',kind==='disk'?'拆掉故障盘':'确认空盘位','disk',
          ()=>{if(kind==='disk')b.m2[0]=null;});
        add(30,'ssd',kind==='disk'?'换上新硬盘':'加装素材盘','disk',
          ()=>b.m2[kind==='disk'?0:1]=part());
        add(58,'wire','检查接线');
        add(77,'screw','固定侧板');
        break;
      case 'video':
      case 'gpu1':
        if(kind==='gpu1')add(16,'screw','取下花屏卡','gpu',()=>b.gpu1=null);
        else add(16,'screw','拆去挡板');
        add(29,'wire','整理供电线');
        add(46,'card','对准插槽');
        add(62,'card',kind==='gpu1'?'装入替换卡':'插入独显','gpu');
        add(73,'screw','拧紧挡板');
        break;
      case 'dust':
        add(16,'screw','拆下风扇','cooler',()=>{b.cooler=null;b.paste=false;});
        add(27,'dust','清理积灰');
        add(49,'dust','清理散热鳍片');
        add(58,'screw','重新涂硅脂','paste');
        add(67,'screw','装回散热器','cooler');
        add(78,'wire','接好风扇线');
        break;
      default:
        add(0,'cpu','打开机箱','case');
        add(8,'cpu','主板就位','mb');
        add(17,'cpu',task==='oldChip'?'放入老 i5':'装入 CPU','cpu');
        add(23,'screw','涂上硅脂','paste');
        add(30,'screw','锁紧散热器','cooler');
        add(39,'ram',task==='mix'?'扩充混音内存':'扣紧内存','ram');
        add(52,'ssd','装入固态盘','disk');
        if(task==='footage')add(60,'ssd','加装备份盘','disk',()=>b.m2[1]=part());
        if(key==='c3d2')add(61,'wire','接入四块硬盘','disk',()=>{
          for(let i=0;i<4;i++)b.sata[i]=part({kind:'hdd'});
        });
        add(66,'wire','连接电源','psu');
        if(!gpu)add(78,'wire','整理线束');
        else if(kind==='dual'){
          add(75,'card','安装主显卡','gpu');
          add(83,'card','加装第二张卡','gpu',()=>b.gpu2=card());
        }else add(76,'card',task==='oldCard'?'装上老显卡':'插入显卡','gpu');
    }
    const test=kind==='disk'?'开机还原备份':kind==='cpu'?'核对老照片':
      kind==='dust'?'复测温度':kind==='dual'?'双卡渲染':
      task==='quiet'||key==='vrpc'?'测试 VRChat':'开机测试';
    add(89,boot,test);
    // 连续两个步骤共用同一张画时，动作只做一次，不会将刚扣上的零件又抬起来。
    let k=0;
    while(k<steps.length){
      let end=k+1;
      while(end<steps.length&&steps[end].art===steps[k].art)end++;
      for(let j=k;j<end;j++){
        steps[j].begin=steps[k].at;
        steps[j].end=steps[end]?.at||1;
      }
      k=end;
    }
    return steps;
  }
  return {plan,sequence};
})();
