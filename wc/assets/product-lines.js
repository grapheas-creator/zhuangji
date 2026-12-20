// 商店的产品线定位。同一系列不随价格、成色和库存变化。软件需求另行验收。
window.WCSeries=(()=>{
  'use strict';
  const labels={budget:'入门',mid:'主流',high:'高端',flag:'旗舰'};
  // 处理器和显卡按本代产品线划分。库存未记录显卡板厂及非公版系列。
  function cpu(n){
    if(/Core (?:i9-|Ultra 9 )|Ryzen 9 |Threadripper|EPYC/.test(n))return 'flag';
    // 酷睿八代以前的桌面 i7、早期锐龙 7 是当代桌面平台的顶线。
    if(/Core i7-[2-8]\d{3}|Ryzen 7 [12]\d{3}/.test(n))return 'flag';
    if(/Core (?:i7-|Ultra 7 )|Ryzen 7 |Xeon E5-|FX-8/.test(n))return 'high';
    if(/Core (?:i3-|Ultra 3 )|Pentium|Athlon|Ryzen 3 |FX-4/.test(n))return 'budget';
    return 'mid';
  }
  function gpu(n){
    if(/Titan|(?:RTX [345]090|RTX 2080|GTX (?:295|480|580|690|780|980|1080))|Radeon (?:VII|RX (?:9070 XT|7900 XTX|69[05]0 XT|5700 XT)|R9 [23]90|HD (?:4870|5870|6970|7970))/.test(n))return 'flag';
    if(/(?:GTX|RTX) \d{1,2}[78]\d|Radeon (?:RX (?:9070|79\d\d|[67][78]\d\d|5700|[45][89]0)|R9 |HD [4-7][89])/.test(n))return 'high';
    if(/GeForce (?:GT |210|GTX (?:1\d|\d)[345]\d|RTX [35]050)|Radeon (?:R5 |R7 [23]40|RX (?:[45][56]0\b|[56][45]00)|HD [4-7][3456])/.test(n))return 'budget';
    return 'mid';
  }
  // 优先识别完整系列。例：同厂同瓦数的 PRIME 与 FOCUS 不共享定位。
  const lines={
    mb:{
      flag:/ROG (?:ZENITH|STRIX [ZX])|MPG .*CARBON|Pro WS .*SAGE|Taichi|GODLIKE|MAXIMUS|CROSSHAIR/,
      high:/ROG STRIX|MPG |MORTAR|TUF (?:GAMING )?[XZ]|CVN [ZB]|Night Devil|EXTREME|X99-DELUXE|^超微 |KRPA-|K14PA-/,
      budget:/PRIME [HAB].*(?:-K|-E|-F)\b|EX-[AB]|MS-(?:挑战者|Challenger)|-HDV|^华南 |^劲鲨 |^昂达 |^精粤 [HAB].*(?:-D|-H| PRO)$|\b[AH]\d{2,3}M|[ -](?:LX|LX3|断剑|BOMBER)\b|战斧C\./
    },
    psu:{
      flag:/^(?:海韵 PRIME|鑫谷 昆仑)/,
      high:/^(?:海韵 FOCUS|振华 卓凌|九州风神 PQ|长城 (?:F\d|猎金)|先马 黑钻|航嘉 MVP)/,
      budget:/^(?:长城 (?:GW-|HOPE)|航嘉 (?:WD|JUMPER)|大水牛 劲强|先马 XP)/
    },
    cooler:{
      flag:/NH-D15|Kraken|冰堡垒360|NH-U14S|XE360-TR5|LIQTECH TR4 II|SP5 专用 360/,
      high:/FC140|AK620|大霜塔|E360|水冷 360|PA120|NH-D9 TR5/,
      budget:/原装|青鸟|冰凌|玄冰400|T400i|CR-1000|红海|雅浚 B3|AX120/
    },
    case:{
      flag:/O11 Dynamic|分形工艺 North/,
      high:/联力 L216|NZXT H5|乔思伯 (?:D300|A4)|TD500|星璨/,
      budget:/九尾狐 |巧美 |家悦|积至 坦克|麻雀|玄武 MINI|预见 FM01|商悦|平头哥/
    },
    ram:{
      flag:/叛逆者|皇家戟|幻锋戟|炎龙V|神策RGB|吹雪联名|女武神二代|XPG 龙耀|星刃|掠夺者/,
      high:/神武RGB|XPG |引领者|BOLT V|暗耀D5|玲珑|珈姝|D50 /,
      budget:/天策|银爵|D300 /
    }
  };
  function tier(cat,p){
    const n=p?.n||'';
    if(cat==='cpu')return cpu(n);
    if(cat==='gpu')return gpu(n);
    const list=lines[cat];
    if(!list)return null; // 硬盘只记了厂商、接口与容量，不能推断具体产品线。
    for(const [key,pattern] of Object.entries(list))if(pattern.test(n))return key;
    return 'mid';
  }
  const premium=['mb','psu','cooler'];
  const minMain=['case','gpu','ram'];
  function rule(j,cat){
    if(!j||j.repair||j.bulkQty)return '';
    if(j.grade==='high'){
      if(premium.includes(cat))return 'flag';
      if(minMain.includes(cat)||(!j.linePlan&&cat==='disk'))return 'main';
    }
    if(j.linePlan==='value'&&premium.includes(cat))return 'value';
    return '';
  }
  const options={flag:['flag'],main:['mid','high','flag'],value:['budget','mid']};
  const terms={flag:'旗舰',main:'主流及以上',value:'入门或主流'};
  function effective(j,cat,p){
    // 老旗舰单保留旧档中已购配件的档位。其余工单按产品线识别旧库存。
    if(j?.grade==='high'&&!j.linePlan&&p?.tier)return p.tier;
    return tier(cat,p);
  }
  function issue(j,cat,p){
    const r=rule(j,cat);
    if(!r||!p)return '';
    const band=effective(j,cat,p);
    if(!band||options[r].includes(band))return '';
    return (r==='value'?'性价比单':'旗舰单')+'的'+CNAME[cat]+'要选'+terms[r]+'款';
  }
  return {tier,labels,rule,terms,options,effective,issue};
})();
