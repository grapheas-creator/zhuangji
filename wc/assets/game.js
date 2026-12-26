


/* ================= 基础 ================= */
const APP_VER='v0.12.0';
/* 小更新只 +1 这个构建号（5 位，自动补零）；大改才动 APP_VER 并把它归零为 00001 */
const APP_BUILD='01470';
const motionSystem=window.matchMedia('(prefers-reduced-motion: reduce)');
let motionChoice='system';
try{motionChoice=localStorage.getItem('wcMotion')||'system';}catch{}
const motionRules=new Map();
function applyMotion(){
  for(const sheet of document.styleSheets){
    let rules;
    try{rules=sheet.cssRules;}catch{continue;}
    for(const rule of rules){
      if(rule.type!==CSSRule.MEDIA_RULE)continue;
      const query=rule.media.mediaText;
      if(/^\(prefers-reduced-motion: *(reduce|no-preference)\)$/.test(query))motionRules.set(rule,query);
    }
  }
  for(const [rule,query] of motionRules){
    rule.media.mediaText=motionChoice==='system'?query:
      (motionChoice==='on')===query.includes('no-preference')?'all':'not all';
  }
}
applyMotion();
// 缓存的旧入口会直接加载 game.js。只刷新一次，避免 CDN 更新期间反复跳转。
if(!window.WCAssets){
  const entry=new URL(location.href);
  if(!window.WCBridge&&!/WCShell\//i.test(navigator.userAgent)){
    location.replace(new URL('../',entry).href);
  }else if(entry.searchParams.get('v')!==APP_BUILD){
    entry.searchParams.set('v',APP_BUILD);
    entry.searchParams.set('t',String(Date.now()));
    location.replace(entry.href);
  }
  window.WCAssets={url:path=>path,ready:Promise.resolve()};
}
window.__BOOT_OK=1;
document.documentElement.style.setProperty('--shop-stickers','url("'+WCAssets.url('assets/sakura-shop.webp')+'")');
const APP_FULL=APP_VER+'.'+APP_BUILD;
/* 水印上统一的写法：v0.12.0 · 01182 */
const APP_VER_TXT=APP_VER+' · 内容 '+APP_BUILD;   /* 不再显示在角落，仅供更新通知/设置页使用 */
/* 只要主脚本执行到这里，就在版本号后面加 · JS（用于排查脚本是否真的跑了） */
try{(function(){var _v=document.getElementById('tVer');if(_v){_v.textContent=APP_VER_TXT;_v.style.display='none';}
var _t=document.getElementById('verTag');if(_t){_t.textContent=APP_VER_TXT;_t.style.display='none';}})();}catch(e){}
/* 任何上层弹窗出现时，把下层锁住：不能滚、不能点 */
const MODAL_SEL='.mask.on,.ho-overlay,.story-pop,.dayopen,.titleScr:not(.hide)';
function syncModalLock(){
  const on=!!document.querySelector(MODAL_SEL);
  // 只在最后一层弹窗真正关掉时交还操作，避免每个节点的变化都刷新引导。
  if(document.body.classList.contains('modal-open')===on)return;
  document.body.classList.toggle('modal-open',on);
  if(!on&&window.__inGame&&!window.__booting&&tutOn()&&!Scene.busy()&&!_benchDemoOn){
    coachRefresh(true);
  }
}
function watchModals(){
  try{
    new MutationObserver(syncModalLock).observe(document.body,{attributes:true,attributeFilter:['class'],childList:true,subtree:true});
  }catch(e){}
  syncModalLock();
}
function showFatal(msg){
  try{
    /* 先把噪音过滤掉，再决定要不要建这个条：
       之前是先建 DOM 再 return，空消息会留下一条没有字色的红条 */
    if(!msg)return;
    if(/^Script error/i.test(msg))return;
    if(/unconfigurable property|Attempting to change the setter/i.test(msg))return;
    if(/ResizeObserver loop/i.test(msg))return;
    /* 3D 初始化失败已经回退 SVG，不需要打扰玩家 */
    if(/Case3D|WebGL|GLTF|THREE\./i.test(msg))return;
    const now=Date.now();
    if(now-(showFatal._last||0)<6000&&showFatal._same===msg)return;
    showFatal._last=now;showFatal._same=msg;
    let el=document.getElementById('fatalBar');
    if(!el){
      el=document.createElement('div');el.id='fatalBar';
      el.style.cssText='position:fixed;left:8px;right:8px;top:6px;z-index:9999;padding:8px 12px;'+
        'background:rgba(108,30,73,.96);color:#fff0f7;font:12px/1.5 -apple-system,sans-serif;'+
        'border:1px solid #794764;border-radius:10px;white-space:pre-wrap;box-shadow:0 10px 24px rgba(0,0,0,.5)';
      el.onclick=()=>{try{el.remove();}catch(e){}};
      document.body.appendChild(el);
    }
    el.textContent='脚本出错：'+msg+'（点一下可关闭，截这张图发给我）';
    clearTimeout(el._t);
    el._t=setTimeout(()=>{try{el.remove();}catch(e){}},10000);
  }catch(e){}
}
try{
  window.addEventListener('error',ev=>showFatal((ev&&ev.message)||'未知错误'));
  window.addEventListener('unhandledrejection',ev=>showFatal('异步错误 '+(ev&&ev.reason&&ev.reason.message||ev&&ev.reason||'')));
}catch(e){}   /* 每次交付 +1，别的地方不要再写死版本号 */
function rngFrom(s){let a=s>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
const R2=(v,s)=>Math.round(v/s)*s;
// 部分实拍价有角分。小数按分记账，整元不增加 .00 挤占手机版的位置。
const yuan=n=>Math.round(n*100)/100;
const priceWithCents=new Intl.NumberFormat('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
const money=n=>{
  const v=yuan(n);
  return '¥'+(Number.isInteger(v)?v.toLocaleString('zh-CN'):priceWithCents.format(v));
};
const isNVIDIA=g=>g.n.startsWith('NVIDIA');
const isAMD=g=>g.n.startsWith('AMD');
function jitter(p,seed){if(p==null)return null;
  const r=rngFrom(hash('j'+seed+p))();
  const d=Math.round((r-0.5)*2*Math.max(2,Math.min(18,p*0.05)));
  return Math.max(1,p+d);}
const CAT_ICON={cpu:__IMG0,gpu:__IMG1,mb:__IMG2,ram:__IMG3,psu:__IMG4,case:__IMG5,cooler:__IMG6,disk:__IMG7};
function icon(k){const u=CAT_ICON[k];return u?`<img class="cico" alt="" src="${u}">`:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><use href="#i-${k}"/></svg>`;}

/* ================= 数据 ================= */
const CPU_RAW=[
['Intel Core i3-2100','LGA1155','DDR3',65,1,1450,null,40],
['Intel Core i5-2400','LGA1155','DDR3',95,1,2900,null,65],
['Intel Core i5-2500K','LGA1155','DDR3',95,1,4200,null,70],['Intel Core i5-3450','LGA1155','DDR3',77,1,4300,null,90],
['Intel Core i5-3570K','LGA1155','DDR3',77,1,5100,null,110],
['Intel Core i7-2600K','LGA1155','DDR3',95,1,6100,null,110],['Intel Core i7-3770','LGA1155','DDR3',77,1,6500,null,140],

['Intel Xeon E3-1230 v2','LGA1155','DDR3',69,0,6300,null,110],
['Intel Xeon E3-1270 v2','LGA1155','DDR3',69,0,7200,null,140],
['Intel Core i3-4160','LGA1150','DDR3',54,1,2600,null,70],
['Intel Core i5-4460','LGA1150','DDR3',84,1,4200,null,90],['Intel Core i5-4590','LGA1150','DDR3',84,1,4600,null,100],
['Intel Core i5-4690K','LGA1150','DDR3',88,1,5400,null,130],['Intel Core i7-4770','LGA1150','DDR3',84,1,6900,null,165],

['Intel Core i7-4790K','LGA1150','DDR3',88,1,7900,null,160],
['Intel Xeon E3-1231 v3','LGA1150','DDR3',80,0,6800,null,120],
['Intel Xeon E3-1246 v3','LGA1150','DDR3',84,1,7600,null,160],
['Intel Core i3-6100','LGA1151','DDR4',51,1,3800,null,90],['Intel Core i3-7100','LGA1151','DDR4',51,1,4100,null,110],
['Intel Core i5-6400','LGA1151','DDR4',65,1,5200,null,120],['Intel Core i5-6500','LGA1151','DDR4',65,1,5800,null,140],
['Intel Core i5-6600K','LGA1151','DDR4',91,1,6300,null,170],['Intel Core i5-7500','LGA1151','DDR4',65,1,6400,null,190],
['Intel Core i7-6700','LGA1151','DDR4',65,1,8400,null,220],['Intel Core i7-6700K','LGA1151','DDR4',91,1,9200,null,230],
['Intel Core i7-7700','LGA1151','DDR4',65,1,8900,null,240],['Intel Core i7-7700K','LGA1151','DDR4',91,1,9600,null,260],
['Intel Core i3-8100','LGA1151V2','DDR4',65,1,5900,null,140],['Intel Core i3-9100F','LGA1151V2','DDR4',65,0,6400,null,180],
['Intel Core i5-8400','LGA1151V2','DDR4',65,1,9500,null,280],['Intel Core i5-8500','LGA1151V2','DDR4',65,1,9900,null,300],
['Intel Core i5-8600K','LGA1151V2','DDR4',95,1,10900,null,340],['Intel Core i5-9400F','LGA1151V2','DDR4',65,0,9300,null,300],
['Intel Core i7-8700','LGA1151V2','DDR4',65,1,12100,null,420],['Intel Core i7-8700K','LGA1151V2','DDR4',95,1,12600,null,450],
['Intel Core i7-9700K','LGA1151V2','DDR4',95,1,14200,null,600],['Intel Core i9-9900','LGA1151V2','DDR4',65,1,15300,null,650],
['Intel Core i9-9900K','LGA1151V2','DDR4',95,1,15800,null,700],
['Intel Core i3-10100','LGA1200','DDR4',65,1,7200,null,250],['Intel Core i3-10105F','LGA1200','DDR4',65,0,6900,null,230],
['Intel Core i5-10400','LGA1200','DDR4',65,1,11000,null,380],['Intel Core i5-10400F','LGA1200','DDR4',65,0,10800,null,350],
['Intel Core i5-10500','LGA1200','DDR4',65,1,11500,null,420],['Intel Core i5-11400','LGA1200','DDR4',65,1,13200,null,450],
['Intel Core i5-11400F','LGA1200','DDR4',65,0,13000,null,420],['Intel Core i5-11600K','LGA1200','DDR4',125,1,16300,null,600],
['Intel Core i7-10700','LGA1200','DDR4',65,1,16200,null,650],['Intel Core i7-10700K','LGA1200','DDR4',125,1,17300,null,700],
['Intel Core i7-11700K','LGA1200','DDR4',125,1,19300,null,850],['Intel Core i9-10900K','LGA1200','DDR4',125,1,21300,null,1200],
['Intel Core i9-11900K','LGA1200','DDR4',125,1,20600,null,1300],
['Intel Core i3-12100','LGA1700','DDR4',58,1,10900,430,320],['Intel Core i3-12100F','LGA1700','DDR4',58,0,10600,400,300],
['Intel Core i5-12400','LGA1700','DDR4',65,1,11900,780,580],['Intel Core i5-12400F','LGA1700','DDR4',65,0,11700,700,520],
['Intel Core i5-12490F','LGA1700','DDR4',65,0,12400,1280,900],['Intel Core i5-12600K','LGA1700','DDR4',125,1,17800,1100,850],
['Intel Core i5-13400','LGA1700','DDR4',65,1,18200,1000,780],['Intel Core i5-13400F','LGA1700','DDR4',65,0,17900,900,700],
['Intel Core i5-13600K','LGA1700','DDR5',181,1,24000,1550,1200],['Intel Core i5-13600KF','LGA1700','DDR5',181,0,23800,1400,1100],
['Intel Core i5-14600K','LGA1700','DDR5',181,1,25200,1800,1400],['Intel Core i5-14600KF','LGA1700','DDR5',181,0,24900,1600,1250],
['Intel Core i7-12700K','LGA1700','DDR5',190,1,22400,2400,1500],['Intel Core i7-12700KF','LGA1700','DDR5',190,0,22100,2730,1450],
['Intel Core i7-13700K','LGA1700','DDR5',253,1,30300,2000,1950],['Intel Core i7-14700K','LGA1700','DDR5',253,1,34500,2400,1900],
['Intel Core i9-13900K','LGA1700','DDR5',253,1,38800,2800,2300],['Intel Core i9-14900K','LGA1700','DDR5',253,1,41000,3300,2700],
['Intel Core Ultra 5 245K','LGA1851','DDR5',159,0,26200,1200,950],['Intel Core Ultra 5 245KF','LGA1851','DDR5',159,0,25900,1150,900],
['Intel Core Ultra 7 265K','LGA1851','DDR5',250,1,36300,2500,2000],['Intel Core Ultra 7 265KF','LGA1851','DDR5',250,0,35900,2400,1900],
['Intel Core Ultra 9 285K','LGA1851','DDR5',250,1,43200,4000,3200],



['Intel Xeon E5-2666 v3','LGA2011-3','DDR3',135,0,10500,150,120],
['Intel Xeon E5-2680 v3','LGA2011-3','DDR4',120,0,13600,null,180],
['Intel Xeon E5-2690 v3','LGA2011-3','DDR4',135,0,14800,420,350],['Intel Xeon E5-2696 v3','LGA2011-3','DDR4',145,0,18500,450,380],

['AMD FX-6300','AM3+','DDR3',95,0,3100,null,60],['AMD FX-8350','AM3+','DDR3',125,0,4700,null,110],

['AMD Athlon 200GE','AM4','DDR4',35,1,2500,null,90],['AMD Athlon 3000G','AM4','DDR4',35,1,2900,300,220],
['AMD Ryzen 3 1200','AM4','DDR4',65,0,4200,null,70],['AMD Ryzen 3 3100','AM4','DDR4',65,0,6800,350,250],
['AMD Ryzen 5 1600','AM4','DDR4',65,0,8000,null,200],['AMD Ryzen 5 2600','AM4','DDR4',65,0,8800,null,150],
['AMD Ryzen 5 3600','AM4','DDR4',65,0,9500,480,350],['AMD Ryzen 5 3600X','AM4','DDR4',95,0,9800,null,380],
['AMD Ryzen 5 5500','AM4','DDR4',65,0,10000,420,330],['AMD Ryzen 5 5600','AM4','DDR4',65,0,11000,500,400],
['AMD Ryzen 5 5600G','AM4','DDR4',65,1,10800,650,500],['AMD Ryzen 5 5600X','AM4','DDR4',65,0,11200,650,500],
['AMD Ryzen 7 1700','AM4','DDR4',65,0,11200,null,280],['AMD Ryzen 7 2700X','AM4','DDR4',105,0,12400,null,400],
['AMD Ryzen 7 3700X','AM4','DDR4',65,0,13400,700,520],['AMD Ryzen 7 5700X','AM4','DDR4',65,0,15100,899,600],
['AMD Ryzen 7 5700X3D','AM4','DDR4',105,0,15400,1100,850],['AMD Ryzen 7 5800X','AM4','DDR4',105,0,15600,1000,750],
['AMD Ryzen 7 5800X3D','AM4','DDR4',105,0,15100,1200,1000],['AMD Ryzen 9 3900X','AM4','DDR4',105,0,19200,null,900],
['AMD Ryzen 9 5900X','AM4','DDR4',105,0,22300,1600,1300],['AMD Ryzen 9 5950X','AM4','DDR4',105,0,28500,1800,1500],
['AMD Ryzen 5 7500F','AM5','DDR5',65,0,15700,900,750],['AMD Ryzen 5 7600','AM5','DDR5',65,1,16100,1100,900],
['AMD Ryzen 5 7600X','AM5','DDR5',105,1,16600,1150,950],['AMD Ryzen 5 8400F','AM5','DDR5',65,0,14600,800,680],
['AMD Ryzen 5 9600X','AM5','DDR5',65,1,17400,1499,1200],['AMD Ryzen 7 7700','AM5','DDR5',65,1,19800,1600,1300],
['AMD Ryzen 7 7700X','AM5','DDR5',105,1,20300,1700,1400],['AMD Ryzen 7 7800X3D','AM5','DDR5',120,1,18200,3099,2400],
['AMD Ryzen 7 9700X','AM5','DDR5',65,1,23000,2849,2300],['AMD Ryzen 7 9800X3D','AM5','DDR5',120,1,23300,3800,3300],
['AMD Ryzen 9 7900X','AM5','DDR5',170,1,28900,2400,2000],['AMD Ryzen 9 7950X','AM5','DDR5',170,1,29600,3300,2800],
['AMD Ryzen 9 9900X','AM5','DDR5',120,1,33000,3000,2500],['AMD Ryzen 9 9950X','AM5','DDR5',170,1,42300,4200,3700],
['AMD Threadripper 3960X','TRX40','DDR4',280,0,48000,null,6000],
['AMD EPYC 7302','SP3','DDR4',155,0,26000,2500,1800],['AMD EPYC 7402','SP3','DDR4',180,0,38000,3000,2200],
['AMD EPYC 7502','SP3','DDR4',180,0,41000,3800,3000],['AMD EPYC 7B13','SP3','DDR4',225,0,45000,3000,2400],
['AMD EPYC 9354','SP5','DDR5',280,0,78000,15000,13000],['AMD EPYC 9454','SP5','DDR5',290,0,88000,18000,16000],
['AMD EPYC 9654','SP5','DDR5',360,0,125000,22000,19000],
['Intel Core i7-7800X','LGA2066','DDR4',140,0,10100,null,230],
['Intel Core i7-7820X','LGA2066','DDR4',140,0,12400,null,380],
['Intel Core i9-7900X','LGA2066','DDR4',140,0,14998,null,600],
['Intel Core i9-7940X','LGA2066','DDR4',165,0,21292,null,1100],
['Intel Core i9-9980XE','LGA2066','DDR4',165,0,27081,null,1900],
['Intel Core i9-10980XE','LGA2066','DDR4',165,0,24309,null,2600],
['AMD Threadripper 1900X','TR4','DDR4',180,0,8979,null,480],
['AMD Threadripper 1920X','TR4','DDR4',180,0,15038,null,650],
['AMD Threadripper 1950X','TR4','DDR4',180,0,19635,null,850],
['AMD Threadripper 2920X','TR4','DDR4',180,0,15269,null,880],
['AMD Threadripper 2950X','TR4','DDR4',180,0,18797,null,1150],
['AMD Threadripper 2990WX','TR4','DDR4',250,0,29651,null,2400],
['AMD Threadripper 3970X','TRX40','DDR4',280,0,46874,null,8500],
['AMD Threadripper 3990X','TRX40','DDR4',280,0,75671,null,15000],
['AMD Threadripper 7960X','sTR5','DDR5',350,0,65824,null,9000],
['AMD Threadripper 7970X','sTR5','DDR5',350,0,64623,null,12000],
['AMD Threadripper 7980X','sTR5','DDR5',350,0,98341,null,18000],
['AMD Threadripper 7995WX','sTR5','DDR5',350,0,100295,null,100000],
['AMD EPYC 7702','SP3','DDR4',200,0,49035,5000,3800],
['AMD EPYC 7763','SP3','DDR4',280,0,61455,9000,7000],
['AMD EPYC 9654','SP5','DDR5',360,0,104913,22000,18000],
];
const GPU_RAW=[
['NVIDIA GeForce 210',300,170,30,null,40],['NVIDIA GeForce GT 220',450,180,58,null,50],
['NVIDIA GeForce GT 240',700,190,69,null,60],['NVIDIA GeForce GT 430',900,180,60,null,60],
['NVIDIA GeForce GT 440',1000,180,65,null,65],['NVIDIA GeForce GT 610',600,170,49,null,40],
['NVIDIA GeForce GT 620',650,180,49,null,45],['NVIDIA GeForce GT 630',800,180,65,null,55],
['NVIDIA GeForce GT 640',1200,190,65,null,70],['NVIDIA GeForce GT 705',700,180,29,null,50],
['NVIDIA GeForce GT 730',1200,180,49,null,80],['NVIDIA GeForce GT 740',1600,190,64,null,100],
['NVIDIA GeForce GT 1030',1800,170,30,null,280],
['NVIDIA GeForce GTX 260',900,270,182,null,70],['NVIDIA GeForce GTX 275',1100,270,219,null,80],
['NVIDIA GeForce GTX 280',1200,270,236,null,90],['NVIDIA GeForce GTX 285',1300,270,204,null,110],
['NVIDIA GeForce GTX 295',1900,270,289,null,150],['NVIDIA GeForce GTX 460',1600,210,160,null,90],
['NVIDIA GeForce GTX 470',2000,240,215,null,100],['NVIDIA GeForce GTX 480',2400,270,250,null,120],
['NVIDIA GeForce GTX 550 Ti',1800,210,116,null,90],['NVIDIA GeForce GTX 560',2200,240,150,null,100],
['NVIDIA GeForce GTX 560 Ti',2600,240,170,null,120],['NVIDIA GeForce GTX 570',3200,270,219,null,140],
['NVIDIA GeForce GTX 580',3600,270,244,null,160],['NVIDIA GeForce GTX 650',1900,200,64,null,90],
['NVIDIA GeForce GTX 650 Ti',2400,220,110,null,110],['NVIDIA GeForce GTX 650 Ti Boost',2800,240,134,null,130],
['NVIDIA GeForce GTX 660',3000,240,140,null,140],['NVIDIA GeForce GTX 660 Ti',3400,240,150,null,160],
['NVIDIA GeForce GTX 670',4000,240,170,null,180],['NVIDIA GeForce GTX 680',4500,250,195,null,200],
['NVIDIA GeForce GTX 690',4900,280,300,null,280],['NVIDIA GeForce GTX 745',1600,200,55,null,90],
['NVIDIA GeForce GTX 750',1900,190,55,null,120],['NVIDIA GeForce GTX 750 Ti',2000,200,60,null,120],
['NVIDIA GeForce GTX 760',3000,240,170,null,150],['NVIDIA GeForce GTX 760 Ti',2900,240,170,null,150],
['NVIDIA GeForce GTX 770',3800,250,230,null,180],['NVIDIA GeForce GTX 780',4200,270,250,null,220],
['NVIDIA GeForce GTX 780 Ti',4600,270,250,null,260],['NVIDIA GeForce GTX 950',1700,200,90,null,180],
['NVIDIA GeForce GTX 960',2400,250,120,null,180],['NVIDIA GeForce GTX 970',3800,270,145,null,300],
['NVIDIA GeForce GTX 980',4300,270,165,null,380],['NVIDIA GeForce GTX 980 Ti',5200,270,250,null,480],
['NVIDIA GeForce GTX 1050',1900,200,75,null,450],['NVIDIA GeForce GTX 1050 3G',1800,200,75,null,380],
['NVIDIA GeForce GTX 1050 Ti',2500,230,75,null,380],['NVIDIA GeForce GTX 1060 3G',3500,250,120,null,380],
['NVIDIA GeForce GTX 1060 5G',3800,250,120,null,350],['NVIDIA GeForce GTX 1060 6G',4200,250,120,null,400],
['NVIDIA GeForce GTX 1070',5800,270,150,null,600],['NVIDIA GeForce GTX 1070 Ti',6600,270,180,null,750],
['NVIDIA GeForce GTX 1080',7300,270,180,null,900],['NVIDIA GeForce GTX 1080 Ti',9800,270,250,null,1200],
['NVIDIA Titan X (Pascal)',8900,270,250,null,1500],['NVIDIA Titan Xp',10200,270,250,null,1800],
['NVIDIA Titan V',12000,270,250,null,2200],
['NVIDIA GeForce GTX 1630',2900,200,75,700,500],['NVIDIA GeForce GTX 1650',3900,230,75,800,550],
['NVIDIA GeForce GTX 1650 GDDR6',4100,230,75,850,600],['NVIDIA GeForce GTX 1650 Super',4700,230,100,1100,750],
['NVIDIA GeForce GTX 1660',5700,230,120,1000,700],['NVIDIA GeForce GTX 1660 Super',6300,250,125,900,650],
['NVIDIA GeForce GTX 1660 Ti',6500,230,120,1000,700],
['NVIDIA GeForce RTX 2060',8000,230,160,900,700],['NVIDIA GeForce RTX 2060 Super',8800,250,175,1200,850],
['NVIDIA GeForce RTX 2070',9200,250,175,1400,950],['NVIDIA GeForce RTX 2070 Super',10000,270,215,1600,1100],
['NVIDIA GeForce RTX 2080',10800,280,215,1800,1200],['NVIDIA GeForce RTX 2080 Super',11500,280,250,2000,1350],
['NVIDIA GeForce RTX 2080 Ti',13500,280,260,2400,1600],
['NVIDIA GeForce RTX 3050 6G',6300,200,70,1200,900],['NVIDIA GeForce RTX 3050 8G',7200,240,130,1400,1000],
['NVIDIA GeForce RTX 3060 8G',8200,240,170,1500,1150],['NVIDIA GeForce RTX 3060 12G',8900,240,170,1600,1200],
['NVIDIA GeForce RTX 3060 Ti',11700,240,200,1900,1400],['NVIDIA GeForce RTX 3070',13700,280,220,2000,1500],
['NVIDIA GeForce RTX 3070 Ti',14500,280,290,2400,1800],['NVIDIA GeForce RTX 3080 10G',17500,290,320,3000,2200],
['NVIDIA GeForce RTX 3080 12G',18000,290,350,3400,2500],['NVIDIA GeForce RTX 3080 Ti',19500,290,350,4000,3000],
['NVIDIA GeForce RTX 3090',20400,310,350,5500,4200],['NVIDIA GeForce RTX 3090 Ti',22000,320,450,7000,5500],
['NVIDIA GeForce RTX 4060',10600,240,115,2300,1800],['NVIDIA GeForce RTX 4060 Ti 8G',13300,240,160,2800,2200],
['NVIDIA GeForce RTX 4060 Ti 16G',13500,240,165,3200,2600],['NVIDIA GeForce RTX 4070',17800,300,200,4200,3400],
['NVIDIA GeForce RTX 4070 Super',19500,300,220,4800,3900],['NVIDIA GeForce RTX 4070 Ti',21800,320,285,5800,4700],
['NVIDIA GeForce RTX 4070 Ti SUPER',23200,320,285,6500,5200],['NVIDIA GeForce RTX 4080',27600,340,320,8500,7000],
['NVIDIA GeForce RTX 4080 Super',28400,340,320,9000,7500],['NVIDIA GeForce RTX 4090',36900,340,450,22000,18000],
['NVIDIA GeForce RTX 4090 D',34000,340,425,16000,14000],
['NVIDIA GeForce RTX 5050',9500,230,130,2600,2200],['NVIDIA GeForce RTX 5060',13000,245,145,3600,2900],
['NVIDIA GeForce RTX 5060 Ti',15600,245,180,4000,3300],['NVIDIA GeForce RTX 5070',21000,300,250,4900,4200],
['NVIDIA GeForce RTX 5070 Ti',27000,320,300,6300,5400],['NVIDIA GeForce RTX 5080',32100,330,360,12000,10000],
['NVIDIA GeForce RTX 5090',48200,345,575,54000,48000],['NVIDIA GeForce RTX 5090 D',44000,345,575,36000,33000],
['AMD Radeon HD 4350',250,170,20,null,30],['AMD Radeon HD 4650',600,190,48,null,35],
['AMD Radeon HD 4670',700,190,59,null,40],['AMD Radeon HD 4850',1400,230,110,null,60],
['AMD Radeon HD 4870',1600,240,150,null,70],['AMD Radeon HD 5450',250,170,20,null,30],
['AMD Radeon HD 5550',600,190,39,null,35],['AMD Radeon HD 5570',700,190,43,null,38],
['AMD Radeon HD 5670',900,190,64,null,45],['AMD Radeon HD 5750',1300,210,86,null,55],
['AMD Radeon HD 5770',1500,210,108,null,60],['AMD Radeon HD 5830',1900,240,175,null,70],
['AMD Radeon HD 5850',2100,240,151,null,80],['AMD Radeon HD 5870',2400,270,188,null,90],
['AMD Radeon HD 6450',300,170,18,null,30],['AMD Radeon HD 6570',700,180,44,null,40],
['AMD Radeon HD 6670',900,190,66,null,45],['AMD Radeon HD 6750',1300,210,86,null,55],
['AMD Radeon HD 6770',1500,210,108,null,60],['AMD Radeon HD 6790',1800,240,150,null,70],
['AMD Radeon HD 6850',2000,240,127,null,75],['AMD Radeon HD 6870',2300,240,151,null,85],
['AMD Radeon HD 6950',2800,270,200,null,100],['AMD Radeon HD 6970',3100,270,250,null,110],
['AMD Radeon HD 7750',1500,200,55,null,60],['AMD Radeon HD 7770',1800,220,80,null,70],
['AMD Radeon HD 7850',2200,240,130,null,80],['AMD Radeon HD 7870',2600,240,175,null,100],
['AMD Radeon HD 7950',3000,270,200,null,120],['AMD Radeon HD 7970',3400,270,250,null,140],
['AMD Radeon R5 230',300,170,19,null,30],['AMD Radeon R7 240',800,180,30,null,50],
['AMD Radeon R7 250',1000,190,65,null,60],['AMD Radeon R7 260X',1800,220,115,null,80],
['AMD Radeon R7 350',1200,200,75,null,70],['AMD Radeon R7 360',2200,220,100,null,90],
['AMD Radeon R9 270',2600,240,150,null,100],['AMD Radeon R9 270X',2800,240,180,null,110],
['AMD Radeon R9 280X',3200,270,250,null,120],['AMD Radeon R9 290',3800,270,275,null,150],
['AMD Radeon R9 290X',4000,270,290,null,170],['AMD Radeon R9 380',3600,240,190,null,150],
['AMD Radeon R9 380X',3800,240,190,null,160],['AMD Radeon R9 390',4200,270,275,null,180],
['AMD Radeon R9 390X',4500,270,275,null,200],
['AMD Radeon RX 460',3000,200,75,null,150],['AMD Radeon RX 470',3500,240,120,null,200],
['AMD Radeon RX 480',3800,240,150,null,230],['AMD Radeon RX 550',1500,180,50,null,120],
['AMD Radeon RX 560',2600,200,80,null,150],['AMD Radeon RX 570',4000,240,150,null,220],
['AMD Radeon RX 580 8G',4400,250,185,null,280],['AMD Radeon RX 590',4800,250,225,null,300],
['AMD Radeon RX 5500',6000,220,130,null,700],['AMD Radeon RX 5500 XT',6400,220,130,null,750],
['AMD Radeon RX 5600',7200,250,150,null,900],['AMD Radeon RX 5600 XT',7500,250,160,null,950],
['AMD Radeon RX 5700',8200,270,180,null,1100],['AMD Radeon RX 5700 XT',8800,270,225,null,800],
['AMD Radeon VII',12500,270,300,null,1500],['AMD Radeon RX 6400',3800,170,53,700,550],
['AMD Radeon RX 6500 XT',4900,200,107,1000,750],['AMD Radeon RX 6600',8200,230,132,1200,900],
['AMD Radeon RX 6600 XT',9500,240,160,1500,1100],['AMD Radeon RX 6650 XT',9800,240,180,1700,1250],
['AMD Radeon RX 6700',10500,270,175,1800,1300],['AMD Radeon RX 6700 XT',12000,280,230,1800,1300],
['AMD Radeon RX 6750 XT',12500,280,250,2000,1500],['AMD Radeon RX 6800',16000,280,250,2400,1800],
['AMD Radeon RX 6800 XT',18500,320,300,2800,2100],['AMD Radeon RX 6900 XT',19500,320,300,3200,2400],
['AMD Radeon RX 6950 XT',21000,320,335,3500,2700],['AMD Radeon RX 7600',10500,240,165,1900,1500],
['AMD Radeon RX 7600 XT',10800,270,190,2100,1650],['AMD Radeon RX 7700 XT',17000,280,245,2600,2100],
['AMD Radeon RX 7800 XT',19500,320,263,3800,2900],['AMD Radeon RX 7900 GRE',23500,320,260,4000,3200],
['AMD Radeon RX 7900 XT',26500,330,315,4800,3900],['AMD Radeon RX 7900 XTX',29800,340,355,5600,4500],
['AMD Radeon RX 9060 XT',14000,250,160,3200,2800],['AMD Radeon RX 9070',23500,320,220,4499,3900],
['AMD Radeon RX 9070 XT',27500,330,304,5200,4300]
];
function seriesOf(n){
  let m=n.match(/RTX\s?(\d{2})\d{2}/);if(m)return m[1]+'系';
  m=n.match(/GTX\s?(\d{3,4})/);if(m){const d=m[1];return d.length===4?d.slice(0,2)+'系':d.slice(0,1)+'系';}
  m=n.match(/GT\s?(\d{3})/);if(m)return 'GT系';
  m=n.match(/RX\s?(\d{4})/);if(m)return m[1].slice(0,2)+'系';
  if(n.includes('R9'))return 'R9系';if(n.includes('R7'))return 'R7系';
  if(n.includes('HD'))return 'HD系';if(n.includes('Vega')||n.includes('VII'))return 'Vega/VII';
  return '其它';
}
const GEN_SCORE_FIX={'LGA1155':0.68,'LGA1150':0.68,'LGA1151':0.68,'LGA1151V2':0.68,'LGA1200':0.68,
  'LGA2011':0.55,'LGA2011-3':0.55,'AM3+':0.66};
const C=CPU_RAW.map(([n,s,m,t,ig,cs,p,u])=>({n,s,m,t,ig,cs:Math.round(cs*(GEN_SCORE_FIX[s]||1)),p:jitter(p,'c'+n),u:jitter(u,'u'+n)}));

/* 逐颗校准：整代系数压不准的，按真实 Cinebench R23 多核直接覆盖 */
const CPU_SCORE_FIX={'Intel Core i3-8100':3300,'Intel Core i3-9100F':3500,'Intel Core i5-8400':5000,
'Intel Core i5-8500':6000,'Intel Core i5-8600K':5700,'Intel Core i5-9400F':5000,'Intel Core i7-8700':7300,
'Intel Core i7-8700K':7700,'Intel Core i7-9700K':8900,'Intel Core i9-9900':10500,'Intel Core i9-9900K':12400,
'AMD Ryzen 9 7950X':38000,'AMD Ryzen 7 5800X3D':14000,'AMD Ryzen 7 5700X3D':13500,
'AMD Ryzen 5 7600':14500,'AMD Ryzen 5 7600X':15300};
C.forEach(c=>{if(CPU_SCORE_FIX[c.n]!=null)c.cs=CPU_SCORE_FIX[c.n];});
const G=GPU_RAW.map(([n,ts,len,tbp,p,u])=>{
  const o={n,ts,len,tbp,p:jitter(p,'gc'+n),u:jitter(u,'gu'+n)};o.series=seriesOf(n);return o;});
function igScore(c){
  if(!c||!c.ig)return 0;const n=c.n;
  if(n.includes('Ultra'))return 3400;
  if(c.s==='LGA1155')return n.includes('i3')?180:400;
  if(c.s==='LGA1150')return 420;
  if(c.s==='LGA1151')return 530;
  if(c.s==='LGA1151V2')return 560;
  if(c.s==='LGA1200')return n.includes('11')?720:600;
  if(c.s==='LGA1700')return n.includes('i3')?800:950;
  // AM4 的 G 系列、速龙都能输出画面，未单独定档的核显按现有入门档估算。
  if(c.s==='AM4')return n.includes('5600G')?1500:500;
  if(c.s==='AM5')return 900;
  return 0;
}
const CHIPSET=[
['H61','LGA1155','DDR3',2,16,'MATX',0,4,1,130,30,'—'],['B75','LGA1155','DDR3',4,32,'MATX',0,4,1,228,65,'—'],
['Z77','LGA1155','DDR3',4,32,'ATX',0,6,2,250,75,'—'],['H81','LGA1150','DDR3',2,16,'MATX',0,4,1,143,45,'—'],
['H97','LGA1150','DDR3',4,32,'MATX',1,6,2,249,150,'PCIe 3.0×4'],
['B85','LGA1150','DDR3',4,32,'MATX',0,4,1,143,65,'—'],['Z97','LGA1150','DDR3',4,32,'ATX',1,6,2,249,90,'PCIe 2.0×2'],
['H110','LGA1151','DDR4',2,32,'MATX',0,4,1,135,0,'—'],
['B150','LGA1151','DDR4',4,64,'MATX',1,6,2,144,0,'PCIe 3.0×4'],
['Z170','LGA1151','DDR4',4,64,'ATX',2,6,3,136,0,'PCIe 3.0×4'],
['H270','LGA1151','DDR4',4,64,'ATX',2,6,2,166,0,'PCIe 3.0×4'],
['B250','LGA1151','DDR4',4,64,'MATX',1,4,1,161,0,'PCIe 3.0×4'],['Z270','LGA1151','DDR4',4,64,'ATX',2,6,2,176,0,'PCIe 3.0×4'],
['H311','LGA1151V2','DDR3',2,16,'MATX',1,4,2,294,0,'—'],
['B365','LGA1151V2','DDR4',4,64,'MATX',2,6,2,0,219,'PCIe 3.0×4'],
['Z370','LGA1151V2','DDR4',4,64,'ATX',2,6,3,0,249,'PCIe 3.0×4'],
['B360','LGA1151V2','DDR4',4,64,'MATX',1,4,1,350,250,'PCIe 3.0×4'],['Z390','LGA1151V2','DDR4',4,128,'ATX',2,6,2,700,500,'PCIe 3.0×4'],
['H410','LGA1200','DDR4',2,64,'MATX',1,4,1,217,140,'PCIe 3.0×4'],
['H510','LGA1200','DDR4',2,64,'MATX',1,4,2,0,179,'PCIe 3.0×4'],
['B560','LGA1200','DDR4',4,64,'MATX',2,6,2,0,209,'PCIe 4.0×4'],['B460','LGA1200','DDR4',4,128,'MATX',2,4,1,227,180,'PCIe 3.0×4'],
['Z490','LGA1200','DDR4',4,128,'ATX',2,6,2,900,650,'PCIe 3.0×4'],['H610','LGA1700','DDR4',2,64,'MATX',1,4,1,400,300,'PCIe 3.0×4'],
['B660','LGA1700','DDR4',4,128,'ATX',2,4,2,650,500,'PCIe 4.0×4'],['B760','LGA1700','DDR5',4,192,'ATX',3,4,2,384,300,'PCIe 4.0×4'],
['Z790','LGA1700','DDR5',4,192,'ATX',4,4,2,1500,1100,'PCIe 5.0×4 + 4.0×4'],['H810','LGA1851','DDR5',2,96,'MATX',1,2,2,600,450,'PCIe 4.0×4'],['B860','LGA1851','DDR5',4,192,'ATX',3,4,2,1600,1300,'PCIe 5.0×4'],
['Z890','LGA1851','DDR5',4,192,'ATX',4,6,3,2500,2000,'PCIe 5.0×4 + 4.0×4'],
['X99M-D3','LGA2011-3','DDR3',4,64,'MATX',1,3,1,208,110,'PCIe 3.0×4'],
['X99M-D4','LGA2011-3','DDR4',4,64,'MATX',1,4,2,208,150,'PCIe 3.0×4'],
['X99D3','LGA2011-3','DDR3',4,128,'ATX',0,6,2,399,210,'—'],
['X99','LGA2011-3','DDR4',8,256,'ATX',1,6,3,399,270,'PCIe 3.0×4'],
['A520','AM4','DDR4',4,64,'MATX',1,4,2,0,245,'PCIe 3.0×4'],
['A320','AM4','DDR4',2,64,'MATX',1,4,1,200,150,'PCIe 3.0×4'],
['B450','AM4','DDR4',4,128,'MATX',1,4,1,350,250,'PCIe 3.0×4'],['B550','AM4','DDR4',4,128,'ATX',2,6,2,600,450,'PCIe 4.0×4'],
['X570','AM4','DDR4',4,128,'ATX',2,6,2,900,650,'PCIe 4.0×4'],['A620','AM5','DDR5',2,96,'MATX',1,4,2,600,480,'PCIe 4.0×4'],
['B650','AM5','DDR5',4,192,'ATX',3,4,2,1100,850,'PCIe 5.0×4'],['X670E','AM5','DDR5',4,192,'ATX',4,6,3,2200,1700,'PCIe 5.0×4 ×2'],
['TRX40','TRX40','DDR4',8,256,'EATX',2,8,3,3000,2200,'PCIe 4.0×4'],
['X299','LGA2066','DDR4',8,256,'ATX',3,8,4,2600,1900,'PCIe 3.0×4'],
['X399','TR4','DDR4',8,128,'ATX',2,8,4,2200,1500,'PCIe 3.0×4'],
['TRX50','sTR5','DDR5',4,512,'ATX',3,8,4,6000,5000,'PCIe 5.0×4'],['SP3','SP3','DDR4',8,1024,'EATX',2,8,3,4000,3200,'PCIe 4.0×4'],
['SP5','SP5','DDR5',12,1536,'EATX',2,8,3,6000,5000,'PCIe 5.0×4'],['970','AM3+','DDR3',4,32,'ATX',0,6,2,180,120,'—'],['760G','AM3+','DDR3',2,16,'MATX',0,4,2,0,60,'—']];
/* 主板按闲鱼实测校准（2026-10-27）：H610 159 / H81 55 / B450 138 / B550 254 / X570 452 / B660 480，
   其余芯片组样本被配件污染，统一用 0.58（可靠样本比值中位）。 */
const MB_FIX={'H610':0.53,'B450':0.55,'B550':0.56,'X570':0.70,'B660':0.90,'H61':1,'B75':1,'Z77':1,'H81':1,'B85':1,'Z97':1,'H110':1,'B150':1,'Z170':1,'H270':1,'B250':1,'Z270':1,'H310':1,'H311':1,'X99M-D3':1,'X99M-D4':1,'X99D3':1,'X99':1,'H410':1,'B460':1,'B760':1};
const MB_BRANDS=['ASUS 华硕','MSI 微星','ASRock 华擎','七彩虹','铭瑄','昂达','映泰','蓝宝石','影驰',
'索泰','盈通','梅捷','翔升','精粤','磐正','顶星','超微','泰安','信步'];
const MB_DEAD=['B360','Z390','Z490','X79'];
const B=[];
const BOARD_MODELS={
'H61':["劲鲨 H61M-I", "精粤 H61M-G", "华硕 P8H61-M LX", "技嘉 GA-H61M-S2P", "微星 H61M-P31"],
'B75':["华南 B75", "精粤 B75M-VH PLUS", "华硕 P8B75-M", "技嘉 B75M-D3V", "华擎 B75M-DGS"],
'Z77':["华硕 P8Z77-V LX", "技嘉 Z77X-D3H", "微星 Z77A-G43", "华擎 Z77 Extreme4", "七彩虹 战斧C.Z77 V20"],
'H97':["精粤 H97M-VH PLUS", "精粤 H97I-PLUS", "华硕 H97M-E", "技嘉 H97M-D3H", "微星 H97M-G43"],
'H81':["精粤 H81M-H", "华南 H81 PLUS", "华硕 H81M-K", "技嘉 H81M-DS2", "微星 H81M-P33", "华擎 H81M-VG4"],
'B85':['精粤 B85M-VDH','铭瑄 B85M-VDH R2.0','华南 B85','华南 B85-ITX','华硕 B85M-G','技嘉 B85M-D3H','微星 B85M-E45'],
'Z97':["华硕 Z97-A", "技嘉 Z97X-UD3H", "微星 Z97-G43", "七彩虹 战斧C.Z97 X5"],
'H110':["铭瑄 MS-H110M", "七彩虹 H110M-D4", "微星 H110M-D4", "技嘉 H110M-D4", "华硕 H110M-D4"],
'B150':["铭瑄 MS-B150M", "七彩虹 B150M-D4", "微星 B150M-D4", "技嘉 B150M-D4", "华硕 B150M-D4"],
'Z170':["七彩虹 Z170-D4", "微星 Z170-D4", "技嘉 Z170-D4", "华硕 Z170-D4", "华擎 Z170-D4"],
'H270':["七彩虹 H270-D4", "微星 H270-D4", "技嘉 H270-D4", "华硕 H270-D4", "华擎 H270-D4"],
'B250':["华硕 PRIME B250M-K", "技嘉 B250M-D3H", "微星 B250M PRO-VD", "华擎 B250M-HDV", "铭瑄 MS-挑战者 B250M"],
'Z270':["华硕 STRIX Z270E", "技嘉 Z270X-UD3", "微星 Z270 GAMING PRO", "华擎 Z270 Extreme4", "七彩虹 战斧C.Z270"],
'B360':['华硕 EX-B360M-V3','技嘉 B360M-DS3H','微星 B360M MORTAR','华擎 B360M Pro4','铭瑄 MS-挑战者 B360M'],
'Z390':["华硕 ROG STRIX Z390-E", "技嘉 Z390 AORUS ELITE", "微星 MPG Z390 GAMING EDGE", "华擎 Z390 Taichi", "七彩虹 CVN Z390M"],
'H410':["华硕 PRIME H410M-K", "技嘉 H410M-H", "微星 H410M PRO", "华擎 H410M-HDV", "铭瑄 MS-挑战者 H410M","华擎 H410M-ITX/ac"],
'B460':['华硕 PRIME B460M-K','技嘉 B460M-DS3H','微星 B460M MORTAR','华擎 B460M Pro4','铭瑄 MS-挑战者 B460M','华硕 TUF GAMING B460M-PLUS','微星 B460M PRO-VDH WIFI'],
'Z490':['华硕 ROG STRIX Z490-A','技嘉 Z490 AORUS ELITE','微星 MPG Z490 GAMING PLUS','华擎 Z490 Phantom Gaming 4','七彩虹 CVN Z490'],
'H610':["华硕 PRIME H610M-E D4", "技嘉 H610M H", "微星 PRO H610M-E", "华擎 H610M-HDV", "铭瑄 MS-挑战者 H610M","华硕 PRIME H610M-F D4","昂达 H610-VH4-B","精粤 H610M-D PLUS","精粤 H610M-K","精粤 H610M-E","精粤 H610M-GAMING","精粤 H610M-GAMING WIFI"],
'B660':["华硕 EX-B660M-V5 D4", "技嘉 B660M DS3H", "微星 PRO B660M-A", "华擎 B660M Pro RS", "铭瑄 MS-挑战者 B660M-K","铭瑄 MS-挑战者 B660M-F","七彩虹 网驰 B660M-G DELUXE V20","华硕 B660M-T D4","华硕 EX-B660M-V5 PRO D4"],
'B760':["华硕 PRIME B760M-K D4", "技嘉 B760M DS3H", "微星 MAG B760M MORTAR WIFI D5", "华擎 B760M Pro RS", "铭瑄 MS-终结者 B760M","华硕 EX-B760M-V5 D4","华硕 B760M-AYW WIFI D4","昂达 B760E-B","微星 B760M BOMBER WIFI D5"],
'Z790':["华硕 ROG STRIX Z790-A GAMING WIFI", "技嘉 Z790 AORUS ELITE", "微星 MPG Z790 EDGE WIFI", "华擎 Z790 Steel Legend WiFi", "七彩虹 CVN Z790D5 GAMING FROZEN V20","华硕 PRIME Z790-P WIFI","华硕 PRIME Z790M-PLUS","华硕 ROG STRIX Z790-I GAMING WIFI"],
'H810':["铭瑄 MS-Challenger H810M-K WIFI","铭瑄 MS-eSport H810M WIFI ICE","铭瑄 MS-Challenger H810ITX WIFI"],
'B860':["华硕 TUF GAMING B860M-PLUS WIFI", "技嘉 B860M DS3H", "微星 PRO B860M-B WIFI", "华擎 B860M Pro RS WiFi", "铭瑄 MS-Terminator B860M WIFI","七彩虹 BATTLE-AX B860M-PLUS S WIFI7 V20","七彩虹 BATTLE-AX B860M-PLUS WIFI V20","七彩虹 BATTLE-AX B860M-WHITE WIFI V20","七彩虹 BATTLE-AX B860M-E WIFI V20","七彩虹 BATTLE-AX B860M-P WIFI V20","七彩虹 CVN B860I GAMING FROZEN V20","七彩虹 CVN B860M GAMING FROZEN V20","微星 B860M GAMING PLUS WIFI6E","微星 MAG B860M MORTAR WIFI","华擎 B860M-X WiFi","华擎 B860M-H2"],
'Z890':["华硕 ROG STRIX Z890-A", "技嘉 Z890 AORUS ELITE", "微星 MPG Z890 EDGE", "华擎 Z890 Steel Legend", "七彩虹 CVN Z890M", "微星 PRO Z890-P WIFI6E"],
'X99M-D3':["精粤 X99M-D D3", "华南 X99-4MT V2.0", "华南 X99-P4T"],
'X99M-D4':["精粤 X99M-G D4/ARGB", "华南 X99-4MF PLUS", "华南 X99M-F"],
'X99D3':["华南 X99-CD3 GAMING", "华南 X99-T8 GAMING V6.0", "精粤 X99-TI D3 PLUS"],
'X99':["华南 X99-F8 V6.0", "华南 X99-CD4 GAMING", "精粤 X99-TI D4 PLUS"],
'A320':["华硕 PRIME A320M-K", "技嘉 A320M-S2H", "微星 A320M-A PRO", "华擎 A320M-HDV", "七彩虹 断剑C.A320M"],
'B450':['华硕 TUF B450M-PRO','技嘉 B450M DS3H','微星 B450M MORTAR','华擎 B450M Pro4','梅捷 SY-狂龙 B450M','精粤 B450M PRO','精粤 B450I-PLUS'],
'B550':['华硕 TUF B550M-PLUS','技嘉 B550M AORUS ELITE','微星 B550M MORTAR','华擎 B550M Pro4','铭瑄 MS-终结者 B550M','七彩虹 战斧 B550M-GAMING WIFI6E V14','精粤 B550M PRO','精粤 B550M GAMING ARGB','精粤 B550I GAMING'],
'X570':['华硕 TUF X570-PLUS','技嘉 X570 AORUS ELITE','微星 MPG X570 GAMING EDGE','华擎 X570 Steel Legend','七彩虹 CVN X570','华硕 PRIME X570-P'],
'A620':["华硕 PRIME A620M-K", "技嘉 A620M S2H", "微星 PRO A620M-E", "铭瑄 MS-挑战者 A620M", "华硕 A620M-AYW WIFI"],
'B650':["华硕 TUF GAMING B650M-PLUS WIFI", "技嘉 B650M DS3H", "微星 MAG B650M MORTAR WIFI", "铭瑄 MS-Terminator B650M WIFI6", "华硕 ROG STRIX B650-A GAMING WIFI", "华硕 B650M-AYW WIFI", "华硕 TUF GAMING B650M-E WIFI", "微星 B650M GAMING WIFI", "精粤 B650M-D", "精粤 B650I Night Devil V2.3", "铭瑄 MS-Challenger B650M-K WIFI"],
'X670E':["华硕 ROG STRIX X670E-A", "技嘉 X670E AORUS ELITE", "微星 MPG X670E CARBON WIFI", "华擎 X670E Taichi"],
'TRX40':["华硕 ROG ZENITH II EXTREME", "技嘉 TRX40 AORUS MASTER", "微星 TRX40 PRO", "华擎 TRX40 Creator", "超微 M12SWA-TF"],
'SP3':["超微 H11DSi", "华硕 KRPA-U16", "泰安 S8030", "超微 H11SSL-i", "超微 H12SSL-i"],
'SP5':["超微 H13SSL-N", "华硕 K14PA-U12", "泰安 S8050", "超微 H13DSH", "华硕 K14PP-D16"],
'970':['华硕 M5A97 R2.0','技嘉 970A-DS3P','华擎 970 Pro3','七彩虹 战斧C.A970 X5 V14'],
'990FX':["华硕 CROSSHAIR V FORMULA", "技嘉 990FXA-UD3", "微星 990FXA-GD65", "华擎 990FX Extreme3", "七彩虹 战斧C.A990FX"],
'H311':['华南 H311-VHD3','华南 H311-D3','精粤 H311M-HD4','精粤 H311i-PLUS','劲鲨 H311M-K'],
'X299':['华硕 PRIME X299-A II','技嘉 X299 UD4','微星 X299 SLI PLUS','华擎 X299 Taichi CLX','华硕 PRIME X299-DELUXE'],
'X399':['华硕 ROG ZENITH EXTREME','技嘉 X399 AORUS XTREME','微星 X399 SLI PLUS','华擎 X399 Taichi'],
'TRX50':['华硕 Pro WS TRX50-SAGE WIFI','技嘉 TRX50 AERO D','华硕 Pro WS TRX50-SAGE WIFI','华擎 TRX50 WS'],
'760G':["微星 760GM-P23 (FX)", "华硕 M5A78L-M LX3"],
'H510':['华硕 PRIME H510M-F','微星 H510M PRO','七彩虹 H510M-D M.2','华擎 H510M-HDV/M.2','华擎 H510M-ITX/ac','微星 H510I PRO WIFI','铭瑄 MS-挑战者 H510ITX','七彩虹 CVN H510I GAMING V20'],
'B560':['华硕 PRIME B560M-K','技嘉 B560M DS3H','七彩虹 B560M-D PRO'],
'B365':['华擎 B365M Pro4','七彩虹 B365M','华擎 B365M-HDV','华硕 PRIME B365M-A'],
'Z370':['华硕 PRIME Z370-A','华硕 PRIME Z370-P','微星 Z370-OC PRO','微星 Z370M MORTAR','华硕 ROG STRIX Z370-E'],
'A520':['华硕 PRIME A520M-K','昂达 A520-VH','精粤 A520M-K','华擎 A520M-ITX/ac','昂达 A520SD4-ITX']
};
const _MPF=[1.0,0.95,1.1,0.9,1.05];
CHIPSET.forEach(([cs,s,m,dimm,max,ff,m2,sata,pcie,p,u,m2spec])=>{
  let list=BOARD_MODELS[cs]||[cs];
    /* 9 代及以下每芯片组最多 4 张：1 张新板品牌 + 3 张一线 */
  if(['LGA1155','LGA1150','LGA1151','LGA1151V2'].includes(s)){
    const isNew=x=>/^(华南|精粤|劲鲨)/.test(x);
    const ITX_ALWAYS=['华南 B85-ITX','精粤 B450I-PLUS','精粤 B550I GAMING','劲鲨 H61M-I','精粤 H97I-PLUS'];
    const kept=[...list.filter(isNew).slice(0,1),...list.filter(x=>!isNew(x)).slice(0,3)];
    list=[...kept,...list.filter(x=>ITX_ALWAYS.includes(x)&&!kept.includes(x))];
  }
  const MB_DROP=new Set(["七彩虹 H270-D4","七彩虹 CVN Z490","华南 X99M-D3","华南 X99M-D4","梅捷 SY-狂龙 B450M","铭瑄 MS-终结者 B550M","技嘉 X570 AORUS ELITE","技嘉 A620M S2H","铭瑄 MS-挑战者 A620M","铭瑄 MS-终结者 B650M","华硕 ROG STRIX X670E-A","技嘉 X670E AORUS ELITE","七彩虹 CVN X670E","超微 M12SWA-TF","泰安 S8030","泰安 S8050","华硕 K14PP-D16","七彩虹 战斧C.A990FX","七彩虹 CVN X570","微星 PRO H610M-E","华擎 H610M-HDV","华硕 PRIME H610M-F D4","精粤 H610M-K","精粤 H610M-E","精粤 H610M-GAMING","精粤 H610M-GAMING WIFI","微星 PRO B660M-A","华擎 B660M Pro RS","铭瑄 MS-挑战者 B660M-F","华硕 EX-B660M-V5 PRO D4","华擎 B760M Pro RS","铭瑄 MS-终结者 B760M","华硕 B760M-AYW WIFI D4","华擎 Z790 Steel Legend WiFi","七彩虹 CVN Z790D5","七彩虹 CVN Z790D5 GAMING FROZEN V20","微星 MPG Z790 EDGE WIFI","华硕 B660M-T D4","华硕 PRIME B760M-K D4","七彩虹 BATTLE-AX B860M-PLUS WIFI V20","七彩虹 BATTLE-AX B860M-WHITE WIFI V20","七彩虹 BATTLE-AX B860M-P WIFI V20","七彩虹 CVN B860M GAMING FROZEN V20","微星 B860M GAMING PLUS WIFI6E","华擎 B860M-H2","微星 MPG Z890 EDGE","华擎 A620M-HDV","华擎 B650M Pro RS"]);
  const MB_RENAME={"铭瑄 B85M-VDH R2.0": "微星 B85M-E45", "微星 Z170-D4": "华硕 Z170-AR", "华南 X99-F8": "华南 X99-F8 V6.0", "华南 X99-CD4": "华南 X99-CD4 GAMING", "华南 X99-CD3": "华南 X99-CD3 GAMING", "华南 X99-T8": "华南 X99-T8 GAMING V6.0", "华南 X99-TF": "华南 X99-TF GAMING V6.0", "华南 X99-4MT": "华南 X99-4MT V2.0", "华南 X99-4MF": "华南 X99-4MF PLUS", "华南 X99-8D3": "华南 X99-8D3 PRO", "华南 X99-8D": "华南 X10X99-8D", "华南 X99-MTF": "华南 X99-MTF V1.0", "华南 H311-VHD3": "华南 H311 VHD3", "华南 H311-D3": "华南 H311-D3 V2.0", "MS-终结者 B760M": "MS-Terminator B760M D4", "MS-终结者 B860M": "MS-Terminator B860M", "MS-H110M": "MS-H110M 全固版", "MS-B150M": "MS-B150M Combo", "铭瑄 MS-终结者 B760M": "铭瑄 MS-Terminator B760M D4", "铭瑄 MS-终结者 B860M": "铭瑄 MS-Terminator B860M", "铭瑄 MS-H110M": "铭瑄 MS-H110M 全固版", "铭瑄 MS-B150M": "铭瑄 MS-B150M Combo", "七彩虹 H110M-D4": "七彩虹 C.H110M-K 全固态版 V20", "七彩虹 B150M-D4": "七彩虹 战斧C.B150M-D 魔音版 V22", "七彩虹 Z170-D4": "七彩虹 战斧C.Z170 魔音版 V21", "七彩虹 B365M": "七彩虹 战斧B365M-D 魔音版 V20", "微星 H270-D4": "微星 H270 PC MATE", "华硕 STRIX Z270E": "华硕 ROG STRIX Z270E GAMING", "华硕 ROG STRIX Z390-E": "华硕 ROG STRIX Z390-E GAMING", "微星 MPG Z390 GAMING EDGE": "微星 MPG Z390 GAMING EDGE AC", "精粤 A520M-K": "精粤 A520M-H", "华擎 B550M Pro4": "华擎 B550M-HDV"};
  list=list.filter(x=>!MB_DROP.has(x)).map(x=>MB_RENAME[x]||x);
  list.forEach((nm,i)=>{
    const f=_MPF[i%5];
    /* 按型号细分规格：小-* 板多为 2 槽、中高端 4 槽 / 更多 M.2 与 PCIe */
    let _dim=dimm,_max=max,_ff=ff,_m2=m2,_sata=sata,_pcie=pcie;
    if(/(M-K|M-E|M-H|M-D|M-A|HDV|DGS|S2P|S2H|P31|E33|H61V|H55|V 全固|H81M|H61M)/.test(nm)&&!/X99/.test(nm)){_dim=Math.min(_dim,2);_max=Math.min(_max,64);_sata=Math.min(_sata,4);_pcie=Math.min(_pcie,2);}
    if(/(DS3H|MORTAR|PRO4|Pro RS|Steel Legend|AORUS|TUF|Extreme4|Taichi|EDGE|CARBON|ZENITH|PRIME [BZX][0-9])/.test(nm)){_m2=Math.max(_m2,2);_sata=Math.max(_sata,6);_pcie=Math.max(_pcie,3);}
    if(/^(Z790|Z890|X670E|X570|Z97|Z490|Z390|Z270|Z77)/.test(nm.split(' ').pop())){_m2=Math.max(_m2,2);_pcie=Math.max(_pcie,3);}
    if(/(ITX|H97I|B85-ITX)/.test(nm)){_dim=Math.min(_dim,2);_ff='ITX';_pcie=Math.min(_pcie,1);}
    else if(/(H610M|B660M|B760M|B650M|B450M|B550M|A620M|A320M|H81M|B85M|H97M|B250M|B460M|H410M|Z390M|B360M|B75M|H61M|X570M)/.test(nm)){_ff='MATX';}
    B.push({n:nm,s,m,dimm:_dim,max:_max,ff:_ff,m2:_m2,sata:_sata,pcie:_pcie,m2spec,
      p:MB_DEAD.includes(cs)?null:jitter(R2(p*f*(MB_FIX[cs]||0.58),1),'mb'+cs+i),
      u:jitter(R2(u*f*(MB_FIX[cs]||0.58),1),'mbu'+cs+i)});
  });
});
const RAM_BRANDS=['金士顿','威刚','海盗船','芝奇','光威','英睿达','金百达','影驰','宇瞻','十铨',
'阿斯加特','朗科','玖合','金泰克','协德'];
/* 内存：代际 × 容量 × 频率（频率按真实产品线，价格随频率上浮） */
const RAM_TIERS=[
 ['DDR3',4,[1333,1600]],['DDR3',8,[1600]],   /* DDR3 不出 16G（用户 2026-11-03 定） */
 ['DDR4',8,[2666,3000,3200]],['DDR4',16,[3000,3200,3600]],['DDR4',32,[3200,3600]],
 ['DDR5',16,[4800,5600,6000]],['DDR5',24,[6000]],['DDR5',32,[5600,6000,6400]],['DDR5',64,[6000]]
];
const RAM_BASEU={'DDR3':{4:22,8:42},'DDR4':{8:240,16:460,32:900},'DDR5':{16:1300,24:1800,32:2450,64:4700}};
const RAM_BASEP={'DDR4':{8:360,16:700,32:1400},'DDR5':{16:1700,32:3300,64:6400}};
const RAM_REF={'DDR3':1600,'DDR4':3200,'DDR5':6000};
/* 时序：同一代里 CL 越低越贵，用价格把「旗舰 / 中端 / 低端」拉开
   定价与商店里的产品线标签分别处理。 */
const RAM_CL={'DDR3':{1333:11,1600:11},'DDR4':{2666:19,3000:18,3200:16,3600:16},
              'DDR5':{4800:40,5600:36,6000:30,6400:32}};
const RAM_CL_REF={'DDR3':11,'DDR4':16,'DDR5':32};
const RAM_SPECS=[];
const M=[];
RAM_BRANDS.forEach((br)=>RAM_TIERS.forEach(([mem,cap,freqs],ti)=>freqs.forEach((mhz,fi)=>{
  const ki=ti*7+fi, rj=rngFrom(hash(br+ki)),jf=0.92+rj()*0.22;
  const fk=1+(mhz-RAM_REF[mem])*0.00035;
  const baseU=RAM_BASEU[mem][cap]||100, baseP=(RAM_BASEP[mem]||{})[cap];
  const cl=(RAM_CL[mem]||{})[mhz]||0;
  /* CL 比同代参考值低 → 更贵；高 → 更便宜（±20% 以内） */
  const ck=cl?(1+((RAM_CL_REF[mem]||cl)-cl)*0.02):1;
  M.push({n:`${br} ${mem} ${mhz} ${cap}G 单条`,m:mem,cap,mhz,st:1,cl,
    p:baseP?jitter(R2(baseP*fk*jf*ck,1),'r'+br+ki):null,
    u:jitter(R2(baseU*fk*jf*ck,1),'ru'+br+ki)});
})));
/* ===== 套条：两根一起卖（mult=2），占两个内存槽，工作台照片直接是插好两条的样子 =====
   ① 结构性套条：DDR4/DDR5 每个规格都有一条「16G×2」的版本，价 = 两条单条的价，不另外估溢价。
   ② RAM_FLAG：用户 2026-11-03 淘宝实拍价的旗舰条（大牌 + 海力士 A-die），只卖全新。 */
const MK=[];
M.slice().forEach(x=>{
  if(x.m!=='DDR4'&&x.m!=='DDR5')return;
  MK.push({n:x.n.replace(/ \d+G 单条$/,' '+x.cap+'G×2 套条'),m:x.m,mult:2,kit:1,cap:x.cap,mhz:x.mhz,st:1,cl:x.cl,
    p:x.p==null?null:R2(x.p*2,1),u:x.u==null?null:R2(x.u*2,1)});
});
/* 实拍单条（¥1584 / ¥1665）—— 不进上面那轮，免得再凭空调出个两倍价的套条 */
M.push({n:'十铨 引领者 DDR5 6000 16G 单条',m:'DDR5',cap:16,mhz:6000,st:1,cl:30,p:1584,u:null,flag:1});
M.push({n:'玖合 玲珑 DDR5 6000 16G 单条',m:'DDR5',cap:16,mhz:6000,st:1,cl:28,p:1665,u:null,flag:1});
M.push({n:'云彣 绫龙 DDR5 6000 24G 单条',m:'DDR5',cap:24,mhz:6000,st:1,cl:38,p:1949,u:null,flag:1});
[['威刚','XPG 威龙',28,4239],['阿斯加特','吹雪联名二代',0,3999],['光威','神武RGB',28,3899],
 ['金百达','星刃',0,3878],['铭瑄','暗耀D5',28,3375],['科赋','BOLT V',28,3421]].forEach(function(f){
  MK.push({n:f[0]+' '+f[1]+' DDR5 6000 16G×2 套条',m:'DDR5',cap:16,mhz:6000,st:1,cl:f[2],
    mult:2,kit:1,flag:1,p:f[3],u:null});
});
/* 24G×2（48G）套条：2026-11-03 用户淘宝实拍价，只留能看清型号的 */
[['威刚','XPG D300G 吹雪',28,3847],['威刚','XPG 龙耀',28,3689],
 ['十铨','引领者',28,4380],['阿斯加特','女武神二代',28,4499],
 ['海姆达尔','黑',36,4399]].forEach(f=>{
  MK.push({n:f[0]+' '+f[1]+' DDR5 6000 24G×2 套条',m:'DDR5',cap:24,mhz:6000,st:1,cl:f[2],
    mult:2,kit:1,flag:1,p:f[3],u:null});
});
MK.forEach(x=>M.push(x));

/* 品牌系数按闲鱼实测（650W：海韵GX 400 / 振华 182 / 长城 115 / 酷冷 99 / 杂牌 87）重排 */
const PSU_BRANDS=[['海韵','PRIME',1.5],['海韵','FOCUS GX',1.36],['鑫谷','昆仑',0.85],['全汉','MEGA',0.68],
['振华','卓凌',0.62],['微星','MAG',0.51],['安钛克','NE',0.44],['先马','XP',0.41],['长城','GX+',0.39],
['鑫谷','GM',0.37],['长城','猎金',0.34],['先马','黑钻',0.34],['酷冷至尊','MWE',0.34],['航嘉','MVP',0.31],
['利民','TR',0.27],['爱国者','ES',0.24],
['超频三','KF',0.33],['九州风神','DQ',0.47],['航嘉','WD',0.36],['Tt','SMART',0.44]];
const PSU_WATT=[200,250,300,350,400,450,500,550,650,750,850,1000,1200,1600];
const P=[];
PSU_BRANDS.forEach(([br,series,f])=>PSU_WATT.forEach((w,wi)=>{
  const base=w<=350?(w*0.55+30):(w*0.62+60);
  const rj=rngFrom(hash(br+wi)),price=R2(base*f*(0.95+rj()*0.2),1);
  P.push({n:`${br} ${series} ${w}W`,w,p:jitter(price,'p'+br+wi),u:jitter(R2(price*0.68,1),'pu'+br+wi)});
}));
/* 真实电源（替换「艾湾 GD」「雅浚 XF」两条虚构系列）。新价=2026-10 京东到手价，二手为估算。 */
const REAL_PSU=[
 {n:'长城 GW-ATX200JD',w:200,p:99,u:60},{n:'大水牛 劲强250',w:250,p:99,u:55},
 {n:'航嘉 JUMPER300',w:300,p:161,u:95},{n:'长城 HOPE350',w:350,p:170,u:100},
 {n:'长城 HOPE400',w:400,p:179,u:105},{n:'航嘉 JUMPER450',w:450,p:189,u:110},
 {n:'长城 HOPE500',w:500,p:179,u:105},{n:'长城 X550',w:550,p:293,u:170},
 {n:'长城 HOPE650',w:650,p:236,u:140},{n:'九州风神 PQ650G',w:650,p:295,u:180},
 {n:'长城 HOPE750',w:750,p:289,u:170},{n:'长城 F7',w:750,p:407,u:250},
 {n:'九州风神 PQ750G',w:750,p:417,u:250},{n:'长城 F8',w:850,p:458,u:280},
 {n:'九州风神 PQ850G',w:850,p:455,u:280},{n:'长城 F10',w:1000,p:505,u:310},
 {n:'九州风神 PQ1000G',w:1000,p:522,u:320},{n:'长城 F12',w:1200,p:589,u:360},
 {n:'九州风神 PQ1200G',w:1200,p:560,u:350},{n:'长城 F16',w:1600,p:1187,u:750}
];
REAL_PSU.forEach(x=>P.push(x));
const CASE_BRANDS=['酷冷至尊','先马','爱国者','乔思伯','追风者','联力','长城','鑫谷','银欣','游戏悍将',
'安钛克','航嘉','大水牛','金河田','Tt','NZXT','分形工艺','海盗船'];
const CASE_TYPE=[['薄铁皮办公箱',['MATX'],280,150,0,2,75],['M-ATX 入门侧透',['MATX','ITX'],330,160,240,2,150],
['M-ATX 静音',['MATX','ITX'],320,165,240,2,230],['M-ATX 海景房',['MATX','ITX'],350,165,240,2,430],
['ITX 迷你',['ITX'],200,70,0,1,110],['ITX 侧透',['ITX'],320,150,240,1,520],
['ITX 开放式',['ITX'],330,160,0,1,350],['ATX 中塔入门',['ATX','MATX','ITX'],330,160,240,3,180],
['ATX 中塔主流',['ATX','MATX','ITX'],380,170,360,3,380],['ATX 海景房',['EATX','ATX','MATX','ITX'],420,167,420,3,850],
['全塔入门',['EATX','ATX','MATX'],400,180,360,6,500],['全塔高端',['EATX','ATX','MATX'],430,190,420,6,2200]];
const K=[];   /* 机箱数据统一由下面的 REAL_CASES 提供（见「真实型号覆盖」段） */
const COOL_TYPE=[['廉价下压散热（60W级）',60,48,0,10],['原装风冷（70W级）',70,52,0,18],['双热管下压（95W）',95,55,0,35],
['四热管单塔（130W）',130,150,0,65],['六热管单塔（180W）',180,160,0,100],['双塔风冷（250W）',250,165,0,130],
['240 一体水冷（220W）',220,0,240,280],['360 一体水冷（320W）',320,0,360,450]];
const COOL_BRANDS=['酷冷至尊','利民','九州风神','超频三','乔思伯','ID-COOLING','猫头鹰','安钛克','微星','冰曼',
'采融','大镰刀','瓦尔基里','雅浚','几何未来','恩杰','追风者','先马'];
const STD_SOCKETS=['AM4','AM5','AM3+','TRX40','LGA1155','LGA1150','LGA1151','LGA1151V2','LGA1200','LGA1700','LGA1851','LGA2066','TR4','sTR5'];
const H=[];
COOL_BRANDS.forEach((br)=>COOL_TYPE.forEach(([tn,cap,h,rad,base],ti)=>{
  const rj=rngFrom(hash(br+ti+'v2')),price=R2(base*(0.85+rj()*0.4),1);
  H.push({n:`${br} ${tn}`,cap,h,rad,s:STD_SOCKETS,p:jitter(price,'h'+br+ti),u:jitter(R2(price*0.7,1),'hu'+br+ti)});
}));
[['服务器风冷 SP3',400,120,0,['SP3','SP5','LGA2011','LGA2011-3'],400],['服务器风冷 SP5',450,125,0,['SP3','SP5'],600],
['LGA2011 专用风冷',300,140,0,['LGA2011','LGA2011-3'],300]]
.forEach(([n,cap,h,rad,s,p])=>H.push({n,cap,h,rad,s,p:jitter(p,'hs'+n),u:jitter(R2(p*0.75,1),'hsu'+n)}));

/* ===== 真实型号覆盖：清掉程序生成的机箱/散热，换成市面真实型号 ===== */
/* ===== 精简商品表：机箱 / 散热只保留有代表性的型号（用户要求）===== */
setTimeout(function(){
  /* 价格补丁中还会加入新的实拍 SKU，最后统一标注系列。 */
  assignTiers();
  /* 机箱/散热同样只在手机端精简；电脑端保留全量 */
  const _mob=(typeof isMobile==='function')?isMobile():(window.innerWidth<=1159);
  /* 电脑端：不裁任何东西，直接收工 */
  if(!_mob)return;
  try{const keep=new Set(["九尾狐 U1", "九尾狐 T13 海景房", "积至 家悦X1", "积至 坦克 侧透", "先马 趣造2", "先马 平头哥M2", "鑫谷 拉克斯", "酷冷至尊 MB400L", "先马 鲁班1", "爱国者 星璨 岚", "迅钛 玄武 MINI 海景房", "航嘉 S980 海景房", "乔思伯 D300 海景房", "爱国者 YOGO T21 ATX", "联力 L216 中塔", "酷冷至尊 TD500 Mesh", "NZXT H5 Flow", "巧美 mini ITX 17×17", "乔思伯 C6", "乔思伯 A4", "大水牛 商悦 ATX", "硕一 鲲鹏 CH9L", "利民 A70", "动力火车 御浪 EATX", "NAS 8 盘位机箱", "联力 O11 Dynamic", "分形工艺 North", "乔思伯 D31", "酷冷至尊 Q300L", "爱国者 YOGO M2", "金河田 预见 FM01", "鱼巢 S5MAX", "微星 碉堡 海景房"]);for(let i=K.length-1;i>=0;i--){if(!keep.has(K[i].n))K.splice(i,1);}}catch(e){}
  /* 电源 / 内存 / 硬盘：只留有代表性的 6~7 个品牌，砍掉同质化长尾。
     规则按品牌名前缀匹配（型号名以品牌开头）。 */
  try{
    /* 手机端精简品牌，保留入选厂商的不同产品线和规格。 */
    const cut=(arr,keep)=>{if(!keep)return;for(let i=arr.length-1;i>=0;i--){const x=arr[i];if(!x||!x.n)continue;if(!keep(x))arr.splice(i,1);}};

    /* 电源保留同一厂商的不同系列。 */
    const PSU_BRAND=/^(海韵|振华|长城|鑫谷|先马|航嘉|九州风神|大水牛)/;
    /* 只收敛品牌，瓦数一档都不砍：200W 到 1600W 每个档位都要有货。 */
    cut(P,function(x){return PSU_BRAND.test(x.n);});

    /* 内存保留单条和套条。 */
    const RAM_BRAND=/^(金士顿|威刚|海盗船|光威|金百达|英睿达|铭瑄|科赋|十铨|阿斯加特|玖合)/;
    /* 同上：只收敛品牌。DDR3 1333 4G 到 DDR5 6000 64G 每一档都留着，
       保留频率、时序和产品线不同的版本。 */
    cut(M,function(x){return RAM_BRAND.test(x.n);});

    /* 硬盘保留各档容量。 */
    const DISK_BRAND=/^(三星|西部数据|希捷|铠侠|致态|金士顿)/;
    /* 只收敛品牌，容量一档都不砍：
       SATA 固态 60G–8T、M.2 128G–8T、机械 320G–20T 每档都要有货。 */
    cut(ST,function(x){return DISK_BRAND.test(x.n);});
  }catch(e){}
  try{const keep2=new Set(["原装散热 Intel 下压", "AMD 原装幽灵散热", "九州风神 玄冰400", "酷冷至尊 T400i", "利民 AX120 R SE", "利民 AK120", "利民 PA120", "九州风神 大霜塔V5", "九州风神 AK620", "利民 FC140", "猫头鹰 NH-D15", "利民 水冷 240", "利民 水冷 360", "九州风神 冰堡垒360", "瓦尔基里 E360", "恩杰 Kraken 240", "服务器风冷 SP3", "服务器风冷 SP5", "LGA2011 专用风冷", "超频三 青鸟四", "九州风神 冰凌MINI", "乔思伯 CR-1000", "超频三 红海H4", "雅浚 B3", "ID-COOLING SE-224", "乔思伯 CR-2000", "超频三 巨浪360", "先马 XW240"]);for(let i=H.length-1;i>=0;i--){if(!H[i].estimated&&!keep2.has(H[i].n))H.splice(i,1);}}catch(e){}
},0);
const REAL_CASES=[{"n": "九尾狐 U1", "ff": ["MATX", "ITX"], "mg": 330, "mc": 165, "rad": 0, "bay": 2, "p": 27, "u": 15},{"n": "九尾狐 T13 海景房", "ff": ["MATX", "ITX"], "mg": 330, "mc": 160, "rad": 240, "bay": 2, "p": 48, "u": 20},{"n": "巧美 mini ITX 17×17", "ff": ["ITX"], "mg": 185, "mc": 70, "rad": 0, "bay": 1, "p": 44, "u": 19},{"n": "航嘉 暮光", "ff": ["MATX", "ITX"], "mg": 330, "mc": 165, "rad": 240, "bay": 2, "p": 70, "u": 30},{"n": "航嘉 S980 海景房", "ff": ["ATX", "MATX", "ITX"], "mg": 420, "mc": 175, "rad": 360, "bay": 4, "p": 239, "u": 101},{"n": "积至 家悦X1", "ff": ["MATX", "ITX"], "mg": 300, "mc": 155, "rad": 0, "bay": 2, "p": 34, "u": 16},{"n": "积至 坦克 侧透", "ff": ["ATX", "MATX", "ITX"], "mg": 340, "mc": 165, "rad": 240, "bay": 2, "p": 89, "u": 45},{"n": "硕一 麻雀 V200", "ff": ["MATX", "ITX"], "mg": 280, "mc": 160, "rad": 0, "bay": 2, "p": 57, "u": 25},{"n": "硕一 鲲鹏 CH9L", "ff": ["ATX", "MATX", "ITX"], "mg": 400, "mc": 165, "rad": 360, "bay": 2, "p": 254, "u": 134},{"n": "爱国者 YOGO T21 ATX", "ff": ["ATX", "MATX", "ITX"], "mg": 400, "mc": 170, "rad": 360, "bay": 3, "p": 239, "u": 106},{"n": "爱国者 星璨 岚/小岚", "ff": ["MATX", "ITX"], "mg": 370, "mc": 165, "rad": 240, "bay": 2, "p": 289, "u": 145},{"n": "迅钛 玄武 MINI 海景房", "ff": ["MATX", "ITX"], "mg": 330, "mc": 160, "rad": 240, "bay": 2, "p": 50, "u": 24},{"n": "迅钛 问境 M2", "ff": ["MATX", "ITX"], "mg": 300, "mc": 160, "rad": 0, "bay": 2, "p": 64, "u": 28},{"n": "金河田 预见 FM01", "ff": ["ATX", "MATX", "ITX"], "mg": 340, "mc": 165, "rad": 240, "bay": 2, "p": 109, "u": 46},{"n": "金河田 幻屿 海景房", "ff": ["MATX", "ITX"], "mg": 400, "mc": 170, "rad": 360, "bay": 3, "p": 304, "u": 143},{"n": "先马 黑洞PRO 黑洞X", "ff": ["ATX", "MATX"], "mg": 380, "mc": 170, "rad": 240, "bay": 3, "p": 249, "u": 118},{"n": "先马 平头哥 M9", "ff": ["MATX", "ITX"], "mg": 400, "mc": 165, "rad": 360, "bay": 3, "p": 428, "u": 223},{"n": "联力 L216 中塔", "ff": ["ATX", "MATX", "ITX"], "mg": 400, "mc": 170, "rad": 360, "bay": 3, "p": 269, "u": 147},{"n": "联力 O11D MINI V2", "ff": ["ATX", "MATX", "ITX"], "mg": 420, "mc": 175, "rad": 360, "bay": 4, "p": 449, "u": 248},{"n": "乔思伯 D300 海景房", "ff": ["MATX", "ITX"], "mg": 420, "mc": 175, "rad": 360, "bay": 3, "p": 455, "u": 233},{"n": "酷冷至尊 MF400 Mesh", "ff": ["MATX", "ITX"], "mg": 380, "mc": 170, "rad": 240, "bay": 2, "p": 722, "u": 360},{"n": "瓦尔基里 VK03 触屏", "ff": ["ATX", "MATX"], "mg": 420, "mc": 175, "rad": 360, "bay": 3, "p": 299, "u": 136},{"n": "瓦尔基里 VK03M 曲面", "ff": ["MATX", "ITX"], "mg": 400, "mc": 170, "rad": 360, "bay": 3, "p": 319, "u": 170},{"n": "微星 碉堡 海景房", "ff": ["MATX", "ITX"], "mg": 420, "mc": 175, "rad": 360, "bay": 3, "p": 423, "u": 180},{"n": "微星 300R/L PZ 悬浮", "ff": ["ATX", "MATX"], "mg": 420, "mc": 180, "rad": 360, "bay": 4, "p": 508, "u": 250},{"n": "华硕 PA602 创梦", "ff": ["ATX", "MATX"], "mg": 450, "mc": 185, "rad": 420, "bay": 4, "p": 489, "u": 232},{"n": "分形工艺 Epoch", "ff": ["ATX", "MATX"], "mg": 430, "mc": 180, "rad": 360, "bay": 4, "p": 599, "u": 301},{"n": "追风者 XT523", "ff": ["ATX", "MATX"], "mg": 420, "mc": 175, "rad": 360, "bay": 4, "p": 649, "u": 347},{"n": "银欣 SG02 HTPC 卧式", "ff": ["MATX", "ITX"], "mg": 300, "mc": 155, "rad": 0, "bay": 1, "p": 356, "u": 161},{"n": "超频三 创界 C3N300", "ff": ["MATX", "ITX"], "mg": 380, "mc": 170, "rad": 360, "bay": 3, "p": 463, "u": 203},{"n": "利民 A70", "ff": ["ATX", "MATX", "ITX"], "mg": 420, "mc": 168, "rad": 360, "bay": 2, "p": 479, "u": 246},{"n": "鑫谷 无尽 Pro+", "ff": ["EATX", "ATX", "MATX"], "mg": 400, "mc": 170, "rad": 360, "bay": 3, "p": 111, "u": 59},{"n": "Tt 启航者 S5 mini", "ff": ["ATX", "MATX", "ITX"], "mg": 330, "mc": 165, "rad": 240, "bay": 2, "p": 109, "u": 55},{"n": "大水牛 商悦 ATX", "ff": ["ATX", "MATX"], "mg": 280, "mc": 155, "rad": 240, "bay": 2, "p": 60, "u": 33},{"n": "华南金牌 双路海景房", "ff": ["EATX", "ATX", "MATX"], "mg": 420, "mc": 170, "rad": 240, "bay": 3, "p": 108, "u": 46},{"n": "玩嘉 孤勇者 雪", "ff": ["MATX", "ITX"], "mg": 330, "mc": 165, "rad": 240, "bay": 2, "p": 599, "u": 259},{"n": "鱼巢 S5MAX", "ff": ["MATX", "ITX"], "mg": 338, "mc": 155, "rad": 180, "bay": 2, "p": 288, "u": 132},{"n": "Sahara 太空舱 3", "ff": ["MATX", "ITX"], "mg": 330, "mc": 165, "rad": 240, "bay": 2, "p": 279, "u": 155},{"n": "动力火车 御浪 EATX", "ff": ["EATX", "ATX", "MATX"], "mg": 430, "mc": 180, "rad": 360, "bay": 4, "p": 268, "u": 133},{"n": "酷冷至尊 Q300L", "ff": ["MATX", "ITX"], "mg": 360, "mc": 157, "rad": 240, "bay": 1, "p": 299, "u": 80},{"n": "酷冷至尊 MB400L", "ff": ["MATX", "ITX"], "mg": 360, "mc": 160, "rad": 240, "bay": 2, "p": 119, "u": 49},{"n": "酷冷至尊 TD500 Mesh", "ff": ["EATX", "ATX", "MATX", "ITX"], "mg": 410, "mc": 165, "rad": 360, "bay": 2, "p": 298, "u": 99},{"n": "先马 平头哥M2", "ff": ["MATX", "ITX"], "mg": 330, "mc": 160, "rad": 240, "bay": 2, "p": 109, "u": 35},{"n": "先马 趣造2", "ff": ["MATX", "ITX"], "mg": 355, "mc": 166, "rad": 280, "bay": 4, "p": 84, "u": 45},{"n": "先马 黑洞5", "ff": ["ATX", "MATX"], "mg": 400, "mc": 170, "rad": 360, "bay": 3, "p": 175, "u": 96},{"n": "先马 鲁班1", "ff": ["ATX", "MATX", "ITX"], "mg": 350, "mc": 165, "rad": 240, "bay": 2, "p": 140, "u": 50},{"n": "爱国者 星璨 岚", "ff": ["MATX", "ITX"], "mg": 390, "mc": 170, "rad": 360, "bay": 2, "p": 57, "u": 52},{"n": "爱国者 破晓X", "ff": ["ATX", "MATX"], "mg": 400, "mc": 170, "rad": 360, "bay": 3, "p": 121, "u": 100},{"n": "爱国者 YOGO M2", "ff": ["ATX", "MATX"], "mg": 330, "mc": 160, "rad": 240, "bay": 2, "p": 130, "u": 50},{"n": "乔思伯 D31", "ff": ["ATX", "MATX", "ITX"], "mg": 400, "mc": 168, "rad": 360, "bay": 1, "p": 283, "u": 80},{"n": "乔思伯 C6", "ff": ["MATX", "ITX"], "mg": 330, "mc": 165, "rad": 240, "bay": 2, "p": 145, "u": 92},{"n": "乔思伯 A4", "ff": ["ITX"], "mg": 325, "mc": 55, "rad": 0, "bay": 1, "p": 354, "u": 194},{"n": "乔思伯 U4", "ff": ["ATX", "MATX"], "mg": 350, "mc": 170, "rad": 240, "bay": 2, "p": 140, "u": 94},{"n": "联力 216", "ff": ["ATX", "MATX", "ITX"], "mg": 400, "mc": 170, "rad": 360, "bay": 3, "p": 391, "u": 229},{"n": "联力 O11 Dynamic", "ff": ["EATX", "ATX", "MATX"], "mg": 420, "mc": 175, "rad": 360, "bay": 4, "p": 547, "u": 301},{"n": "长城 阿基米德KM-1", "ff": ["ATX", "MATX", "ITX"], "mg": 350, "mc": 165, "rad": 240, "bay": 2, "p": 109, "u": 60},{"n": "鑫谷 拉克斯", "ff": ["ATX", "MATX"], "mg": 330, "mc": 160, "rad": 240, "bay": 2, "p": 106, "u": 62},{"n": "银欣 FARA R1", "ff": ["ATX", "MATX"], "mg": 355, "mc": 165, "rad": 240, "bay": 2, "p": 499, "u": 275},{"n": "安钛克 NX200M", "ff": ["MATX", "ITX"], "mg": 290, "mc": 165, "rad": 0, "bay": 2, "p": 312, "u": 172},{"n": "航嘉 S920", "ff": ["ATX", "MATX", "ITX"], "mg": 360, "mc": 170, "rad": 240, "bay": 3, "p": 128, "u": 42},{"n": "大水牛 追风者", "ff": ["ATX", "MATX"], "mg": 330, "mc": 160, "rad": 240, "bay": 2, "p": 77, "u": 20},{"n": "海盗船 4000D", "ff": ["ATX", "MATX", "ITX"], "mg": 360, "mc": 170, "rad": 360, "bay": 2, "p": 191, "u": 174},{"n": "乔思伯 N3 NAS", "ff": ["ITX"], "mg": 250, "mc": 130, "rad": 0, "bay": 8, "p": 583, "u": 233},{"n": "追风者 NV5", "ff": ["EATX", "ATX", "MATX", "ITX"], "mg": 415, "mc": 184, "rad": 360, "bay": 2, "p": 221, "u": 128},{"n": "分形工艺 North", "ff": ["ATX", "MATX", "ITX"], "mg": 355, "mc": 170, "rad": 360, "bay": 2, "p": 899, "u": 560},{"n": "NAS 8 盘位机箱", "ff": ["ITX", "MATX"], "mg": 250, "mc": 145, "rad": 0, "bay": 8, "p": 279, "u": 173},{"n": "NAS 12 盘位机箱", "ff": ["ITX", "MATX"], "mg": 280, "mc": 145, "rad": 0, "bay": 12, "p": 484, "u": 300},{"n": "8 盘位工作站塔", "ff": ["EATX", "ATX", "MATX"], "mg": 400, "mc": 170, "rad": 360, "bay": 8, "p": 523, "u": 324},{"n": "NZXT H5 Flow", "ff": ["ATX", "MATX", "ITX"], "mg": 365, "mc": 165, "rad": 240, "bay": 1, "p": 349}];
const REAL_COOLS=[{"n":"原装散热 Intel 下压","cap":65,"h":50,"rad":0,"s":["LGA1155","LGA1150","LGA1151","LGA1200"],"p":25,"u":10},{"n":"AMD 原装幽灵散热","cap":65,"h":55,"rad":0,"s":["AM4","AM5"],"p":35,"u":15},{"n":"超频三 青鸟四","cap":95,"h":57,"rad":0,"s":["LGA1155","LGA1150","LGA1151","LGA1200","AM4"],"p":35,"u":12},{"n":"九州风神 冰凌MINI","cap":95,"h":130,"rad":0,"s":["LGA1155","LGA1150","LGA1151","LGA1200","AM4"],"p":40,"u":16},{"n":"酷冷至尊 T400i","cap":150,"h":155,"rad":0,"s":["LGA1155","LGA1150","LGA1151","LGA1200","LGA1700","LGA1851","AM4","AM5"],"p":89,"u":53},{"n":"利民 AX120 R SE","cap":160,"h":155,"rad":0,"s":["LGA1155","LGA1150","LGA1151","LGA1200","LGA1700","LGA1851","AM4","AM5"],"p":79,"u":47},{"n":"利民 AK120","cap":180,"h":155,"rad":0,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":129,"u":77},{"n":"利民 PA120","cap":220,"h":157,"rad":0,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":199,"u":119},{"n":"利民 FC140","cap":265,"h":158,"rad":0,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":299,"u":179},{"n":"九州风神 玄冰400","cap":130,"h":158,"rad":0,"s":["LGA1155","LGA1150","LGA1151","LGA1200","LGA1700","LGA1851","AM4"],"p":69,"u":41},{"n":"九州风神 大霜塔V5","cap":250,"h":158,"rad":0,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":229,"u":137},{"n":"九州风神 AK620","cap":240,"h":160,"rad":0,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":249,"u":149},{"n":"超频三 红海H4","cap":120,"h":145,"rad":0,"s":["LGA1155","LGA1150","LGA1151","LGA1200","AM4"],"p":49,"u":29},{"n":"超频三 蜂鸟H3","cap":160,"h":150,"rad":0,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":89,"u":53},{"n":"乔思伯 CR-1000","cap":130,"h":150,"rad":0,"s":["LGA1155","LGA1150","LGA1151","LGA1200","LGA1700","LGA1851","AM4"],"p":79,"u":47},{"n":"乔思伯 CR-2000","cap":200,"h":160,"rad":0,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":159,"u":95},{"n":"猫头鹰 NH-D15","cap":250,"h":165,"rad":0,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":749,"u":449},{"n":"猫头鹰 NH-U12S","cap":180,"h":158,"rad":0,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":549,"u":329},{"n":"雅浚 B3","cap":160,"h":153,"rad":0,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":89,"u":53},{"n":"采融 风神AQ","cap":200,"h":155,"rad":0,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":129,"u":77},{"n":"大镰刀 无限5","cap":240,"h":158,"rad":0,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":199,"u":119},{"n":"ID-COOLING SE-224","cap":180,"h":154,"rad":0,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":99,"u":59},{"n":"利民 水冷 240","cap":250,"h":55,"rad":240,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":299,"u":179},{"n":"利民 水冷 360","cap":300,"h":55,"rad":360,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":469,"u":281},{"n":"九州风神 冰堡垒360","cap":320,"h":55,"rad":360,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":799,"u":479},{"n":"瓦尔基里 E360","cap":350,"h":55,"rad":360,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":999,"u":599},{"n":"恩杰 Kraken 240","cap":280,"h":55,"rad":240,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":999,"u":599},{"n":"酷冷至尊 ML240L","cap":250,"h":55,"rad":240,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":449,"u":269},{"n":"超频三 巨浪360","cap":300,"h":55,"rad":360,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":399,"u":239},{"n":"乔思伯 HX6250","cap":250,"h":162,"rad":0,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":599,"u":359},{"n":"先马 XW240","cap":250,"h":55,"rad":240,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":299,"u":179},{"n":"追风者 冰灵360","cap":300,"h":55,"rad":360,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":699,"u":419},{"n":"几何未来 M360","cap":300,"h":55,"rad":360,"s":["LGA1700","LGA1851","LGA1200","AM4","AM5"],"p":599,"u":359},{"n":"酷冷至尊 暴雪T520","cap":180,"h":158,"rad":0,"s":["LGA1700","LGA1851","LGA1200","AM4"],"p":169,"u":101}];
// SP3 与 TR4/sTRX4 扣具孔距相同。SP5 和 sTR5 各用独立底座。
const REAL_COOLS_EXTRA=[{"n":"服务器风冷 SP3","cap":400,"h":120,"rad":0,"s":["SP3","TR4","TRX40"],"p":400,"u":300},{"n":"服务器风冷 SP5","cap":450,"h":125,"rad":0,"s":["SP5"],"p":600,"u":450},{"n":"LGA2011 专用风冷","cap":300,"h":140,"rad":0,"s":["LGA2011","LGA2011-3"],"p":300,"u":225}];
K.length=0;REAL_CASES.forEach(x=>K.push(x));
K.forEach(k=>{const ru=rngFrom(hash('ku2'+k.n))();k.u=Math.max(15,Math.min(360,Math.round(k.p*(0.42+ru*0.14))));});
/* 散热限高校准：中塔/办公箱实际都能吃 155mm 风冷，之前 150 会把主流散热挡在门外 */
K.forEach(k=>{if(k.mc>=120&&k.mc<155)k.mc=155;});
// 游戏内的 X99 使用方孔扣具。按店里这批货随附的扣具认，不从品牌、瓦数或水冷类型猜。
// PA120 非 SE、玄冰400 老版、SE-224 XT、冰堡垒 LS720 等版本有 2011 螺柱。
// 服务器窄孔板不在这个系列里。CPU 和主板插槽仍须完全相同。
const X99_MOUNTS=new Set([
  '利民 AK120','利民 PA120','利民 FC140','九州风神 玄冰400','九州风神 大霜塔V5','九州风神 AK620',
  '猫头鹰 NH-D15','猫头鹰 NH-U12S','大镰刀 无限5','ID-COOLING SE-224','乔思伯 HX6250',
  '利民 水冷 240','利民 水冷 360','九州风神 冰堡垒360','酷冷至尊 ML240L','LGA2011 专用风冷'
]);
const AM3_CLIP=new Set(['九州风神 玄冰400','超频三 红海H4','乔思伯 CR-1000','猫头鹰 NH-D15','猫头鹰 NH-U12S','大镰刀 无限5']);
// 大面积顶盖要有配套底座和螺柱。cap 是游戏内可带负载，新增 SKU 采用游戏估价，
// 与实拍报价分开。旧平台的 TRX40 为存档中的 sTRX4 代号。
const WORKSTATION_COOLERS=[
  {n:'sTR5 工作站风冷 4U',s:['sTR5'],cap:350,h:140,rad:0,p:459,u:285},
  {n:'猫头鹰 NH-D9 TR5-SP6 4U',s:['sTR5'],cap:350,h:134,rad:0,p:799,u:519},
  {n:'猫头鹰 NH-U14S TR5-SP6',s:['sTR5'],cap:350,h:165,rad:0,p:899,u:589},
  {n:'银欣 XE360-TR5',s:['sTR5'],cap:400,h:55,rad:360,p:1499,u:959},
  {n:'猫头鹰 NH-U14S TR4-SP3',s:['TR4','TRX40','SP3'],cap:280,h:165,rad:0,p:699,u:365},
  {n:'安耐美 LIQTECH TR4 II 360',s:['TR4','TRX40','SP3'],cap:350,h:55,rad:360,p:999,u:449},
  {n:'SP5 专用 360 水冷',s:['SP5'],cap:450,h:55,rad:360,p:1399,u:849}
].map(h=>({...h,workstation:true,estimated:true}));
// 无冷排位的薄箱也要有下压可用。按盒内扣具、实高和游戏散热值分别判断。
const LOW_PROFILE_COOLERS=[
  {n:'Intel Laminar RM1',s:['LGA1700'],cap:65,h:47,rad:0,p:39,u:16},
  {n:'利民 AXP90-X47 全铜（含 1851 扣具）',s:['LGA1200','LGA1700','LGA1851','AM4','AM5'],cap:125,h:47,rad:0,p:189,u:99}
].map(h=>({...h,estimated:true}));
H.length=0;
for(const h of [...REAL_COOLS,...REAL_COOLS_EXTRA,...WORKSTATION_COOLERS,...LOW_PROFILE_COOLERS]){
  const sockets=new Set(h.s);
  if(sockets.has('LGA1200'))for(const s of ['LGA1155','LGA1150','LGA1151','LGA1151V2'])sockets.add(s);
  if(AM3_CLIP.has(h.n))sockets.add('AM3+');
  if(X99_MOUNTS.has(h.n))for(const s of ['LGA2011','LGA2011-3','LGA2066'])sockets.add(s);
  h.s=[...sockets];
  H.push(h);
}
// 在手机精简目录之前保存完整型号表，便于从电脑端转入的旧档按相同规则装拆。
const COOLER_SPECS=new Map(H.map(h=>[h.n,h]));
function restoreCooler(p,mountedOn){
  if(!Array.isArray(p?.s))return;
  const spec=COOLER_SPECS.get(p.n);
  if(!spec||p===spec)return;
  // 已经装好的旧机可继续使用原来给的转接件，拆回仓库后按现有实物判定。
  const socket=mountedOn?.mb?.part?.s;
  const fitted=socket&&p.s.includes(socket)&&!spec.s.includes(socket);
  p.s=fitted?[...spec.s,socket]:spec.s.slice();
  if(p.n==='乔思伯 HX6250'&&!(mountedOn&&p.rad)){
    p.h=spec.h;p.cap=spec.cap;p.rad=spec.rad;
  }
}
const ST=[];
['三星','西部数据','金士顿','致态','铠侠','英睿达','光威','梵想','雷克沙','影驰','海康威视','联想','惠普','东芝','建兴','闪迪'].forEach((br)=>{
  [[60,40],[120,75],[240,120],[480,150],[960,300],[2000,620],[4000,1300],[8000,2600]].forEach(([cap,base],ci)=>{
    const rj=rngFrom(hash(br+ci)),price=R2(base*(0.85+rj()*0.35),1);
    ST.push({n:`${br} SATA SSD ${cap>=1000?(cap/1000)+'T':cap+'G'}`,kind:'sata',cap,
      p:jitter(price,'s'+br+ci),u:jitter(R2(price*0.6,1),'su'+br+ci)});
  });
});
['三星','西部数据','致态','铠侠','金士顿','英睿达','光威','雷克沙'].forEach((br)=>{
  [[128,150],[256,240],[512,430],[1000,680],[2000,1500],[4000,3000],[8000,6500]].forEach(([cap,base],ci)=>{
    const rj=rngFrom(hash(br+'n'+ci)),price=R2(base*(0.85+rj()*0.4),1);
    ST.push({n:`${br} NVMe ${cap>=1000?(cap/1000)+'T':cap+'G'}`,kind:'m2',cap,
      p:jitter(price,'n'+br+ci),u:jitter(R2(price*0.65,1),'nu'+br+ci)});
  });
});
['西部数据','希捷','东芝'].forEach((br)=>{
  [[320,40],[500,60],[1000,430],[2000,580],[4000,980],[8000,2800],[16000,4100],[20000,5400]].forEach(([cap,base],ci)=>{
    const rj=rngFrom(hash(br+'h'+ci)),price=R2(base*(0.9+rj()*0.3),1);
    ST.push({n:`${br} HDD ${cap>=1000?(cap/1000)+'T':cap+'G'}`,kind:'hdd',cap,
      p:ci<2?null:jitter(price,'d'+br+ci),u:jitter(ci<2?base:R2(price*0.6,1),'du'+br+ci)});
  });
});

/* ================= 口碑系统 =================
   第三周（第 15 天）开始实行「客户会验机」：
   - 交付不再被兼容性检查卡住，你可以硬交一台不达标的机器
   - 但客户有大几率自己发现（分数不够 / 电源带不动 / 装不上）
   - 被发现的单进 10 单滚动记录，同一批里问题越多，扣得越狠
   - 长期达标口碑回升，最高 5 星；星级越高，找上门的单越多
   - 5 星附近额外订单由伙计代做，直接体现为每日报表里的「额外订单收入」
   - 口碑掉到 1 星附近就倒闭 */
const REP_UNLOCK_DAY=15;
const REP_MIN=1.0, REP_MAX=5.0, REP_BUST=1.2;
const REP_NAMES=['','1 星','2 星','3 星','4 星','5 星'];
function repUnlocked(){return gday()>=REP_UNLOCK_DAY;}
/* 剧情口径的「今天」：重开张那天算第 1 天，前面抢店、报警、重开只是开场剧情。
   所有讲故事的东西（墨桀、章节、欠债、卖碟、某菇、刘警官）都按这个走；
   月账也从重开张起每 30 天结一次，已结过账的旧档保留原账期。 */
function gday(){
  try{
    const f=(state.story&&state.story.flags)||{};
    if(f.reopen&&f.reopenDay)return Math.max(1,(state.day||1)-(f.reopenDay-1));
  }catch(e){}
  return (state&&state.day)||1;
}
function repScore(){return (state.rep&&typeof state.rep.score==='number')?state.rep.score:3;}
function repStars(){return Math.max(1,Math.min(5,Math.round(repScore())));}
function repLabel(){
  const s=repStars();
  return REP_NAMES[s]+' '+('★'.repeat(s))+'☆'.repeat(5-s);
}
function repBadCount(){
  const log=(state.rep&&state.rep.log)||[];
  return log.slice(-10).filter(x=>!x).length;
}
/* 被发现的概率：10 单里已经有过 2 次，这次就更容易被抓 */
function repCatchChance(){
  return Math.min(0.92,0.55+0.07*repBadCount());
}
/* 客户评价：交付时显示一句，跟口碑档位对应 */
const REVIEW_TEXT={
  perfect:[
    '比我想的还好，跑分贴我看看？行，这钱花得值。',
    '一点杂音都没有，剪片子顺得跟流水一样。下次还找你。',
    '你把线都理了？……有点东西啊老板。',
    '我朋友问我在哪装的，我就把你店名发过去了。'
  ],
  basic:[
    '能用，该跑的都跑起来了。就这样吧。',
    '行，比原来那台强。有问题再找你。',
    '嗯，开机能亮，剪片子也不卡了。',
    '价格实在，别的没啥说的。'
  ],
  fail:[
    '这不对吧？我拿回来一跑，风扇跟拖拉机一样。',
    '你是不是拿旧的糊弄我？我朋友一看就看出来了。',
    '说好的配置呢？这跑分你解释解释。',
    '算了，这单我不结了。以后也别联系了。'
  ]
};
function reviewFor(tier){
  const list=REVIEW_TEXT[tier]||REVIEW_TEXT.basic;
  return list[Math.floor(Math.random()*list.length)];
}
function repApply(ok,tier){
  const r=state.rep||(state.rep={score:3,log:[],bad:0});
  r.log=r.log||[];
  r.log.push(!!ok);
  if(r.log.length>10)r.log=r.log.slice(-10);
  const bad=repBadCount();
  /* tier：'perfect' 完美单（超额达标）| 'basic' 基本单（刚好过线）| 'fail' 不合格单 */
  const t=tier||(ok?'basic':'fail');
  if(t==='perfect'){
    r.score=Math.min(REP_MAX,r.score+(repScore()>=4.5?0.04:0.07));
  }else if(t==='basic'){
    r.score=Math.min(REP_MAX,r.score+(repScore()>=4.5?0.02:0.04));
  }else{
    r.score=Math.max(REP_MIN,r.score-(0.22+0.10*bad));
  }
  r.bad=bad;
  return r.score;
}
/* 今天会有几单找上门 */
function repOrderCount(rand){
  const s=repStars();
  if(!repUnlocked())return 3+Math.floor(rand()*2);
  if(s>=5)return 4+Math.floor(rand()*2);
  if(s>=4)return 3+Math.floor(rand()*2);
  if(s>=3)return 3+Math.floor(rand()*1);
  if(s>=2)return 2+Math.floor(rand()*1);
  return 1;
}
/* 伙计代做的额外订单：只有接近 5 星才有 */
function repSideBusiness(){
  if(!repUnlocked())return {orders:0,income:0};
  const s=repStars();
  if(s<4)return {orders:0,income:0};
  const n=(s>=5?2:1)+Math.floor(Math.random()*2);
  const per=60+Math.floor(Math.random()*40);
  return {orders:n,income:n*per};
}

/* ================= 停产判定 =================
   现实里这些平台早就停线了：商店还能挂「全新」是假货。统一把 p 置空，
   商店就只剩「二手」一档（列表上显示「停产 · 只有二手」）。
   判断标准按平台断代，不逐型号写： */
(function markDiscontinued(){
  const deadSock=new Set(['LGA775','LGA1156','LGA1366','LGA1155','LGA1150','LGA2011','LGA2011-3',
    'AM2','AM2+','AM3','AM3+','FM1','FM2','FM2+','TR4','SP3']);
  C.forEach(c=>{if(deadSock.has(c.s))c.p=null;});          /* CPU */
  /* 老平台的全新货只来自劲鲨/精粤/华南这类品牌，价格是「全新库存板」行情 */
  const deadBoardSock=new Set([...deadSock].filter(x=>!['LGA1155','LGA1150','LGA1151','LGA2011-3'].includes(x)));
  B.forEach(b=>{if(deadBoardSock.has(b.s))b.p=null;});          /* 主板 */
  /* 1155：全新只有劲鲨/精粤，二手按实拍型号价 */
  const NEW_BOARD_P={'劲鲨 H61M-I':123,'精粤 H61M-G':168,'精粤 B75M-VH PLUS':228,'华南 B75':195};
  const U1155={
    '劲鲨 H61M-I':45,'精粤 H61M-G':45,'华硕 P8H61-M LX':45,'技嘉 GA-H61M-S2P':42,'微星 H61M-P31':45,
    '精粤 B75M-VH PLUS':79,'华南 B75':79,'华南金牌 B75':79,'华硕 P8B75-M':84,'技嘉 B75M-D3V':79,'华擎 B75M-DGS':69,
    '华硕 P8Z77-V LX':97,'技嘉 Z77X-D3H':93,'微星 Z77A-G43':85,'华擎 Z77 Extreme4':78,'七彩虹 战斧C.Z77 V20':78
  };
  const NEW1150={'劲鲨 B85M-K':143,'精粤 H97M-VH PLUS':249,'精粤 H97I-PLUS':249,'精粤 H81M-H':189,'精粤 B85M-VDH':199,'铭瑄 B85M-VDH R2.0':175,
    '华南 B85':215,'华南 B85-ITX':255,'华南 H81 PLUS':225,'华南 H97-ZD3':284,'华南 B75':195};
  const U1150={'华硕 H81M-K':61,'技嘉 H81M-DS2':58,'微星 H81M-P33':61,'华擎 H81M-VG4':58,
    '华硕 Z97-A':185,'技嘉 Z97X-UD3H':146,'微星 Z97-G43':205,'华擎 Z97 Extreme4':140,'七彩虹 战斧C.Z97 X5':135,
    '华硕 B85M-G':73,'技嘉 B85M-D3H':71,'微星 B85M-E45':68,
    '华硕 H97M-E':93,'技嘉 H97M-D3H':88,'微星 H97M-G43':85};
  B.forEach(b=>{
    if(b.s==='LGA1155'){
      if(U1155[b.n]!=null)b.u=U1155[b.n];
      b.p=NEW_BOARD_P[b.n]!=null?NEW_BOARD_P[b.n]:null;
      if(NEW_BOARD_P[b.n]!=null)b.u=null;      /* 新板品牌：只挂全新价 */
      return;
    }
    if(b.s==='LGA1150'){
      if(NEW1150[b.n]!=null){b.p=NEW1150[b.n];b.u=null;}   /* 新板品牌：只挂全新价 */
      else {b.p=null;if(U1150[b.n]!=null)b.u=U1150[b.n];}  /* 其余二手实价 */
    }
  });
  /* 精粤/劲鲨是新板品牌，只有全新货，不挂二手价 */
  /* 官网友情参数覆盖（子代理逐款核实） */
  const MB_SPEC_FIX={
'微星 H410M PRO':["MATX", 2, 64, 1, 4, 2],
'微星 B460M MORTAR':["MATX", 4, 128, 2, 6, 5],
'微星 MPG Z490 GAMING PLUS':["ATX", 4, 128, 2, 6, 5],
'微星 TRX40 PRO':["ATX", 8, 256, 2, 8, 5],
'微星 970A-G43':["ATX", 4, 32, 0, 6, 4],
'微星 990FXA-GD65':["ATX", 4, 32, 0, 6, 6],
'技嘉 H410M-H':["MATX", 2, 64, 1, 4, 3],
'超微 H11DSi':["EATX", 16, 2048, 1, 10, 5],
'华硕 PRIME A320M-K':["MATX", 2, 64, 1, 4, 3],
'技嘉 A320M-S2H':["MATX", 2, 32, 1, 4, 3],
'微星 A320M-A PRO':["MATX", 2, 32, 0, 4, 3],
'华擎 A320M-HDV':["MATX", 2, 32, 1, 4, 2],
'技嘉 B450M DS3H':["MATX", 4, 64, 1, 4, 3],
'微星 B450M MORTAR':["MATX", 4, 128, 2, 4, 4],
'华擎 B450M Pro4':["MATX", 4, 128, 2, 4, 3],
'华硕 TUF B550M-PLUS':["MATX", 4, 128, 2, 4, 3],
'技嘉 B550M AORUS ELITE':["MATX", 4, 128, 2, 4, 3],
'微星 B550M MORTAR':["MATX", 4, 128, 2, 6, 4],
'华硕 TUF X570-PLUS':["ATX", 4, 128, 2, 8, 5],
'微星 MPG X570 GAMING EDGE':["ATX", 4, 128, 2, 6, 5],
'华擎 X570 Steel Legend':["ATX", 4, 128, 2, 8, 5],
'七彩虹 CVN X570':["ATX", 4, 64, 2, null, 6],
'华硕 PRIME A620M-K':["MATX", 2, 96, 1, 4, 2],
'微星 PRO A620M-E':["MATX", 2, 128, 1, 4, 2],
'华硕 TUF B650M-PLUS':["MATX", 4, 256, 2, 4, 3],
'技嘉 B650M DS3H':["MATX", 4, 192, 2, 4, 2],
'微星 B650M MORTAR':["MATX", 4, 256, 2, 6, 3],
'华擎 B650M Pro RS':["MATX", 4, 256, 3, 4, 2],
'微星 MPG X670E CARBON':["ATX", 4, 256, 4, 6, 3],
'华擎 X670E Taichi':["EATX", 4, 256, 4, 8, 2],
'华硕 P8H61-M LX':["MATX", 2, 16, 0, 4, 1],
'技嘉 GA-H61M-S2P':["MATX", 2, 16, 0, 4, 2],
'微星 H61M-P31':["MATX", 2, 16, 0, 4, 2],
'精粤 H61M-G':["MATX", 2, 16, 0, 4, 2],
'华硕 P8B75-M':["MATX", 4, 32, 0, 6, 2],
'技嘉 B75M-D3V':["MATX", 2, 16, 0, 6, 3],
'华擎 B75M-DGS':["MATX", 2, 16, 0, 4, 2],
'华南 B75':["MATX", 2, 16, 0, 4, 2],
'精粤 B75M-VH PLUS':["MATX", 2, 16, 1, 4, 2],
'华擎 Z77 Extreme4':["ATX", 4, 32, 0, 8, 4],
'华硕 P8Z77-V LX':["ATX", 4, 32, 0, 6, 4],
'技嘉 Z77X-D3H':["ATX", 4, 32, 0, 4, 6],
'微星 Z77A-G43':["ATX", 4, 32, 0, 6, 3],
'华硕 H81M-K':["MATX", 2, 16, 0, 4, 3],
'技嘉 H81M-DS2':["MATX", 2, 16, 0, 4, 3],
'微星 H81M-P33':["MATX", 2, 16, 0, 4, 2],
'华擎 H81M-VG4':["MATX", 2, 16, 0, 4, 2],
'精粤 H81M-H':["MATX", 2, 16, 2, 3, 2],
'华南 H81 PLUS':["MATX", 2, 16, 1, 4, 2],
'华硕 B85M-G':["MATX", 4, 32, 0, 6, 3],
'技嘉 B85M-D3H':["MATX", 4, 32, 0, 6, 2],
'微星 B85M-E45':["MATX", 4, 32, 0, 6, 3],
'精粤 B85M-VDH':["MATX", 2, 16, 1, 4, 2],
'华南 B85':["MATX", 2, 16, 1, 4, 2],
'华南 B85-ITX':["ITX", 2, 16, 1, 4, 1],
'华硕 H97M-E':["MATX", 4, 32, 1, 6, 1],
'技嘉 H97M-D3H':["MATX", 4, 32, 0, 6, 2],
'精粤 H97M-VH PLUS':["MATX", 2, 32, 1, 4, 2],
'精粤 H97I-PLUS':["ITX", 2, 16, 1, 4, 1],
'华硕 Z97-A':["ATX", 4, 32, 1, 4, 5],
'技嘉 Z97X-UD3H':["ATX", 4, 32, 1, 6, 6],
'七彩虹 战斧C.Z97 X5':["ATX", 4, 32, 0, 5, 2],
'华硕 PRIME B250M-K':["MATX", 2, 32, 1, 6, 3],
'技嘉 B250M-D3H':["MATX", 4, 64, 1, 6, 2],
'微星 B250M PRO-VD':["MATX", 2, 32, 1, 6, 3],
'华擎 B250M-HDV':["MATX", 2, 32, 1, 6, 3],
'华硕 ROG STRIX Z270E':["ATX", 4, 64, 2, 6, 7],
'技嘉 Z270X-UD3':["ATX", 4, 64, 1, 6, 6],
'微星 Z270 GAMING PRO':["ATX", 4, 64, 2, 6, 6],
'华擎 Z270 Extreme4':["ATX", 4, 64, 2, 6, 6],
'七彩虹 战斧C.Z270':["ATX", 4, 64, 2, 5, 4],
'华硕 PRIME B360M-K':["MATX", 2, 32, 1, 6, 3],
'技嘉 B360M-DS3H':["MATX", 4, 64, 1, 6, 3],
'微星 B360M MORTAR':["MATX", 4, 64, 2, 4, 4],
'华擎 B360M Pro4':["MATX", 4, 64, 2, 6, 4],
'铭瑄 MS-挑战者 B360M':["MATX", 2, null, 2, 5, 2],
'技嘉 Z390 AORUS ELITE':["ATX", 4, 64, 2, 6, 6],
'华擎 Z390 Taichi':["ATX", 4, 64, 3, 8, 5],
'七彩虹 CVN Z390M':["MATX", 4, 64, 3, 5, 3],
'华硕 PRIME H610M-E D4':["MATX", 2, 64, 2, 4, 2, "DDR4"],
'技嘉 H610M H':["MATX", 2, 128, 1, 4, 2],
'微星 PRO H610M-E':["MATX", 2, 64, 1, 4, 2],
'华擎 H610M-HDV':["MATX", 2, 64, 0, 4, 2],
'铭瑄 MS-挑战者 H610M':["MATX", 2, 64, 1, 3, 2],
'华硕 EX-B660M-V5 D4':["MATX", 2, 64, 2, 4, 3, "DDR4"],
'技嘉 B660M DS3H':["MATX", 4, 128, 2, 4, 3],
'微星 PRO B660M-A':["MATX", 4, 128, 2, 4, 3],
'华擎 B660M Pro RS':["MATX", 4, 128, 2, 4, 3],
'铭瑄 MS-挑战者 B660M-K':["MATX", 2, 64, 1, 3, 2, "DDR4"],
'华硕 PRIME B760M-K D4':["MATX", 2, 64, 2, 4, 3, "DDR4"],
'技嘉 B760M DS3H':["MATX", 4, 192, 2, 4, 3],
'微星 MAG B760M MORTAR WIFI D5':["MATX", 4, 256, 2, 4, 3, "DDR5"],
'华擎 B760M Pro RS':["MATX", 4, 256, 3, 4, 2],
'华硕 ROG STRIX Z790-A GAMING WIFI':["ATX", 4, 192, 4, 4, 4, "DDR5"],
'技嘉 Z790 AORUS ELITE':["ATX", 4, 192, 4, 6, 3],
'微星 MPG Z790 EDGE WIFI':["ATX", 4, 256, 5, 7, 3, "DDR5"],
'华擎 Z790 Steel Legend WiFi':["ATX", 4, 256, 5, 8, 3, "DDR5"],
'七彩虹 CVN Z790D5 GAMING FROZEN V20':["ATX", 4, 192, 4, 6, 4, "DDR5"],
'华硕 TUF GAMING B860M-PLUS WIFI':["MATX", 4, 256, 3, 4, 2, "DDR5"],
'技嘉 B860M DS3H':["MATX", 4, 256, 2, 4, 3],
'微星 PRO B860M-B WIFI':["MATX", 2, 128, 2, 4, 2, "DDR5"],
'华擎 B860M Pro RS':["MATX", 4, 256, 3, 4, 2],
'华硕 ROG STRIX Z890-A':["ATX", 4, 256, 5, 4, 2],
'技嘉 Z890 AORUS ELITE':["ATX", 4, 256, 4, 4, 3],
'微星 MPG Z890 EDGE':["ATX", 4, 256, 5, 4, 3],
'华擎 Z890 Steel Legend':["ATX", 4, 256, 4, 4, 3],
'七彩虹 CVN Z890M':["MATX", 4, 192, 5, 4, 2],
'劲鲨 H61M-I':["ITX", null, null, 1, null, null],
'七彩虹 断剑C.A320M':["MATX", 2, 32, 0, 4, 2],
'华硕 TUF B450M-PRO':["MATX", 4, 128, 2, 6, 2],
'华擎 A620M-HDV':["MATX", 2, 128, 2, 2, 3],
'华硕 PRIME H410M-K':["MATX", 2, 64, 1, 4, 3],
'华擎 H410M-HDV':["MATX", 2, 64, 0, 4, 1],
'铭瑄 MS-挑战者 H410M':["MATX", 2, 64, 1, 3, 2],
'华硕 PRIME B460M-K':["MATX", 2, 64, 1, 6, 3],
'技嘉 B460M-DS3H':["MATX", 4, 128, 1, 6, 3],
'华擎 B460M Pro4':["MATX", 4, 128, 3, 6, 3],
'铭瑄 MS-挑战者 B460M':["MATX", 2, 32, 2, 5, 2],
'华硕 ROG STRIX Z490-A':["ATX", 4, 128, 2, 6, 5],
'技嘉 Z490 AORUS ELITE':["ATX", 4, 128, 2, 6, 4],
'华擎 Z490 Extreme4':["ATX", 4, 128, 3, 6, 5],
'精粤 X99M-D3':["MATX", 4, 64, 1, 3, 2],
'精粤 X99M-D3 ARGB':["MATX", 4, 128, 2, 4, 3],
'精粤 X99M-D4':["null", null, 256, 2, 6, 2],
'华南 X99-CD3':["ATX", 4, 128, 1, 8, 5],
'精粤 X99-TI':["ATX", 4, 128, 2, 6, 5],
'华南 X99-F8':["ATX", 8, 256, 2, 8, 5],
'精粤 X99-TI D3 PLUS':["ATX", 4, 128, 2, 8, 5],
'华南 X99-8D4':["EATX", 8, 256, 2, 6, 3],
'华硕 ROG ZENITH II EXTREME':["EATX", 8, 256, 4, 8, 4],
'技嘉 TRX40 AORUS MASTER':["EATX", 8, 256, 3, 8, 4],
'华擎 TRX40 Creator':["ATX", 8, 256, 3, 8, 4],
'华硕 KRPA-U16':["EATX", 16, 2048, 0, 4, 3],
'超微 H11SSL-i':["ATX", 8, 1024, 1, 16, 3],
'超微 H12SSL-i':["ATX", 8, 2048, 2, 8, 5],
'超微 H13SSL-N':["ATX", 12, 3072, 2, 8, 3],
'华硕 K14PA-U12':["EATX", 12, 3072, 1, 0, 0],
'超微 H13DSH':["EATX", 24, 6144, 2, 32, 2],
'华硕 M5A97':["ATX", 4, 32, 0, 6, 4],
'技嘉 970A-DS3P':["ATX", 4, 32, 0, 6, 5],
'华擎 970 Pro3':["ATX", 4, 64, 0, 6, 3],
'七彩虹 战斧C.A970 X5':["ATX", 4, null, 0, 6, null],
'华硕 CROSSHAIR V FORMULA':["ATX", 4, 32, 0, 6, 5],
'技嘉 990FXA-UD3':["ATX", 4, 32, 0, 8, 6],
'华擎 990FX Extreme3':["ATX", 4, 64, 0, 5, 4],
'华硕 Z170-D4':["ATX", 4, 64, 1, 6, 6],
'技嘉 H310M':["MATX", 2, 32, 1, 4, 3],
'华硕 H310M':["MATX", 2, 32, 0, 4, 3],
'华南 H311-VHD3':["MATX", 2, 16, 1, 4, 2],
'华南 H311-D3':["MATX", 2, 16, 1, 4, 2],
'华硕 Z170-AR':["ATX", 4, 64, 1, 6, 6],
'精粤 X99M-D D3':["MATX", 4, 64, 1, 3, 2],
'精粤 X99M-G D3 ARGB':["MATX", 4, 128, 2, 4, 3],
'精粤 X99M GAMING D3/ARGB':["MATX", 4, 128, 2, 4, 3],
'精粤 X99M-G D4/ARGB':["MATX", 4, 128, 2, 6, 2],
'精粤 X99M GAMING D4/ARGB':["MATX", 4, 128, 2, 4, 3],
'精粤 X99M-G D3 ARGB V2':["MATX", 4, 128, 2, 4, 3],
'精粤 X99-TI D4 PLUS':["ATX", 4, 128, 2, 6, 5],
'华南 X99-4MT':["MATX", 4, 128, 1, 3, 2],
'华南 X99-4MF':["MATX", 4, 128, 1, 3, 2],
'华南 X99-MTF':["MATX", 4, 64, 1, 4, 3],
'华南 X99M-F':["MATX", 2, 64, 1, 3, 2],
'华南 X99M-HD3':["MATX", 4, 128, 1, 3, 2],
'华南 X99-P4T':["MATX", 4, 128, 2, 4, 2],
'华南 X99-CD4':["ATX", 4, 128, 1, 8, 5],
'华南 X99-T8':["ATX", 8, 256, 2, 8, 5],
'华南 X99-TD3':["ATX", 4, 128, 2, 6, 4],
'华南 X99-8D3':["EATX", 8, 256, 2, 6, 3],
'华南 X99-8D':["EATX", 8, 512, 1, 10, 4],
'华南 X99-TF':["ATX", 8, 128, 2, 8, 5],
'华南 X99-F8 V6.0':["ATX", 8, 256, 2, 8, 5],
'华南 X99-CD4 GAMING':["ATX", 4, 128, 1, 8, 5],
'华南 X99-CD3 GAMING':["ATX", 4, 128, 1, 8, 5],
'华南 X99-T8 GAMING V6.0':["ATX", 8, 256, 2, 8, 5],
'华南 X99-TF GAMING V6.0':["ATX", 8, 128, 2, 8, 5],
'华南 X99-4MT V2.0':["MATX", 4, 128, 1, 3, 1],
'华南 X99-4MF PLUS':["MATX", 4, 128, 1, 3, 2],
'华南 X99-8D3 PRO':["EATX", 8, 256, 2, 6, 3],
'华南 X10X99-8D':["EATX", 8, 512, 1, 10, 4],
'华南 X99-MTF V1.0':["MATX", 4, 64, 1, 4, 3],
'华南 H311 VHD3':["MATX", 2, 16, 1, 4, 2],
'华南 H311-D3 V2.0':["MATX", 2, 16, 1, 4, 2],
'华硕 ROG ZENITH EXTREME':["EATX", 8, 128, 2, 8, 4],
'技嘉 X399 AORUS XTREME':["EATX", 8, 128, 2, 8, 4],
'华硕 X99-A II':["ATX", 8, 128, 1, 8, 4],
'技嘉 X99-UD4':["ATX", 8, 128, 1, 10, 4],
'微星 X99A SLI PLUS':["ATX", 8, 128, 2, 10, 4],
'华擎 X99 Taichi':["ATX", 8, 128, 2, 10, 3],
'铭瑄 MS-Terminator B760M D4':["MATX", 4, 128, 3, 4, 2, "DDR4"],
'华硕 PRIME H610M-F D4':["MATX", 2, 64, 1, 4, 2, "DDR4"],
'昂达 H610-VH4-B':["MATX", 2, 64, 1, 3, 2, "DDR4"],
'精粤 H610M-D PLUS':["MATX", 2, 64, 2, 4, 2, "DDR4"],
'精粤 H610M-K':["MATX", 2, 64, 2, 3, 2, "DDR4"],
'精粤 H610M-E':["MATX", 2, 64, 2, 3, 2, "DDR4"],
'精粤 H610M-GAMING':["MATX", 2, 64, 2, 4, 2, "DDR4"],
'精粤 H610M-GAMING WIFI':["MATX", 2, 64, 2, 4, 2, "DDR4"],
'铭瑄 MS-挑战者 B660M-F':["MATX", 2, 64, 1, 3, 2, "DDR4"],
'七彩虹 网驰 B660M-G DELUXE V20':["MATX", 2, 64, 2, 4, 2, "DDR4"],
'华硕 B660M-T D4':["MATX", 2, 64, 1, 4, 3, "DDR4"],
'华硕 EX-B660M-V5 PRO D4':["MATX", 2, 64, 2, 4, 3, "DDR4"],
'华硕 EX-B760M-V5 D4':["MATX", 2, 64, 2, 4, 3, "DDR4"],
'华硕 B760M-AYW WIFI D4':["MATX", 2, 64, 2, 4, 3, "DDR4"],
'昂达 B760E-B':["MATX", 2, 64, 1, 4, 2, "DDR4"],
'华硕 A620M-AYW WIFI':["MATX", 2, 128, 2, 4, 2, "DDR5"],
'华硕 PRIME A620M-K':["MATX", 2, 96, 1, 4, 2, "DDR5"],
'微星 PRO A620M-E':["MATX", 2, 128, 1, 4, 2, "DDR5"],
'精粤 B650M-D':["MATX", 2, 64, 2, 2, 2, "DDR5"],
'精粤 B650I Night Devil V2.3':["ITX", 2, 96, 2, 4, 1, "DDR5"],
'铭瑄 MS-Challenger B650M-K WIFI':["MATX", 2, 96, 1, 2, 2, "DDR5"],
'华硕 B650M-AYW WIFI':["MATX", 2, 96, 2, 4, 2, "DDR5"],
'华硕 TUF GAMING B650M-E WIFI':["MATX", 4, 192, 2, 4, 3, "DDR5"],
'华硕 TUF GAMING B650M-PLUS WIFI':["MATX", 4, 256, 2, 4, 3, "DDR5"],
'微星 B650M GAMING WIFI':["MATX", 2, 128, 2, 4, 2, "DDR5"],
'铭瑄 MS-Terminator B650M WIFI6':["MATX", 4, 192, 2, 4, 3, "DDR5"],
'微星 MAG B650M MORTAR WIFI':["MATX", 4, 256, 2, 6, 3, "DDR5"],
'华硕 ROG STRIX B650-A GAMING WIFI':["ATX", 4, 192, 3, 4, 4, "DDR5"],
'微星 MPG X670E CARBON WIFI':["ATX", 4, 256, 4, 6, 3, "DDR5"],
'华擎 X670E Taichi':["EATX", 4, 256, 4, 8, 2, "DDR5"],

'微星 B760M BOMBER WIFI D5':["MATX", 2, 128, 2, 4, 2, "DDR5"],
'华硕 PRIME Z790-P WIFI':["ATX", 4, 192, 3, 4, 4, "DDR5"],
'华硕 PRIME Z790M-PLUS':["MATX", 4, 192, 3, 4, 2, "DDR5"],
'华硕 ROG STRIX Z790-I GAMING WIFI':["ITX", 2, 96, 2, 2, 1, "DDR5"],
'华擎 H410M-ITX/ac':["ITX", 2, 64, 1, 4, 1, "DDR4"],
'华硕 PRIME X299-A II':["ATX", 8, 256, 2, 8, 6],
'微星 X299 SLI PLUS':["ATX", 8, 128, 2, 8, 6],
'华擎 X299 Taichi CLX':["ATX", 8, 256, 3, 8, 5],
'华硕 PRIME X299-DELUXE':["ATX", 8, 128, 2, 7, 6],
'华硕 Pro WS TRX50-SAGE WIFI':["EATX", 4, 1024, 3, 4, 5, "DDR5"],
'华硕 ROG ZENITH EXTREME':["EATX", 8, 128, 3, 6, 6],
'微星 X399 SLI PLUS':["ATX", 8, 128, 3, 8, 6],

'华擎 H510M-ITX/ac':["ITX", 2, 64, 1, 4, 1, "DDR4"],
'微星 H510I PRO WIFI':["ITX", 2, 64, 1, 4, 1, "DDR4"],
'铭瑄 MS-挑战者 H510ITX':["ITX", 2, 64, 1, 2, 1, "DDR4"],
'七彩虹 CVN H510I GAMING V20':["ITX", 2, 64, 1, 4, 1, "DDR4"],
'铭瑄 MS-Terminator B860M':["MATX", 4, 192, 3, 4, 3, "DDR5"],
'铭瑄 MS-Challenger H810M-K WIFI':["MATX", 2, 96, 1, 2, 2, "DDR5"],
'铭瑄 MS-eSport H810M WIFI ICE':["MATX", 2, 96, 2, 2, 2, "DDR5"],
'铭瑄 MS-Challenger H810ITX WIFI':["ITX", 2, 96, 2, 4, 1, "DDR5"],
'七彩虹 BATTLE-AX B860M-PLUS S WIFI7 V20':["MATX", 4, 192, 3, 4, 2, "DDR5"],
'七彩虹 BATTLE-AX B860M-PLUS WIFI V20':["MATX", 4, 192, 3, 4, 2, "DDR5"],
'七彩虹 BATTLE-AX B860M-WHITE WIFI V20':["MATX", 4, 192, 3, 4, 2, "DDR5"],
'七彩虹 BATTLE-AX B860M-E WIFI V20':["MATX", 2, 96, 3, 4, 2, "DDR5"],
'七彩虹 BATTLE-AX B860M-P WIFI V20':["MATX", 2, 96, 2, 4, 2, "DDR5"],
'七彩虹 CVN B860I GAMING FROZEN V20':["ITX", 2, 96, 2, 4, 1, "DDR5"],
'七彩虹 CVN B860M GAMING FROZEN V20':["MATX", 4, 192, 3, 4, 2, "DDR5"],
'微星 B860M GAMING PLUS WIFI6E':["MATX", 4, 256, 3, 4, 4, "DDR5"],
'微星 MAG B860M MORTAR WIFI':["MATX", 4, 256, 3, 4, 2, "DDR5"],
'微星 PRO Z890-P WIFI6E':["ATX", 4, 256, 4, 4, 4, "DDR5"],
'华擎 B860M-X WiFi':["MATX", 2, 128, 2, 4, 3, "DDR5"],
'华擎 B860M-H2':["MATX", 2, 128, 2, 4, 3, "DDR5"],
'华擎 B860M Pro RS WiFi':["MATX", 4, 256, 3, 4, 2, "DDR5"],
'铭瑄 MS-Terminator B860M WIFI':["MATX", 4, 192, 3, 4, 3, "DDR5"],

'铭瑄 MS-H110M 全固版':["MATX", 2, 32, 0, 4, 1],
'铭瑄 MS-B150M Combo':["MATX", 4, 32, 1, 5, 2],
'华硕 M5A78L-M LX3':["MATX", 2, 16, 0, 4, 2],
'技嘉 GA-78LMT-S2P':["MATX", 2, 8, 0, 6, 2],
'微星 760GM-P23 (FX)':["MATX", 2, 16, 0, 6, 2],
'华擎 760GM-HDV':["MATX", 2, 32, 0, 4, 2],
'华硕 M5A97 R2.0':["ATX", 4, 32, 0, 6, 4],
'七彩虹 战斧C.A970 X5 V14':["ATX", 4, 32, 0, 6, 4],
'华硕 PRIME H510M-F':["MATX", 2, 64, 1, 4, 2],
'微星 H510M PRO':["MATX", 2, 64, 1, 4, 2],
'七彩虹 H510M-D M.2':["MATX", 2, 64, 1, 4, 2],
'华硕 PRIME B560M-K':["MATX", 4, 128, 2, 6, 2],
'技嘉 B560M DS3H':["MATX", 4, 128, 2, 6, 2],
'七彩虹 B560M-D PRO':["MATX", 4, 128, 2, 6, 2],
'华硕 TUF GAMING B460M-PLUS':["MATX", 4, 128, 2, 6, 2],
'微星 B460M PRO-VDH WIFI':["MATX", 4, 128, 1, 6, 2],
'华擎 Z490 Phantom Gaming 4':["ATX", 4, 128, 2, 6, 3],
'华擎 H510M-HDV/M.2':["MATX", 2, 64, 1, 4, 2],
'华硕 Pro WS TRX50-SAGE WIFI':["EATX", 4, 1024, 3, 4, 5],
'华擎 TRX50 WS':["ATX", 4, 512, 3, 8, 4],
'华硕 EX-B360M-V3':["MATX", 2, 32, 0, 4, 3],
'华擎 B365M Pro4':["MATX", 4, 64, 2, 6, 3],
'华擎 B365M-HDV':["MATX", 2, 32, 1, 6, 3],
'华硕 PRIME B365M-A':["MATX", 4, 64, 2, 6, 3],
'华硕 PRIME Z370-A':["ATX", 4, 64, 2, 6, 7],
'华硕 PRIME Z370-P':["ATX", 4, 64, 2, 4, 6],
'微星 Z370-OC PRO':["ATX", 4, 64, 1, 6, 6],
'微星 Z370M MORTAR':["MATX", 4, 64, 2, 6, 2],
'华硕 ROG STRIX Z370-E':["ATX", 4, 64, 2, 6, 3],
'精粤 B450M PRO':["MATX", 2, 64, 1, 4, 2],
'华硕 PRIME A520M-K':["MATX", 2, 64, 1, 4, 2],
'昂达 A520-VH':["MATX", 2, 64, 1, 4, 2],
'华硕 PRIME X570-P':["ATX", 4, 128, 1, 4, 4],
'七彩虹 C.H110M-K 全固态版 V20':["MATX", 2, 32, 0, 4, 1],
'七彩虹 战斧C.B150M-D 魔音版 V22':["MATX", 2, 32, 0, 4, 3],
'七彩虹 战斧C.Z170 魔音版 V21':["ATX", 4, 64, 1, 4, 4],
'七彩虹 战斧B365M-D 魔音版 V20':["MATX", 2, 64, 1, 5, 2],
'微星 H270 PC MATE':["ATX", 4, 64, 2, 6, 5],
'华硕 ROG STRIX Z270E GAMING':["ATX", 4, 64, 2, 6, 7],
'华硕 ROG STRIX Z390-E GAMING':["ATX", 4, 64, 2, 6, 6],
'微星 MPG Z390 GAMING EDGE AC':["ATX", 4, 128, 2, 6, 6],
'七彩虹 战斧 B550M-GAMING WIFI6E V14':["MATX", 2, 64, 2, 4, 1],
'精粤 A520M-H':["MATX", 2, 64, 1, 4, 2],
'精粤 B550M PRO':["MATX", 4, 128, 2, 4, 2],
'精粤 B550M GAMING ARGB':["MATX", 4, 128, 2, 6, 2],
'华擎 B550M-HDV':["MATX", 4, 128, 2, 4, 2],
'精粤 B450I-PLUS':["ITX", 2, 64, 1, 4, 1],
'精粤 B550I GAMING':["ITX", 2, 64, 2, 4, 1],
'华擎 A520M-ITX/ac':["ITX", 2, 64, 1, 4, 1],
'昂达 A520SD4-ITX':["ITX", 2, 64, 1, 4, 1]
};
  B.forEach(b=>{const f=MB_SPEC_FIX[b.n];if(!f)return;if(f[0]!=null)b.ff=f[0];if(f[1]!=null)b.dimm=f[1];if(f[2]!=null)b.max=f[2];if(f[3]!=null)b.m2=f[3];if(f[4]!=null)b.sata=f[4];if(f[5]!=null)b.pcie=f[5];if(f[6]!=null)b.m=f[6];});
  const MB_U_PRICE={'华硕 PRIME A620M-K':330,'微星 PRO A620M-E':318,'华硕 A620M-AYW WIFI':400,'华硕 B650M-AYW WIFI':490,'华硕 TUF GAMING B650M-E WIFI':599,'华硕 TUF GAMING B650M-PLUS WIFI':746,'微星 B650M GAMING WIFI':712,'华硕 ROG STRIX B650-A GAMING WIFI':845,'华硕 PRIME X299-DELUXE':1400,'华硕 PRIME X299-A II':1300,'华擎 TRX40 Creator':1590,'微星 B760M BOMBER WIFI D5':399,'华硕 PRIME Z790-P WIFI':592,'华硕 PRIME Z790M-PLUS':885,'华硕 ROG STRIX Z790-I GAMING WIFI':968,'华硕 ROG STRIX Z790-A GAMING WIFI':1063,'微星 MAG B760M MORTAR WIFI D5':539,'华硕 PRIME H610M-E D4':324,'铭瑄 MS-挑战者 H610M':235,'昂达 H610-VH4-B':257,'华硕 EX-B660M-V5 D4':305,'铭瑄 MS-挑战者 B660M-K':265,'七彩虹 网驰 B660M-G DELUXE V20':275,'华硕 EX-B760M-V5 D4':394,'昂达 B760E-B':334,'铭瑄 MS-H110M 全固版':119,'铭瑄 MS-B150M Combo':119,'华硕 Z170-AR':136,'华硕 PRIME B250M-K':161,'技嘉 B250M-D3H':161,'技嘉 Z270X-UD3':176,'华硕 PRIME H410M-K':148,'技嘉 H410M-H':149,'技嘉 B460M-DS3H':178,'华硕 PRIME B460M-K':179,'华硕 ROG STRIX Z490-A':239,'微星 MPG Z490 GAMING PLUS':229,'七彩虹 CVN Z490':199,'微星 H410M PRO':148,'华硕 PRIME H510M-F':179,'微星 H510M PRO':189,'七彩虹 H510M-D M.2':168,'华硕 PRIME B560M-K':209,'技嘉 B560M DS3H':209,'七彩虹 B560M-D PRO':178,'微星 B460M MORTAR':230,'华擎 970 Pro3':88,'七彩虹 战斧C.A970 X5 V14':82,'铭瑄 MS-挑战者 B460M':128,'华硕 EX-B360M-V3':179,'微星 B360M MORTAR':199,'华擎 B365M Pro4':229,'华擎 B365M-HDV':209,'华硕 PRIME B365M-A':229,'华硕 PRIME Z370-A':289,'华硕 PRIME Z370-P':219,'微星 Z370-OC PRO':205,'微星 Z370M MORTAR':339,'华硕 ROG STRIX Z370-E':429,'华硕 PRIME A320M-K':188,'微星 B450M MORTAR':318,'华硕 TUF B550M-PLUS':637,'华硕 TUF B450M-PRO':371,'华擎 B450M Pro4':364,'华硕 PRIME A520M-K':245,'昂达 A520-VH':242,'华硕 TUF X570-PLUS':704,'华硕 PRIME X570-P':480,'华擎 A320M-HDV':160,'微星 A320M-A PRO':159,'七彩虹 断剑C.A320M':138,'微星 B550M MORTAR':652,'华擎 X570 Steel Legend':759,'微星 MPG X570 GAMING EDGE':598,'七彩虹 C.H110M-K 全固态版 V20':122,'七彩虹 战斧C.B150M-D 魔音版 V22':122,'七彩虹 战斧C.Z170 魔音版 V21':136,'七彩虹 战斧B365M-D 魔音版 V20':199,'微星 H270 PC MATE':166,'华硕 ROG STRIX Z270E GAMING':176,'华硕 ROG STRIX Z390-E GAMING':480,'微星 MPG Z390 GAMING EDGE AC':299,'七彩虹 战斧 B550M-GAMING WIFI6E V14':479,'华擎 B550M-HDV':359,'昂达 A520SD4-ITX':428,'华擎 A520M-ITX/ac':400,'华擎 B460M Pro4':250,'华擎 H410M-ITX/ac':279,'华擎 H510M-ITX/ac':239,'微星 H510I PRO WIFI':335,'铭瑄 MS-挑战者 H510ITX':200,'七彩虹 CVN H510I GAMING V20':298,'华擎 H410M-HDV':156,'华擎 H510M-HDV/M.2':176,'华硕 TUF GAMING B460M-PLUS':258,'微星 B460M PRO-VDH WIFI':198,'华擎 Z490 Phantom Gaming 4':214};
  const MB_PRICE={'精粤 X99M-D D3':208,'精粤 X99M-G D4/ARGB':208,'精粤 X99-TI D3 PLUS':399,'精粤 X99-TI D4 PLUS':399,'华硕 PRIME A620M-K':729,'精粤 B650M-D':409,'精粤 B650I Night Devil V2.3':479,'铭瑄 MS-Challenger B650M-K WIFI':569,'铭瑄 MS-Terminator B650M WIFI6':769,'微星 MAG B650M MORTAR WIFI':1018,'华硕 ROG STRIX B650-A GAMING WIFI':1558,'铭瑄 MS-Challenger H810M-K WIFI':539,'铭瑄 MS-eSport H810M WIFI ICE':689,'铭瑄 MS-Challenger H810ITX WIFI':668,'七彩虹 BATTLE-AX B860M-PLUS S WIFI7 V20':884,'七彩虹 BATTLE-AX B860M-E WIFI V20':736,'七彩虹 CVN B860I GAMING FROZEN V20':1599,'微星 MAG B860M MORTAR WIFI':1520,'微星 PRO Z890-P WIFI6E':1670,'华擎 B860M-X WiFi':719,'华擎 B860M Pro RS WiFi':999,'铭瑄 MS-Terminator B860M WIFI':858,'华硕 TUF GAMING B860M-PLUS WIFI':1259,'微星 PRO B860M-B WIFI':1040,'铭瑄 MS-Terminator B860M':809,'华南 X99-4MT V2.0':198,'华南 X99-4MF PLUS':208,'华南 X99-MTF V1.0':238,'华南 X99M-F':188,'华南 X99M-HD3':196,'华南 X99-P4T':228,'华南 X99-CD3 GAMING':316,'华南 X99-CD4 GAMING':346,'华南 X99-T8 GAMING V6.0':428,'华南 X99-TD3':318,'华南 X99-8D3 PRO':468,'华南 X10X99-8D':528,'华南 X99-F8 V6.0':362,'华南 X99-TF GAMING V6.0':398,'精粤 B450M PRO':245,'精粤 H610M-D PLUS':309,'七彩虹 战斧 B550M-GAMING WIFI6E V14':542,'精粤 A520M-H':308,'精粤 B550M PRO':388,'精粤 B550M GAMING ARGB':478,'华擎 B550M-HDV':669,'精粤 B450I-PLUS':418,'精粤 B550I GAMING':438,'华南 B85-ITX':255,'华擎 A520M-ITX/ac':688};
  B.forEach(b=>{const pv=MB_PRICE[b.n],uv=MB_U_PRICE[b.n];
    if(pv!=null)b.p=pv;
    if(uv!=null){b.u=uv;if(pv==null)b.p=null;}
  });;
  B.forEach(b=>{if(/^(精粤|劲鲨|华南)/.test(b.n))b.u=null;});
  const MB_NEW_ONLY_EARLY=new Set(['精粤 B650M-D','精粤 B650I Night Devil V2.3','铭瑄 MS-Challenger B650M-K WIFI','铭瑄 MS-Terminator B650M WIFI6','微星 MAG B650M MORTAR WIFI','华硕 TUF GAMING B860M-PLUS WIFI','微星 PRO B860M-B WIFI','铭瑄 MS-Challenger H810M-K WIFI','铭瑄 MS-eSport H810M WIFI ICE','铭瑄 MS-Challenger H810ITX WIFI','七彩虹 BATTLE-AX B860M-PLUS S WIFI7 V20','七彩虹 BATTLE-AX B860M-PLUS WIFI V20','七彩虹 BATTLE-AX B860M-WHITE WIFI V20','七彩虹 BATTLE-AX B860M-E WIFI V20','七彩虹 BATTLE-AX B860M-P WIFI V20','七彩虹 CVN B860I GAMING FROZEN V20','七彩虹 CVN B860M GAMING FROZEN V20','微星 B860M GAMING PLUS WIFI6E','微星 MAG B860M MORTAR WIFI','微星 PRO Z890-P WIFI6E','华擎 B860M-X WiFi','华擎 B860M-H2','华擎 B860M Pro RS WiFi','铭瑄 MS-Terminator B860M WIFI']);
  B.forEach(b=>{if(MB_NEW_ONLY_EARLY.has(b.n))b.u=null;});
  /* 只有全新实拍价的板子：二手价待闲鱼实拍，先置空（必须在 p≥u×1.15 约束之前） */
  const MB_USED_ONLY=new Set(['微星 PRO A620M-E','华硕 A620M-AYW WIFI','华硕 B650M-AYW WIFI','华硕 TUF GAMING B650M-E WIFI','华硕 TUF GAMING B650M-PLUS WIFI','微星 B650M GAMING WIFI','华硕 PRIME X299-DELUXE','华硕 PRIME X299-A II','微星 B760M BOMBER WIFI D5','华硕 PRIME Z790-P WIFI','华硕 PRIME Z790M-PLUS','华硕 ROG STRIX Z790-I GAMING WIFI','华硕 ROG STRIX Z790-A GAMING WIFI','微星 MAG B760M MORTAR WIFI D5','华硕 PRIME H610M-E D4','铭瑄 MS-挑战者 H610M','昂达 H610-VH4-B','华硕 EX-B660M-V5 D4','铭瑄 MS-挑战者 B660M-K','七彩虹 网驰 B660M-G DELUXE V20','华硕 B660M-T D4','华硕 PRIME B760M-K D4','华硕 EX-B760M-V5 D4','昂达 B760E-B']);
  B.forEach(b=>{if(MB_USED_ONLY.has(b.n))b.p=null;});
  /* LGA1151 只有全新库存板，不挂二手 */
  /* 1151：H310/H311 这类新板品牌只挂全新；其余（H110/B150/Z170/H270/B250/Z270）挂实拍二手价 */
  B.forEach(b=>{
    if(b.s!=='LGA1151'&&b.s!=='LGA1151V2')return;
    const isNewBrand=/^(华南|精粤|劲鲨)/.test(b.n)||/H3(10|11)/.test(b.n);
    if(isNewBrand)b.u=null;   /* 新板品牌不挂二手 */
  });
  /* 1700 以前平台：全新板只来自华南/精粤/劲鲨，其余只挂二手 */
  const OLD_SOCK=new Set(['LGA1155','LGA1150','LGA1151','LGA1151V2','LGA1200','LGA2011-3','AM3+']);
  B.forEach(b=>{
    if(!OLD_SOCK.has(b.s))return;
    if(!/^(华南|精粤|劲鲨)/.test(b.n)&&MB_PRICE[b.n]==null)b.p=null;
  });
  /* 清理既无全新价也无有效二手价的主板（避免出现 1 元假价） */
  for(let _i=B.length-1;_i>=0;_i--){
    const _b=B[_i];
    if((_b.p==null)&&(_b.u==null||_b.u<=1))B.splice(_i,1);
  }
  /* B550/X570 仍有全新货：按二手价上浮 20% 生成全新价 */
  B.forEach(b=>{
    if(b.s!=='AM4'||!b.u||b.p!=null)return;
    if(/B550/.test(b.n)){
      if(/^(微星|华硕)/.test(b.n))return;      /* 微星/华硕 B550 无全新货 */
      b.p=Math.round(b.u*1.2);return;
    }
    /* X570 已停产，只有二手 */
  });
  /* 移除全部技嘉（GIGABYTE/AORUS）产品 */
  for(let _i=B.length-1;_i>=0;_i--){if(/技嘉/.test(B[_i].n))B.splice(_i,1);}
  for(let _i=K.length-1;_i>=0;_i--){if(/技嘉/.test(K[_i].n))K.splice(_i,1);}
  /* 劲鲨 H61M-I：17×17 ITX、2×DDR3、带 M.2（官方图） */
  B.forEach(b=>{if(b.n==='劲鲨 H61M-I'){b.ff='ITX';b.dimm=2;b.max=16;b.m2=1;b.sata=4;b.pcie=1;}});
  /* 精粤 H97I-PLUS 是 ITX 小板（型号带 i） */
  B.forEach(b=>{if(b.n==='精粤 H97I-PLUS'){b.ff='ITX';b.dimm=2;b.max=32;b.pcie=1;}});
  M.forEach(m=>{if(m.m==='DDR2'||m.m==='DDR3')m.p=null;});  /* 内存：DDR3 及更老没有全新货 */
  /* 显卡：GTX 10 系（含）以前、RTX 20 系、RX 5000 及更老——都已停产 */
  const deadGpu=/RTX\s?20\d0|GTX\s?(4|5|6|7|9|10)\d0|GT\s?(4|6|7)\d0|HD\s?\d|R[579]\s?\d|RX\s?(3|4|5)\d0|Vega|Titan\s?(X|V|Z|Black)/i;
  G.forEach(g=>{if(deadGpu.test(g.n))g.p=null;});
})();

/* 抓不到实价的冷门机箱/散热：从游戏里删掉（名单见 PRUNE_UNPRICED） */
const PRUNE_UNPRICED=[];  /* 这些型号的价格已经补上，不再剔除 */
(function pruneUnpriced(){const dead=new Set(PRUNE_UNPRICED);
  [K,H].forEach(arr=>{for(let i=arr.length-1;i>=0;i--){if(dead.has(arr[i].n))arr.splice(i,1);}});
})();
// 档位按产品线划分，不因某款停产或手机端精简目录而改变。
function assignTiers(){
  for(const [cat,list] of Object.entries(MAP)){
    for(const p of list)p.tier=WCSeries.tier(cat,p);
  }
}
const MAP={cpu:C,mb:B,ram:M,gpu:G,cooler:H,psu:P,case:K,disk:ST};
assignTiers();
const catOf=new Map();
Object.entries(MAP).forEach(([cat,arr])=>arr.forEach(x=>catOf.set(x,cat)));
const cheapest=x=>Math.min(x.p??1e9,x.u??1e9);



/* ================= 闲鱼实测校准（2026-10-27） =================
   数据来源：goofish.com 搜索接口，每关键词 30 条在售挂牌价的中位数。
   完整行情见 data/xianyu行情.md。
   - 有实测的型号直接覆盖
   - 其余按品类中位倍率平移（显卡 ×1.4，15000 元以上旗舰不缩放；CPU ×1.2；内存 ×0.9；机械盘 ×0.6；NVMe ×0.94） */
const XY_GPU_FIX={'NVIDIA GeForce GTX 1060 6G':619,'NVIDIA GeForce GTX 1650':620,
'NVIDIA GeForce GTX 1660 Super':849,'NVIDIA GeForce RTX 2060':710,
'NVIDIA GeForce RTX 3060 12G':2180,'NVIDIA GeForce RTX 3070':2194,
'NVIDIA GeForce RTX 4060':2599,'NVIDIA GeForce RTX 3090':8844,
'NVIDIA GeForce RTX 4070':5474,'NVIDIA GeForce RTX 5080':15500,
'AMD Radeon RX 580 8G':416,'AMD Radeon RX 6600':1140};
const XY_CPU_FIX={'Intel Core i7-4790K':316,'Intel Core i5-10400F':549,'Intel Core i7-10700K':960,
'Intel Core i5-13600K':1159,'Intel Core i3-12100F':462,'Intel Core i5-13400F':700,
'AMD Ryzen 5 3600':383,'AMD Ryzen 5 5600':621,'AMD Ryzen 5 7500F':520,'AMD Ryzen 7 5800X3D':2199};
G.forEach(g=>{if(XY_GPU_FIX[g.n]!=null){g.u=XY_GPU_FIX[g.n];return;}if(g.u<15000)g.u=Math.round(g.u*1.4);});
C.forEach(c=>{if(XY_CPU_FIX[c.n]!=null){c.u=XY_CPU_FIX[c.n];return;}c.u=Math.round(c.u*1.2);});
M.forEach(m=>{if(m.u!=null)m.u=Math.round(m.u*0.9);});   /* 只卖全新的件 u 是 null，别被算成 0（0 会被当成「最便宜」） */
ST.forEach(d=>{d.u=Math.round(d.u*(d.kind==='hdd'?0.85:(d.kind==='m2'?1.23:1)));});
/* ===== topcpu.net 跑分校准（2026-10-27） ===== */
const TC_CPU_FIX={"Intel Core i5-6400":3214,"Intel Core i5-6500":3420,"Intel Core i5-6600K":3963,"Intel Core i7-6700":4841,"Intel Core i7-6700K":5646,"Intel Core i7-7700":5443,"Intel Core i7-7700K":5881,"Intel Core i3-8100":3597,"Intel Core i3-9100F":3686,"Intel Core i5-8400":5798,"Intel Core i5-8600K":6612,"Intel Core i5-9400F":5579,"Intel Core i7-8700K":8734,"Intel Core i7-9700K":9416,"Intel Core i9-9900":12084,"Intel Core i3-10100":5565,"Intel Core i3-10105F":5689,"Intel Core i5-11400":9558,"Intel Core i5-11400F":10168,"Intel Core i7-10700":10429,"Intel Core i7-10700K":12983,"Intel Core i7-11700K":15011,"Intel Core i9-10900K":13761,"Intel Core i9-11900K":16211,"Intel Core i3-12100":7985,"Intel Core i3-12100F":8443,"Intel Core i5-12400F":12344,"Intel Core i5-12490F":11488,"Intel Core i5-13400":14311,"Intel Core i5-13400F":14311,"Intel Core i5-14600K":23983,"Intel Core i9-14900K":38497,"AMD Ryzen 3 1200":3010,"AMD Ryzen 3 3100":5627,"AMD Ryzen 5 1600":6233,"AMD Ryzen 5 2600":7101,"AMD Ryzen 5 5500":10550,"AMD Ryzen 7 1700":8046,"AMD Ryzen 7 2700X":10106,"AMD Ryzen 7 3700X":12173,"AMD Ryzen 7 5700X":14028,"AMD Ryzen 5 7500F":13809,"AMD Ryzen 5 8400F":13361,"AMD Ryzen 5 9600X":16284,"AMD Ryzen 7 9700X":19539};
const TC_GPU_FIX={"NVIDIA GeForce GT 1030":1087,"NVIDIA GeForce GTX 750":1169,"NVIDIA GeForce GTX 750 Ti":1276,"NVIDIA GeForce GTX 770":2153,"NVIDIA GeForce GTX 780":2790,"NVIDIA GeForce GTX 950":1903,"NVIDIA GeForce GTX 980 Ti":5789,"NVIDIA GeForce GTX 1050":1734,"NVIDIA GeForce GTX 1050 Ti":2353,"NVIDIA GeForce GTX 1060 3G":3863,"NVIDIA Titan X (Pascal)":9844,"NVIDIA Titan V":13217,"NVIDIA GeForce GTX 1630":2100,"NVIDIA GeForce GTX 1650":3566,"NVIDIA GeForce GTX 1650 GDDR6":3566,"NVIDIA GeForce RTX 2060":7572,"NVIDIA GeForce RTX 2080 Ti":14622,"NVIDIA GeForce RTX 3050 6G":4853,"NVIDIA GeForce RTX 3060 8G":7384,"NVIDIA GeForce RTX 4070 Super":21035,"NVIDIA GeForce RTX 5050":10205,"NVIDIA GeForce RTX 5060":13731,"NVIDIA GeForce RTX 5070":22683,"NVIDIA GeForce RTX 5090 D":48052,"AMD Radeon HD 7850":1334,"AMD Radeon HD 7950":1969,"AMD Radeon HD 7970":2310,"AMD Radeon R7 250":561,"AMD Radeon R7 260X":1476,"AMD Radeon R7 360":1371,"AMD Radeon R9 270":1603,"AMD Radeon R9 270X":1769,"AMD Radeon R9 280X":2348,"AMD Radeon R9 380":2757,"AMD Radeon R9 380X":3011,"AMD Radeon R9 390":3964,"AMD Radeon R9 390X":4259,"AMD Radeon RX 460":1754,"AMD Radeon RX 480":4137,"AMD Radeon RX 550":1194,"AMD Radeon RX 560":1855,"AMD Radeon RX 5500 XT":4858,"AMD Radeon RX 5700 XT":9425,"AMD Radeon VII":8923,"AMD Radeon RX 6400":3585,"AMD Radeon RX 6700":11195,"AMD Radeon RX 6700 XT":12804,"AMD Radeon RX 6750 XT":13542,"AMD Radeon RX 6900 XT":20764,"AMD Radeon RX 9070":26876,"AMD Radeon RX 9070 XT":30445};
C.forEach(c=>{if(TC_CPU_FIX[c.n]!=null)c.cs=TC_CPU_FIX[c.n];});
G.forEach(g=>{if(TC_GPU_FIX[g.n]!=null)g.ts=TC_GPU_FIX[g.n];});
/* ===== 补充常用型号（2026-10-27）=====
   价格：闲鱼实测中位（data/xianyu/）；跑分：topcpu.net 或同代同规格推算。
   追加在标定之后，因此保持给定值不再被整族系数缩放。 */
C.push(
 {n:'Intel Core i5-13490F',s:'LGA1700',m:'DDR4',t:65,ig:0,cs:14300,p:900,u:720},
 {n:'Intel Core i5-12600KF',s:'LGA1700',m:'DDR4',t:125,ig:0,cs:17600,p:null,u:800},
 {n:'Intel Core i7-11700F',s:'LGA1200',m:'DDR4',t:65,ig:0,cs:11500,p:null,u:700},
 {n:'Intel Core i9-11900F',s:'LGA1200',m:'DDR4',t:65,ig:0,cs:14500,p:null,u:900},
 {n:'Intel Core i5-10600KF',s:'LGA1200',m:'DDR4',t:125,ig:0,cs:9000,p:null,u:450},
 {n:'AMD Ryzen 5 5600GT',s:'AM4',m:'DDR4',t:65,ig:1,cs:11000,p:780,u:550},
 {n:'AMD Ryzen 9 3900XT',s:'AM4',m:'DDR4',t:105,ig:0,cs:19000,p:null,u:1100}
);
/* 2026-10-30 按淘宝实拍补的 FX / 速龙（AM3+ 平台，价格取截图） */
C.push(
 {n:'AMD FX-4300',s:'AM3+',m:'DDR3',t:95,ig:0,cs:1700,p:null,u:22},
 
 
 
 
 
 
 
 {n:'AMD FX-8300',s:'AM3+',m:'DDR3',t:95,ig:0,cs:3000,p:null,u:98},
 
 {n:'AMD Athlon X4 640',s:'AM3+',m:'DDR3',t:95,ig:0,cs:900,p:null,u:23},
 
 {n:'Intel Core i5-12500',s:'LGA1700',m:'DDR4',t:65,ig:1,cs:15000,p:null,u:1275},
 {n:'Intel Core i5-12600',s:'LGA1700',m:'DDR4',t:65,ig:1,cs:17000,p:null,u:1235},
 {n:'Intel Core i7-12700',s:'LGA1700',m:'DDR4',t:65,ig:1,cs:23000,p:1755,u:1595},
 {n:'Intel Core i9-12900K',s:'LGA1700',m:'DDR4',t:125,ig:1,cs:27000,p:2435,u:2155},
 {n:'Intel Core i9-12900KF',s:'LGA1700',m:'DDR4',t:125,ig:0,cs:27000,p:2265,u:2035},
 {n:'Intel Core i7-12700F',s:'LGA1700',m:'DDR4',t:65,ig:0,cs:23000,p:1575,u:1275},
 {n:'Intel Core i9-12900F',s:'LGA1700',m:'DDR4',t:65,ig:0,cs:27000,p:null,u:2050},
 {n:'Intel Core i9-12900KS',s:'LGA1700',m:'DDR4',t:150,ig:1,cs:28000,p:null,u:2060},
 {n:'Intel Core i3-13100F',s:'LGA1700',m:'DDR4',t:58,ig:0,cs:8300,p:625,u:520},
 {n:'Intel Core i3-13100',s:'LGA1700',m:'DDR4',t:58,ig:1,cs:8500,p:null,u:645},
 {n:'Intel Core i5-13600',s:'LGA1700',m:'DDR4',t:65,ig:1,cs:22000,p:null,u:1450},
 {n:'Intel Core i7-13700',s:'LGA1700',m:'DDR4',t:65,ig:1,cs:29000,p:null,u:2175},
 {n:'Intel Core i7-13700F',s:'LGA1700',m:'DDR4',t:65,ig:0,cs:29000,p:null,u:1585},
 {n:'Intel Core i7-13700KF',s:'LGA1700',m:'DDR4',t:125,ig:0,cs:30000,p:null,u:1628},
 {n:'Intel Core i3-14100',s:'LGA1700',m:'DDR4',t:58,ig:1,cs:8700,p:null,u:659},
 {n:'Intel Core i3-14100F',s:'LGA1700',m:'DDR4',t:58,ig:0,cs:8700,p:null,u:529},
 {n:'Intel Core i5-14400F',s:'LGA1700',m:'DDR4',t:65,ig:0,cs:15000,p:null,u:809},
 {n:'Intel Core i5-14500',s:'LGA1700',m:'DDR4',t:65,ig:1,cs:17000,p:null,u:1449},
 {n:'Intel Core i5-14600',s:'LGA1700',m:'DDR4',t:65,ig:1,cs:22000,p:null,u:1562},
 {n:'Intel Core i7-14700',s:'LGA1700',m:'DDR4',t:65,ig:1,cs:29000,p:null,u:1989},
 {n:'Intel Core i7-14700F',s:'LGA1700',m:'DDR4',t:65,ig:0,cs:29000,p:null,u:1959},
 {n:'Intel Core i7-14700KF',s:'LGA1700',m:'DDR4',t:125,ig:0,cs:30000,p:null,u:1989},
 {n:'Intel Core i7-14790F',s:'LGA1700',m:'DDR4',t:65,ig:0,cs:31000,p:null,u:1889},
 {n:'Intel Core i5-14400',s:'LGA1700',m:'DDR4',t:65,ig:1,cs:16000,p:1105,u:967},
 {n:'Intel Core i5-14490F',s:'LGA1700',m:'DDR4',t:65,ig:0,cs:18000,p:909,u:825},
 {n:'Intel Core i9-12900',s:'LGA1700',m:'DDR4',t:65,ig:1,cs:26000,p:null,u:2550},
 {n:'Intel Core i9-13900F',s:'LGA1700',m:'DDR4',t:65,ig:0,cs:33000,p:null,u:1699},
 {n:'Intel Core i9-13900',s:'LGA1700',m:'DDR4',t:65,ig:1,cs:33000,p:null,u:3099},
 {n:'Intel Core i9-13900KF',s:'LGA1700',m:'DDR4',t:125,ig:0,cs:39000,p:null,u:2079},
 {n:'Intel Core i9-14900',s:'LGA1700',m:'DDR4',t:65,ig:1,cs:34000,p:null,u:3279},
 {n:'Intel Core i9-14900KF',s:'LGA1700',m:'DDR4',t:125,ig:0,cs:39000,p:null,u:2499},
 {n:'AMD Ryzen 5 5500GT',s:'AM4',m:'DDR4',t:65,ig:1,cs:11000,p:1199,u:939},
 {n:'AMD Ryzen 5 5500X3D',s:'AM4',m:'DDR4',t:65,ig:0,cs:10600,p:null,u:1379},
 {n:'AMD Ryzen 7 5700G',s:'AM4',m:'DDR4',t:65,ig:1,cs:13800,p:null,u:1189},
 {n:'AMD Ryzen 5 7600X3D',s:'AM5',m:'DDR5',t:65,ig:1,cs:13500,p:null,u:1519},
 {n:'AMD Ryzen 5 8600G',s:'AM5',m:'DDR5',t:65,ig:1,cs:13000,p:null,u:900},
 {n:'AMD Ryzen 7 8700G',s:'AM5',m:'DDR5',t:65,ig:1,cs:15000,p:null,u:1399},
 {n:'AMD Ryzen 5 9500F',s:'AM5',m:'DDR5',t:65,ig:0,cs:13000,p:null,u:800},
 {n:'AMD Ryzen 9 9900X3D',s:'AM5',m:'DDR5',t:120,ig:1,cs:30000,p:null,u:2799},
 {n:'AMD Ryzen 9 9950X3D',s:'AM5',m:'DDR5',t:170,ig:1,cs:42000,p:4275,u:3699},
 {n:'AMD Ryzen 9 9850X3D',s:'AM5',m:'DDR5',t:120,ig:1,cs:25000,p:2935,u:2500},
 {n:'AMD Ryzen 5 7400F',s:'AM5',m:'DDR5',t:65,ig:0,cs:12800,p:809,u:650},
 {n:'AMD Ryzen 5 8500G',s:'AM5',m:'DDR5',t:65,ig:1,cs:11500,p:708,u:580},
 {n:'AMD Ryzen 3 3200G',s:'AM4',m:'DDR4',t:65,ig:1,cs:4200,p:315,u:200},
 {n:'AMD Ryzen 5 3400G',s:'AM4',m:'DDR4',t:65,ig:1,cs:5200,p:449,u:280},
 {n:'AMD Ryzen 5 4500',s:'AM4',m:'DDR4',t:65,ig:0,cs:7500,p:419,u:350},
 {n:'AMD Ryzen 5 2600X',s:'AM4',m:'DDR4',t:95,ig:0,cs:7600,p:null,u:235},
 {n:'AMD Ryzen 3 2200G',s:'AM4',m:'DDR4',t:65,ig:1,cs:3900,p:null,u:105},
 {n:'AMD Ryzen 5 2400G',s:'AM4',m:'DDR4',t:65,ig:1,cs:4500,p:null,u:250},
 {n:'AMD Ryzen 7 2700',s:'AM4',m:'DDR4',t:65,ig:0,cs:9300,p:null,u:315},
 {n:'AMD Ryzen 7 1700X',s:'AM4',m:'DDR4',t:95,ig:0,cs:8700,p:null,u:230},
 {n:'AMD Ryzen 5 1400',s:'AM4',m:'DDR4',t:65,ig:0,cs:4200,p:null,u:60},
 {n:'AMD Ryzen 3 3300X',s:'AM4',m:'DDR4',t:65,ig:0,cs:7000,p:null,u:289},
 {n:'AMD Ryzen 5 1500X',s:'AM4',m:'DDR4',t:65,ig:0,cs:5000,p:null,u:105},
 {n:'AMD Ryzen 7 3800X',s:'AM4',m:'DDR4',t:105,ig:0,cs:13000,p:null,u:580},
 {n:'AMD Ryzen 9 3950X',s:'AM4',m:'DDR4',t:105,ig:0,cs:24000,p:null,u:1380},
 {n:'AMD Ryzen 9 7900X3D',s:'AM5',m:'DDR5',t:120,ig:1,cs:28000,p:null,u:1999},
 {n:'AMD Ryzen 9 7950X3D',s:'AM5',m:'DDR5',t:120,ig:1,cs:36000,p:null,u:2799},
 {n:'Intel Core i5-3350P',s:'LGA1155',m:'DDR3',t:69,ig:0,cs:2800,p:null,u:24},
 {n:'Intel Xeon E3-1220 v2',s:'LGA1155',m:'DDR3',t:69,ig:0,cs:3332,p:null,u:30},
 {n:'Intel Core i5-3470S',s:'LGA1155',m:'DDR3',t:65,ig:1,cs:2600,p:null,u:51},
 {n:'Intel Core i5-3470T',s:'LGA1155',m:'DDR3',t:35,ig:1,cs:2100,p:null,u:50},
 {n:'Intel Core i5-2400S',s:'LGA1155',m:'DDR3',t:65,ig:1,cs:2200,p:null,u:41},
 /* 同档位只留代表：Ivy i3 + 奔腾 G（游戏里原本没有奔腾） */
 {n:'Intel Core i3-3220',s:'LGA1155',m:'DDR3',t:55,ig:1,cs:1800,p:null,u:16},
 {n:'Intel Pentium G2030',s:'LGA1155',m:'DDR3',t:55,ig:1,cs:800,p:null,u:13},
 {n:'Intel Xeon E3-1220 v3',s:'LGA1150',m:'DDR3',t:80,ig:0,cs:4300,p:null,u:58},
 {n:'Intel Xeon E3-1226 v3',s:'LGA1150',m:'DDR3',t:84,ig:1,cs:4420,p:null,u:92},
 {n:'Intel Core i3-4160T',s:'LGA1150',m:'DDR3',t:35,ig:1,cs:1600,p:null,u:35},
 {n:'Intel Core i3-8300',s:'LGA1151V2',m:'DDR4',t:62,ig:1,cs:4000,p:null,u:130},
 {n:'Intel Core i3-8350K',s:'LGA1151V2',m:'DDR4',t:91,ig:1,cs:4300,p:null,u:145},
 {n:'Intel Core i5-8600',s:'LGA1151V2',m:'DDR4',t:65,ig:1,cs:6400,p:null,u:300},
 {n:'Intel Core i3-8100T',s:'LGA1151V2',m:'DDR4',t:35,ig:1,cs:3200,p:null,u:105},
 {n:'Intel Core i5-8400T',s:'LGA1151V2',m:'DDR4',t:35,ig:1,cs:5200,p:null,u:275},
 {n:'Intel Core i7-8700T',s:'LGA1151V2',m:'DDR4',t:35,ig:1,cs:6600,p:null,u:630},
 {n:'Intel Core i3-9100',s:'LGA1151V2',m:'DDR4',t:65,ig:1,cs:3686,p:null,u:135},
 {n:'Intel Core i3-9100T',s:'LGA1151V2',m:'DDR4',t:35,ig:1,cs:3000,p:null,u:115},
 {n:'Intel Core i5-9400',s:'LGA1151V2',m:'DDR4',t:65,ig:1,cs:5500,p:null,u:385},
 {n:'Intel Core i5-9400T',s:'LGA1151V2',m:'DDR4',t:35,ig:1,cs:4400,p:null,u:285},
 {n:'Intel Core i5-9500',s:'LGA1151V2',m:'DDR4',t:65,ig:1,cs:5952,p:null,u:390},
 {n:'Intel Core i5-9500F',s:'LGA1151V2',m:'DDR4',t:65,ig:0,cs:5952,p:null,u:335},
 {n:'Intel Core i5-9500T',s:'LGA1151V2',m:'DDR4',t:35,ig:1,cs:4700,p:null,u:290},
 {n:'Intel Core i5-9600',s:'LGA1151V2',m:'DDR4',t:65,ig:1,cs:6300,p:null,u:395},
 {n:'Intel Core i5-9600T',s:'LGA1151V2',m:'DDR4',t:35,ig:1,cs:5000,p:null,u:325},
 {n:'Intel Core i5-9600K',s:'LGA1151V2',m:'DDR4',t:95,ig:1,cs:6590,p:null,u:360},
 {n:'Intel Core i5-9600KF',s:'LGA1151V2',m:'DDR4',t:95,ig:0,cs:6590,p:null,u:350},
 {n:'Intel Core i7-9700',s:'LGA1151V2',m:'DDR4',t:65,ig:1,cs:8524,p:null,u:625},
 {n:'Intel Core i7-9700F',s:'LGA1151V2',m:'DDR4',t:65,ig:0,cs:8524,p:null,u:600},
 {n:'Intel Core i7-9700KF',s:'LGA1151V2',m:'DDR4',t:95,ig:0,cs:9416,p:null,u:610},
 {n:'Intel Core i7-9700T',s:'LGA1151V2',m:'DDR4',t:35,ig:1,cs:6800,p:null,u:605},
 {n:'Intel Core i9-9900KF',s:'LGA1151V2',m:'DDR4',t:95,ig:0,cs:12400,p:null,u:1079},
 {n:'Intel Core i9-9900KS',s:'LGA1151V2',m:'DDR4',t:95,ig:1,cs:13343,p:null,u:1799},
 {n:'Intel Core i9-9900T',s:'LGA1151V2',m:'DDR4',t:35,ig:1,cs:10202,p:null,u:1249},
 {n:'Intel Core i3-10105',s:'LGA1200',m:'DDR4',t:65,ig:1,cs:5700,p:null,u:515},
 {n:'Intel Core i3-10105T',s:'LGA1200',m:'DDR4',t:35,ig:1,cs:4300,p:null,u:440},
 {n:'Intel Core i5-10500T',s:'LGA1200',m:'DDR4',t:35,ig:1,cs:6300,p:null,u:640},
 {n:'Intel Core i7-10700F',s:'LGA1200',m:'DDR4',t:65,ig:0,cs:10429,p:null,u:830},
 {n:'Intel Core i7-10700KF',s:'LGA1200',m:'DDR4',t:125,ig:0,cs:11000,p:null,u:845},
 {n:'Intel Core i9-10900F',s:'LGA1200',m:'DDR4',t:65,ig:0,cs:13000,p:null,u:1310},
 {n:'Intel Core i9-10900KF',s:'LGA1200',m:'DDR4',t:125,ig:0,cs:13761,p:null,u:1667},
 {n:'Intel Core i5-11500',s:'LGA1200',m:'DDR4',t:65,ig:1,cs:9800,p:null,u:725},
 {n:'Intel Core i5-11600KF',s:'LGA1200',m:'DDR4',t:125,ig:0,cs:11277,p:null,u:660},
 {n:'Intel Core i7-11700',s:'LGA1200',m:'DDR4',t:65,ig:1,cs:12500,p:null,u:900},
 {n:'Intel Core i7-11700KF',s:'LGA1200',m:'DDR4',t:125,ig:0,cs:15011,p:null,u:980},
 {n:'Intel Core i9-11900',s:'LGA1200',m:'DDR4',t:65,ig:1,cs:15800,p:null,u:2232},
 {n:'Intel Core i9-11900KF',s:'LGA1200',m:'DDR4',t:125,ig:0,cs:16211,p:null,u:1390},
 {n:'Intel Core Ultra 5 230F',s:'LGA1851',m:'DDR5',t:65,ig:0,cs:18000,p:700,u:600},
 {n:'Intel Core Ultra 3 205',s:'LGA1851',m:'DDR5',t:65,ig:1,cs:13383,p:600,u:510},
 {n:'Intel Core Ultra 5 225',s:'LGA1851',m:'DDR5',t:65,ig:1,cs:16503,p:1000,u:850},
 {n:'Intel Core Ultra 5 235',s:'LGA1851',m:'DDR5',t:65,ig:1,cs:21677,p:1130,u:960},
 {n:'Intel Core Ultra 5 245',s:'LGA1851',m:'DDR5',t:65,ig:1,cs:22000,p:1400,u:1190},
 {n:'Intel Core Ultra 7 265',s:'LGA1851',m:'DDR5',t:65,ig:1,cs:23677,p:2250,u:1910},
 {n:'Intel Core Ultra 9 285',s:'LGA1851',m:'DDR5',t:65,ig:1,cs:30771,p:4050,u:3440},
 {n:'Intel Core Ultra 9 285T',s:'LGA1851',m:'DDR5',t:35,ig:1,cs:25000,p:3900,u:3310},
 {n:'Intel Xeon E5-2680 v4',s:'LGA2011-3',m:'DDR4',t:120,ig:0,cs:9000,p:null,u:44},
 {n:'Intel Xeon E5-2686 v4',s:'LGA2011-3',m:'DDR4',t:145,ig:0,cs:10500,p:null,u:101},
 {n:'Intel Core i3-10100F',s:'LGA1200',m:'DDR4',t:65,ig:0,cs:5565,p:null,u:370},
 {n:'Intel Core i3-10100T',s:'LGA1200',m:'DDR4',t:35,ig:1,cs:4200,p:null,u:420},
 {n:'Intel Core i5-4460S',s:'LGA1150',m:'DDR3',t:65,ig:1,cs:2800,p:null,u:90},
 {n:'Intel Core i7-4770S',s:'LGA1150',m:'DDR3',t:65,ig:1,cs:4500,p:null,u:290},
 {n:'Intel Core i5-4590T',s:'LGA1150',m:'DDR3',t:35,ig:1,cs:2900,p:null,u:110},
 {n:'Intel Core i3-6100T',s:'LGA1151',m:'DDR4',t:35,ig:1,cs:1800,p:null,u:22},
 {n:'Intel Core i5-6500T',s:'LGA1151',m:'DDR4',t:35,ig:1,cs:2800,p:null,u:80},
 {n:'Intel Core i7-6700T',s:'LGA1151',m:'DDR4',t:35,ig:1,cs:4000,p:null,u:220},
 {n:'Intel Core i5-6600',s:'LGA1151',m:'DDR4',t:65,ig:1,cs:3700,p:null,u:90},
 {n:'Intel Core i5-7400',s:'LGA1151',m:'DDR4',t:65,ig:1,cs:4100,p:null,u:104},
 {n:'Intel Core i5-7600',s:'LGA1151',m:'DDR4',t:65,ig:1,cs:4550,p:null,u:120},
 {n:'Intel Core i5-7600K',s:'LGA1151',m:'DDR4',t:91,ig:1,cs:4900,p:null,u:140},
 {n:'Intel Core i3-7100T',s:'LGA1151',m:'DDR4',t:35,ig:1,cs:2600,p:null,u:23},
);
G.push(
 {n:'NVIDIA GeForce RTX 2060 12G',ts:8600,len:175,tbp:185,p:null,u:1350,series:'20系'},
 {n:'NVIDIA GeForce RTX 3060 Ti G6X',ts:12000,len:242,tbp:225,p:null,u:1500,series:'30系'},
 {n:'AMD Radeon RX 6750 GRE 12G',ts:12500,len:267,tbp:250,p:2400,u:1784,series:'60系'},
 {n:'Intel Arc A750',ts:12800,len:267,tbp:225,p:1500,u:900,series:'Arc'},
 {n:'Intel Arc B580',ts:14700,len:272,tbp:190,p:2000,u:1500,series:'Arc'}
);
[['DDR4',3600,16,900,560],['DDR5',6400,32,4200,3400]].forEach(([mm,mhz,cap,pp,uu])=>{
  RAM_BRANDS.forEach((br,i)=>{
    const f=0.92+((i*7)%5)/20;
    M.push({n:`${br} ${mm} ${mhz} ${cap}G 单条`,m:mm,cap,mhz,st:1,p:Math.round(pp*f),u:Math.round(uu*f)});
  });
});

/* 补充实测覆盖（闲鱼中位）：1080Ti 899 / RX5700XT 839 / i9-9900K 980 */
G.forEach(x=>{if(x.n==='NVIDIA GeForce GTX 1080 Ti')x.u=899;else if(x.n==='AMD Radeon RX 5700 XT')x.u=839;});
C.forEach(x=>{if(x.n==='Intel Core i9-9900K')x.u=980;});
/* 校准收尾：二手价上调后，全新价不得低于二手价（原 67 条倒挂） */
// 价差只用于估价。按型号录入的成对报价和有来源的内存基准价，不再被全局乘数改写。
function estimateNewPrice(x,quote){
  if(x.p==null||x.u==null||x.p>=x.u*1.15)return;
  if(quote&&x.p===quote[0]&&x.u===quote[1])return;
  x.p=Math.round(x.u*1.15);
}
for(const x of allParts())estimateNewPrice(x);
/* ===== 淘宝实价校准（2026-10-28 抓取，样本≥5 且偏差<80% 才采用） ===== */
const REAL_PRICES={"Intel Core i5-10400":{"u":383},"Intel Core i5-10400F":{"u":383},"Intel Core i5-12400":{"u":700},"Intel Core i5-12400F":{"u":700},"Intel Core i5-13400":{"u":719},"Intel Core i5-13400F":{"u":719},"Intel Core Ultra 5 245K":{"u":1772},"Intel Core Ultra 5 245KF":{"u":1772},"Intel Core Ultra 7 265K":{"u":1659},"Intel Core Ultra 7 265KF":{"u":1659},"Intel Core Ultra 9 285K":{"u":3224},"Intel Xeon E5-2666 v3":{"u":116},"AMD Ryzen 5 2600":{"u":277},"AMD Ryzen 5 5600":{"u":679},"AMD Ryzen 5 5600G":{"u":679},"AMD Ryzen 5 5600X":{"u":679},"AMD Ryzen 5 5600GT":{"u":679},"AMD Ryzen 9 7950X":{"u":2251},"AMD Ryzen 9 9950X":{"u":3976},"Intel Core i3-2100":{"u":17},"Intel Core i5-4590":{"u":105},"Intel Core i7-4790":{"u":162},"Intel Core i7-4790K":{"u":162},"Intel Core i5-7500":{"u":100},"Intel Core i5-8400":{"u":280},"Intel Core i9-9900K":{"u":938},"Intel Core i3-10100":{"u":236},"Intel Core i7-10700":{"u":834},"Intel Core i7-10700K":{"u":834},"Intel Core i5-11400":{"u":630},"Intel Core i5-11400F":{"u":630},"Intel Core i3-12100":{"u":525},"Intel Core i3-12100F":{"u":525},"Intel Core i9-14900K":{"u":614},"金士顿 DDR5 6000 16G 单条":{"p":456,"u":283},"金士顿 DDR5 6000 32G 单条":{"p":880,"u":546},"金士顿 DDR3 1600 8G 单条":{"u":70},"威刚 DDR4 3600 16G 单条":{"p":272,"u":169},"威刚 DDR5 6000 32G 单条":{"p":845,"u":524},"威刚 DDR3 1600 8G 单条":{"u":67},"海盗船 DDR5 6000 16G 单条":{"p":483,"u":299},"海盗船 DDR5 6000 32G 单条":{"p":933,"u":578},"海盗船 DDR3 1600 8G 单条":{"u":74},"光威 DDR4 3200 16G 单条":{"p":249,"u":154},"光威 DDR4 3600 16G 单条":{"p":261,"u":162},"光威 DDR3 1600 8G 单条":{"u":64},"金百达 DDR4 3200 16G 单条":{"p":254,"u":157},"金百达 DDR4 3600 16G 单条":{"p":266,"u":165},"金百达 DDR5 6000 16G 单条":{"p":428,"u":265},"金百达 DDR5 6000 32G 单条":{"p":827,"u":513},"金百达 DDR3 1600 8G 单条":{"u":66},"海韵 PRIME 650W":{"p":373},"振华 卓凌 550W":{"p":184},"振华 卓凌 650W":{"p":436},"振华 卓凌 750W":{"p":368},"全汉 MEGA 650W":{"p":154},"全汉 MEGA 750W":{"p":188},"酷冷至尊 MWE 550W":{"p":142},"酷冷至尊 MWE 650W":{"p":119},"酷冷至尊 MWE 750W":{"p":279},"长城 GX+ 650W":{"p":189},"长城 GX+ 750W":{"p":266},"航嘉 MVP 650W":{"p":158},"航嘉 MVP 750W":{"p":159},"鑫谷 昆仑 550W":{"p":199},"鑫谷 昆仑 650W":{"p":190},"先马 XP 550W":{"p":158},"先马 XP 650W":{"p":167},"先马 XP 750W":{"p":199},"安钛克 NE 550W":{"p":85},"安钛克 NE 650W":{"p":129},"安钛克 NE 750W":{"p":129},"微星 MAG 550W":{"p":119},"微星 MAG 650W":{"p":279},"微星 MAG 750W":{"p":279},"NVIDIA GeForce GTX 1050 Ti":{"u":488},"NVIDIA GeForce GTX 1060 3G":{"u":418},"NVIDIA GeForce GTX 1060 5G":{"u":550},"NVIDIA GeForce GTX 1070":{"u":686},"NVIDIA GeForce GTX 1070 Ti":{"u":735},"NVIDIA GeForce GTX 1080":{"u":700},"NVIDIA GeForce GTX 1080 Ti":{"u":899},"NVIDIA GeForce GTX 1630":{"u":380},"NVIDIA Titan V":{"u":1304},"NVIDIA Titan Xp":{"u":950},"NVIDIA Titan X (Pascal)":{"u":868},"Intel Arc A750":{"u":1216},"Intel Arc B580":{"u":2399},"NVIDIA GeForce GTX 1650 Super":{"u":639},"NVIDIA GeForce GTX 1660 Ti":{"u":938},"AMD Radeon HD 4350":{"u":35},"AMD Radeon HD 4650":{"u":35},"AMD Radeon HD 4670":{"u":32},"AMD Radeon HD 5450":{"u":39},"AMD Radeon HD 5550":{"u":50},"AMD Radeon HD 5570":{"u":39},"AMD Radeon HD 5750":{"u":40},"AMD Radeon HD 5870":{"u":80},"AMD Radeon HD 6450":{"u":45},"AMD Radeon HD 6570":{"u":42},"AMD Radeon HD 6670":{"u":50},"AMD Radeon HD 6750":{"u":46},"AMD Radeon HD 6770":{"u":50},"AMD Radeon HD 6790":{"u":55},"AMD Radeon HD 6850":{"u":55},"AMD Radeon HD 6950":{"u":70},"AMD Radeon HD 6970":{"u":110},"AMD Radeon HD 7750":{"u":90},"AMD Radeon HD 7770":{"u":76},"AMD Radeon HD 7850":{"u":88},"AMD Radeon HD 7870":{"u":110},"AMD Radeon R5 230":{"u":48},"AMD Radeon R7 240":{"u":65},"AMD Radeon R7 250":{"u":85},"AMD Radeon R7 260X":{"u":90},"AMD Radeon R7 350":{"u":100},"AMD Radeon R7 360":{"u":118},"AMD Radeon R9 270":{"u":118},"AMD Radeon R9 270X":{"u":120},"AMD Radeon R9 280X":{"u":135},"AMD Radeon R9 290":{"u":225},"AMD Radeon R9 290X":{"u":275},"AMD Radeon R9 380":{"u":199},"AMD Radeon R9 380X":{"u":254},"AMD Radeon R9 390":{"u":316},"AMD Radeon R9 390X":{"u":388},"NVIDIA GeForce RTX 2060 Super":{"u":1218},"NVIDIA GeForce RTX 2070":{"u":1050},"NVIDIA GeForce RTX 2070 Super":{"u":1219},"NVIDIA GeForce RTX 2080":{"u":1234},"NVIDIA GeForce RTX 2080 Ti":{"u":1764},"NVIDIA GeForce RTX 3050 6G":{"u":1699},"NVIDIA GeForce RTX 3060 12G":{"u":2046},"NVIDIA GeForce RTX 3060 Ti":{"u":2150},"NVIDIA GeForce RTX 3060 Ti G6X":{"u":2100},"NVIDIA GeForce RTX 3070 Ti":{"u":2799},"NVIDIA GeForce RTX 3080 12G":{"u":3499},"NVIDIA GeForce RTX 3080 Ti":{"u":2450},"NVIDIA GeForce RTX 3090 Ti":{"u":9199},"NVIDIA GeForce RTX 4060 Ti 16G":{"u":3200},"NVIDIA GeForce RTX 4060 Ti 8G":{"u":2890},"NVIDIA GeForce RTX 4070 Super":{"u":4538},"NVIDIA GeForce RTX 4070 Ti":{"u":5788},"NVIDIA GeForce RTX 4070 Ti SUPER":{"u":3899},"NVIDIA GeForce RTX 4080":{"u":9450},"NVIDIA GeForce RTX 4080 Super":{"u":7829},"NVIDIA GeForce RTX 5050":{"u":2950},"NVIDIA GeForce RTX 5060":{"u":4107},"NVIDIA GeForce RTX 5060 Ti":{"u":4899},"NVIDIA GeForce RTX 5070":{"u":6999},"NVIDIA GeForce RTX 5070 Ti":{"u":9666},"AMD Radeon RX 470":{"u":359},"AMD Radeon RX 480":{"u":369},"AMD Radeon RX 550":{"u":350},"AMD Radeon RX 5500":{"u":579},"AMD Radeon RX 560":{"u":333},"AMD Radeon RX 5600":{"u":680},"AMD Radeon RX 5600 XT":{"u":699},"AMD Radeon RX 570":{"u":328},"AMD Radeon RX 5700":{"u":780},"AMD Radeon RX 590":{"u":540},"AMD Radeon RX 6400":{"u":624},"AMD Radeon RX 6500 XT":{"u":650},"AMD Radeon RX 6600 XT":{"u":1299},"AMD Radeon RX 6650 XT":{"u":1399},"AMD Radeon RX 6700":{"u":1650},"AMD Radeon RX 6700 XT":{"u":1650},"AMD Radeon RX 6750 GRE 12G":{"u":1980},"AMD Radeon RX 6750 XT":{"u":1850},"AMD Radeon RX 6800":{"u":2299},"AMD Radeon RX 6800 XT":{"u":2200},"AMD Radeon RX 6950 XT":{"u":3200},"AMD Radeon RX 7600":{"u":1650},"AMD Radeon RX 7600 XT":{"u":2199},"AMD Radeon RX 7700 XT":{"u":2800},"AMD Radeon RX 7800 XT":{"u":3499},"AMD Radeon RX 7900 GRE":{"u":3368},"AMD Radeon RX 7900 XT":{"u":6000},"AMD Radeon RX 7900 XTX":{"u":6099},"AMD Radeon RX 9060 XT":{"u":2800},"AMD Radeon RX 9070":{"u":5900},"AMD Radeon RX 9070 XT":{"u":6000},"NVIDIA GeForce GT 220":{"u":45},"NVIDIA GeForce GT 240":{"u":35},"NVIDIA GeForce GT 610":{"u":60},"NVIDIA GeForce GT 620":{"u":65},"NVIDIA GeForce GT 630":{"u":88},"NVIDIA GeForce GT 640":{"u":75},"NVIDIA GeForce GT 705":{"u":75},"NVIDIA GeForce GT 730":{"u":110},"NVIDIA GeForce GT 740":{"u":100},"NVIDIA GeForce GT 1030":{"u":240},"NVIDIA GeForce GTX 260":{"u":50},"NVIDIA GeForce GTX 275":{"u":80},"NVIDIA GeForce GTX 280":{"u":70},"NVIDIA GeForce GTX 285":{"u":69},"NVIDIA GeForce GTX 295":{"u":180},"NVIDIA GeForce GTX 460":{"u":308},"NVIDIA GeForce GTX 550 Ti":{"u":80},"NVIDIA GeForce GTX 560":{"u":58},"NVIDIA GeForce GTX 560 Ti":{"u":59},"NVIDIA GeForce GTX 580":{"u":98},"NVIDIA GeForce GTX 650":{"u":92},"NVIDIA GeForce GTX 650 Ti":{"u":90},"NVIDIA GeForce GTX 650 Ti Boost":{"u":100},"NVIDIA GeForce GTX 660":{"u":148},"NVIDIA GeForce GTX 680":{"u":300},"NVIDIA GeForce GTX 690":{"u":767},"NVIDIA GeForce GTX 745":{"u":197},"NVIDIA GeForce GTX 750":{"u":160},"NVIDIA GeForce GTX 750 Ti":{"u":209},"NVIDIA GeForce GTX 760":{"u":175},"NVIDIA GeForce GTX 770":{"u":353},"NVIDIA GeForce GTX 950":{"u":230},"NVIDIA GeForce GTX 960":{"u":298},"NVIDIA GeForce GTX 970":{"u":400},"NVIDIA GeForce GTX 980":{"u":675},"NVIDIA GeForce GTX 980 Ti":{"u":994},"NVIDIA GeForce GTX 1050":{"u":300},"NVIDIA GeForce GTX 1060 6G":{"u":620},"NVIDIA GeForce GTX 1650":{"u":620},"NVIDIA GeForce GTX 1660 Super":{"u":850},"NVIDIA GeForce RTX 2060":{"u":1099},"NVIDIA GeForce RTX 2080 Super":{"u":1349},"NVIDIA GeForce RTX 3070":{"u":1950},"NVIDIA GeForce RTX 3080 10G":{"u":3049},"NVIDIA GeForce RTX 3090":{"u":4954},"NVIDIA GeForce RTX 4060":{"u":2864},"NVIDIA GeForce RTX 4070":{"u":3878},"NVIDIA GeForce RTX 4090":{"u":16360},"Intel Core i7-2600":{"u":128},"Intel Core i9-13900K":{"u":974},"酷冷至尊 Q300L":{"p":299,"u":80},"酷冷至尊 MB400L":{"p":119,"u":49},"酷冷至尊 TD500 Mesh":{"p":298,"u":99},"先马 平头哥M2":{"p":109,"u":35},"先马 趣造":{"p":84,"u":45},"先马 黑洞5":{"p":175,"u":96},"先马 鲁班1":{"p":140,"u":50},"爱国者 星璨":{"p":57,"u":52},"爱国者 破晓X":{"p":121,"u":100},"爱国者 YOGO M2":{"p":130,"u":50},"乔思伯 D31":{"p":283,"u":80},"乔思伯 C6":{"p":145,"u":92},"乔思伯 A4":{"p":354,"u":194},"乔思伯 U4":{"p":140,"u":94},"联力 216":{"p":391,"u":229},"联力 O11 Dynamic":{"p":547,"u":301},"长城 阿基米德KM-1":{"p":109,"u":60},"鑫谷 拉克斯":{"p":106,"u":62},"银欣 FARA R1":{"p":499,"u":275},"安钛克 NX200M":{"p":312,"u":172},"航嘉 S920":{"p":128,"u":42},"大水牛 追风者":{"p":77,"u":20},"海盗船 4000D":{"p":191,"u":174},"乔思伯 N3 NAS":{"p":583,"u":233},"铭瑄 B660":{"u":391},"昂达 B660PRO":{"u":450},"索泰 B660M":{"u":462},"梅捷 B660GAMING":{"u":506},"精粤 B660PLUS":{"u":372},"超微 B660WIFI":{"u":425},"七彩虹 B660MAX":{"u":564},"昂达 B760":{"u":166},"映泰 B760PRO":{"u":122},"映泰 B760M":{"u":119},"索泰 B760GAMING":{"u":160},"翔升 B760PLUS":{"u":144},"泰安 B760WIFI":{"u":167},"ASRock 华擎 B760MAX":{"u":160},"ASUS 华硕 B450":{"u":132},"影驰 B450PRO":{"u":179},"影驰 B450M":{"u":138},"影驰 B450GAMING":{"u":126},"泰安 B450PLUS":{"u":146},"超微 B450WIFI":{"u":131},"MSI 微星 B450MAX":{"u":145},"铭瑄 B550":{"u":230},"影驰 B550PRO":{"u":250},"蓝宝石 B550M":{"u":227},"索泰 B550GAMING":{"u":278},"泰安 B550PLUS":{"u":254},"MSI 微星 B550WIFI":{"u":274},"泰安 B550MAX":{"u":187},"ASRock 华擎 B650":{"u":364},"影驰 B650PRO":{"u":269},"影驰 B650M":{"u":338},"翔升 B650GAMING":{"u":247},"顶星 B650PLUS":{"u":270},"磐正 B650WIFI":{"u":244},"信步 B650MAX":{"u":307},"三星 NVMe 1T":{"p":822,"u":650},"西部数据 NVMe 1T":{"p":842,"u":650},"致态 NVMe 1T":{"p":808,"u":650},"铠侠 NVMe 1T":{"p":785,"u":650},"金士顿 NVMe 1T":{"p":784,"u":650},"英睿达 NVMe 1T":{"p":806,"u":650},"光威 NVMe 1T":{"p":815,"u":650},"雷克沙 NVMe 1T":{"p":827,"u":650},"西部数据 HDD 4T":{"p":1137,"u":589},"希捷 HDD 4T":{"p":1157,"u":589},"东芝 HDD 4T":{"p":1136,"u":589},"NVIDIA GeForce GTX 1660":{"u":722},"NVIDIA GeForce GTX 1050 3G":{"u":240},"NVIDIA GeForce GTX 1650 GDDR6":{"u":620},"金士顿 DDR3 1333 4G 单条":{"u":20},"金士顿 DDR3 1600 4G 单条":{"u":21},"金士顿 DDR3 1600 16G 单条":{"u":135},"金士顿 DDR4 2666 8G 单条":{"p":125,"u":78},"金士顿 DDR4 3000 8G 单条":{"p":130,"u":81},"金士顿 DDR4 3200 8G 单条":{"p":135,"u":84},"金士顿 DDR4 3000 16G 单条":{"p":260,"u":161},"金士顿 DDR4 3200 16G 单条":{"p":270,"u":167},"金士顿 DDR4 3200 32G 单条":{"p":520,"u":322},"金士顿 DDR4 3600 32G 单条":{"p":545,"u":338},"金士顿 DDR5 4800 16G 单条":{"p":404,"u":250},"金士顿 DDR5 5600 16G 单条":{"p":430,"u":267},"金士顿 DDR5 5600 32G 单条":{"p":830,"u":515},"金士顿 DDR5 6000 64G 单条":{"p":1696,"u":1052},"威刚 DDR3 1333 4G 单条":{"u":20},"威刚 DDR3 1600 4G 单条":{"u":21},"威刚 DDR3 1600 16G 单条":{"u":130},"威刚 DDR4 2666 8G 单条":{"p":120,"u":74},"威刚 DDR4 3000 8G 单条":{"p":125,"u":78},"威刚 DDR4 3200 8G 单条":{"p":130,"u":81},"威刚 DDR4 3000 16G 单条":{"p":250,"u":155},"威刚 DDR4 3200 16G 单条":{"p":260,"u":161},"威刚 DDR4 3200 32G 单条":{"p":499,"u":309},"威刚 DDR4 3600 32G 单条":{"p":523,"u":324},"威刚 DDR5 4800 16G 单条":{"p":388,"u":241},"威刚 DDR5 5600 16G 单条":{"p":413,"u":256},"威刚 DDR5 6000 16G 单条":{"p":438,"u":272},"威刚 DDR5 5600 32G 单条":{"p":797,"u":494},"威刚 DDR5 6000 64G 单条":{"p":1628,"u":1009},"海盗船 DDR3 1333 4G 单条":{"u":21},"海盗船 DDR3 1600 4G 单条":{"u":22},"海盗船 DDR3 1600 16G 单条":{"u":143},"海盗船 DDR4 2666 8G 单条":{"p":132,"u":82},"海盗船 DDR4 3000 8G 单条":{"p":138,"u":86},"海盗船 DDR4 3200 8G 单条":{"p":143,"u":89},"海盗船 DDR4 3000 16G 单条":{"p":276,"u":171},"海盗船 DDR4 3200 16G 单条":{"p":287,"u":178},"海盗船 DDR4 3200 32G 单条":{"p":551,"u":342},"海盗船 DDR4 3600 32G 单条":{"p":578,"u":358},"海盗船 DDR5 4800 16G 单条":{"p":428,"u":265},"海盗船 DDR5 5600 16G 单条":{"p":456,"u":283},"海盗船 DDR5 5600 32G 单条":{"p":880,"u":546},"海盗船 DDR5 6000 64G 单条":{"p":1798,"u":1115},"芝奇 DDR3 1333 4G 单条":{"u":21},"芝奇 DDR3 1600 4G 单条":{"u":22},"芝奇 DDR3 1600 8G 单条":{"u":71},"芝奇 DDR3 1600 16G 单条":{"u":138},"芝奇 DDR4 2666 8G 单条":{"p":127,"u":79},"芝奇 DDR4 3000 8G 单条":{"p":133,"u":82},"芝奇 DDR4 3200 8G 单条":{"p":138,"u":86},"芝奇 DDR4 3000 16G 单条":{"p":265,"u":164},"芝奇 DDR4 3200 16G 单条":{"p":276,"u":171},"芝奇 DDR4 3200 32G 单条":{"p":530,"u":329},"芝奇 DDR4 3600 32G 单条":{"p":556,"u":345},"芝奇 DDR5 4800 16G 单条":{"p":412,"u":255},"芝奇 DDR5 5600 16G 单条":{"p":439,"u":272},"芝奇 DDR5 6000 16G 单条":{"p":465,"u":288},"芝奇 DDR5 5600 32G 单条":{"p":847,"u":525},"芝奇 DDR5 6000 32G 单条":{"p":897,"u":556},"芝奇 DDR5 6000 64G 单条":{"p":1730,"u":1073},"光威 DDR3 1333 4G 单条":{"u":18},"光威 DDR3 1600 4G 单条":{"u":19},"光威 DDR3 1600 16G 单条":{"u":124},"光威 DDR4 2666 8G 单条":{"p":115,"u":71},"光威 DDR4 3000 8G 单条":{"p":120,"u":74},"光威 DDR4 3200 8G 单条":{"p":124,"u":77},"光威 DDR4 3000 16G 单条":{"p":239,"u":148},"光威 DDR4 3200 32G 单条":{"p":478,"u":296},"光威 DDR4 3600 32G 单条":{"p":501,"u":311},"光威 DDR5 4800 16G 单条":{"p":372,"u":231},"光威 DDR5 5600 16G 单条":{"p":396,"u":246},"光威 DDR5 6000 16G 单条":{"p":419,"u":260},"光威 DDR5 5600 32G 单条":{"p":764,"u":474},"光威 DDR5 6000 32G 单条":{"p":809,"u":502},"光威 DDR5 6000 64G 单条":{"p":1560,"u":967},"英睿达 DDR3 1333 4G 单条":{"u":19},"英睿达 DDR3 1600 4G 单条":{"u":20},"英睿达 DDR3 1600 8G 单条":{"u":69},"英睿达 DDR3 1600 16G 单条":{"u":132},"英睿达 DDR4 2666 8G 单条":{"p":122,"u":76},"英睿达 DDR4 3000 8G 单条":{"p":127,"u":79},"英睿达 DDR4 3200 8G 单条":{"p":132,"u":82},"英睿达 DDR4 3000 16G 单条":{"p":255,"u":158},"英睿达 DDR4 3200 16G 单条":{"p":265,"u":164},"英睿达 DDR4 3200 32G 单条":{"p":510,"u":316},"英睿达 DDR4 3600 32G 单条":{"p":534,"u":331},"英睿达 DDR5 4800 16G 单条":{"p":396,"u":246},"英睿达 DDR5 5600 16G 单条":{"p":421,"u":261},"英睿达 DDR5 6000 16G 单条":{"p":447,"u":277},"英睿达 DDR5 5600 32G 单条":{"p":813,"u":504},"英睿达 DDR5 6000 32G 单条":{"p":862,"u":534},"英睿达 DDR5 6000 64G 单条":{"p":1662,"u":1030},"金百达 DDR3 1333 4G 单条":{"u":17},"金百达 DDR3 1600 4G 单条":{"u":18},"金百达 DDR3 1600 16G 单条":{"u":127},"金百达 DDR4 2666 8G 单条":{"p":117,"u":73},"金百达 DDR4 3000 8G 单条":{"p":122,"u":76},"金百达 DDR4 3200 8G 单条":{"p":127,"u":79},"金百达 DDR4 3000 16G 单条":{"p":244,"u":151},"金百达 DDR4 3200 32G 单条":{"p":489,"u":303},"金百达 DDR4 3600 32G 单条":{"p":512,"u":317},"金百达 DDR5 4800 16G 单条":{"p":380,"u":236},"金百达 DDR5 5600 16G 单条":{"p":404,"u":250},"金百达 DDR5 5600 32G 单条":{"p":780,"u":484},"金百达 DDR5 6000 64G 单条":{"p":1594,"u":988},"影驰 DDR3 1333 4G 单条":{"u":18},"影驰 DDR3 1600 4G 单条":{"u":19},"影驰 DDR3 1600 8G 单条":{"u":65},"影驰 DDR3 1600 16G 单条":{"u":126},"影驰 DDR4 2666 8G 单条":{"p":116,"u":72},"影驰 DDR4 3000 8G 单条":{"p":121,"u":75},"影驰 DDR4 3200 8G 单条":{"p":126,"u":78},"影驰 DDR4 3000 16G 单条":{"p":242,"u":150},"影驰 DDR4 3200 16G 单条":{"p":251,"u":156},"影驰 DDR4 3200 32G 单条":{"p":484,"u":300},"影驰 DDR4 3600 32G 单条":{"p":507,"u":314},"影驰 DDR5 4800 16G 单条":{"p":376,"u":233},"影驰 DDR5 5600 16G 单条":{"p":400,"u":248},"影驰 DDR5 6000 16G 单条":{"p":424,"u":263},"影驰 DDR5 5600 32G 单条":{"p":772,"u":479},"影驰 DDR5 6000 32G 单条":{"p":818,"u":507},"影驰 DDR5 6000 64G 单条":{"p":1577,"u":978},"宇瞻 DDR3 1333 4G 单条":{"u":19},"宇瞻 DDR3 1600 4G 单条":{"u":20},"宇瞻 DDR3 1600 8G 单条":{"u":70},"宇瞻 DDR3 1600 16G 单条":{"u":135},"宇瞻 DDR4 2666 8G 单条":{"p":125,"u":78},"宇瞻 DDR4 3000 8G 单条":{"p":130,"u":81},"宇瞻 DDR4 3200 8G 单条":{"p":135,"u":84},"宇瞻 DDR4 3000 16G 单条":{"p":260,"u":161},"宇瞻 DDR4 3200 16G 单条":{"p":270,"u":167},"宇瞻 DDR4 3200 32G 单条":{"p":520,"u":322},"宇瞻 DDR4 3600 32G 单条":{"p":545,"u":338},"宇瞻 DDR5 4800 16G 单条":{"p":404,"u":250},"宇瞻 DDR5 5600 16G 单条":{"p":430,"u":267},"宇瞻 DDR5 6000 16G 单条":{"p":456,"u":283},"宇瞻 DDR5 5600 32G 单条":{"p":830,"u":515},"宇瞻 DDR5 6000 32G 单条":{"p":880,"u":546},"宇瞻 DDR5 6000 64G 单条":{"p":1696,"u":1052},"十铨 DDR3 1333 4G 单条":{"u":18},"十铨 DDR3 1600 4G 单条":{"u":19},"十铨 DDR3 1600 8G 单条":{"u":67},"十铨 DDR3 1600 16G 单条":{"u":130},"十铨 DDR4 2666 8G 单条":{"p":120,"u":74},"十铨 DDR4 3000 8G 单条":{"p":125,"u":78},"十铨 DDR4 3200 8G 单条":{"p":130,"u":81},"十铨 DDR4 3000 16G 单条":{"p":250,"u":155},"十铨 DDR4 3200 16G 单条":{"p":260,"u":161},"十铨 DDR4 3200 32G 单条":{"p":499,"u":309},"十铨 DDR4 3600 32G 单条":{"p":523,"u":324},"十铨 DDR5 4800 16G 单条":{"p":388,"u":241},"十铨 DDR5 5600 16G 单条":{"p":413,"u":256},"十铨 DDR5 6000 16G 单条":{"p":438,"u":272},"十铨 DDR5 5600 32G 单条":{"p":797,"u":494},"十铨 DDR5 6000 32G 单条":{"p":845,"u":524},"十铨 DDR5 6000 64G 单条":{"p":1628,"u":1009},"阿斯加特 DDR3 1333 4G 单条":{"u":19},"阿斯加特 DDR3 1600 4G 单条":{"u":20},"阿斯加特 DDR3 1600 8G 单条":{"u":70},"阿斯加特 DDR3 1600 16G 单条":{"u":135},"阿斯加特 DDR4 2666 8G 单条":{"p":125,"u":78},"阿斯加特 DDR4 3000 8G 单条":{"p":130,"u":81},"阿斯加特 DDR4 3200 8G 单条":{"p":135,"u":84},"阿斯加特 DDR4 3000 16G 单条":{"p":260,"u":161},"阿斯加特 DDR4 3200 16G 单条":{"p":270,"u":167},"阿斯加特 DDR4 3200 32G 单条":{"p":520,"u":322},"阿斯加特 DDR4 3600 32G 单条":{"p":545,"u":338},"阿斯加特 DDR5 4800 16G 单条":{"p":404,"u":250},"阿斯加特 DDR5 5600 16G 单条":{"p":430,"u":267},"阿斯加特 DDR5 6000 16G 单条":{"p":456,"u":283},"阿斯加特 DDR5 5600 32G 单条":{"p":830,"u":515},"阿斯加特 DDR5 6000 32G 单条":{"p":880,"u":546},"阿斯加特 DDR5 6000 64G 单条":{"p":1696,"u":1052},"朗科 DDR3 1333 4G 单条":{"u":16},"朗科 DDR3 1600 4G 单条":{"u":17},"朗科 DDR3 1600 8G 单条":{"u":62},"朗科 DDR3 1600 16G 单条":{"u":119},"朗科 DDR4 2666 8G 单条":{"p":110,"u":68},"朗科 DDR4 3000 8G 单条":{"p":114,"u":71},"朗科 DDR4 3200 8G 单条":{"p":119,"u":74},"朗科 DDR4 3000 16G 单条":{"p":229,"u":142},"朗科 DDR4 3200 16G 单条":{"p":238,"u":148},"朗科 DDR4 3200 32G 单条":{"p":458,"u":284},"朗科 DDR4 3600 32G 单条":{"p":480,"u":298},"朗科 DDR5 4800 16G 单条":{"p":356,"u":221},"朗科 DDR5 5600 16G 单条":{"p":378,"u":234},"朗科 DDR5 6000 16G 单条":{"p":401,"u":249},"朗科 DDR5 5600 32G 单条":{"p":730,"u":453},"朗科 DDR5 6000 32G 单条":{"p":774,"u":480},"朗科 DDR5 6000 64G 单条":{"p":1492,"u":925},"玖合 DDR3 1333 4G 单条":{"u":17},"玖合 DDR3 1600 4G 单条":{"u":18},"玖合 DDR3 1600 8G 单条":{"u":70},"玖合 DDR3 1600 16G 单条":{"u":135},"玖合 DDR4 2666 8G 单条":{"p":125,"u":78},"玖合 DDR4 3000 8G 单条":{"p":130,"u":81},"玖合 DDR4 3200 8G 单条":{"p":135,"u":84},"玖合 DDR4 3000 16G 单条":{"p":260,"u":161},"玖合 DDR4 3200 16G 单条":{"p":270,"u":167},"玖合 DDR4 3200 32G 单条":{"p":520,"u":322},"玖合 DDR4 3600 32G 单条":{"p":545,"u":338},"玖合 DDR5 4800 16G 单条":{"p":404,"u":250},"玖合 DDR5 5600 16G 单条":{"p":430,"u":267},"玖合 DDR5 6000 16G 单条":{"p":456,"u":283},"玖合 DDR5 5600 32G 单条":{"p":830,"u":515},"玖合 DDR5 6000 32G 单条":{"p":880,"u":546},"玖合 DDR5 6000 64G 单条":{"p":1696,"u":1052},"金泰克 DDR3 1333 4G 单条":{"u":16},"金泰克 DDR3 1600 4G 单条":{"u":17},"金泰克 DDR3 1600 8G 单条":{"u":63},"金泰克 DDR3 1600 16G 单条":{"u":122},"金泰克 DDR4 2666 8G 单条":{"p":112,"u":69},"金泰克 DDR4 3000 8G 单条":{"p":117,"u":73},"金泰克 DDR4 3200 8G 单条":{"p":122,"u":76},"金泰克 DDR4 3000 16G 单条":{"p":234,"u":145},"金泰克 DDR4 3200 16G 单条":{"p":243,"u":151},"金泰克 DDR4 3200 32G 单条":{"p":468,"u":290},"金泰克 DDR4 3600 32G 单条":{"p":491,"u":304},"金泰克 DDR5 4800 16G 单条":{"p":364,"u":226},"金泰克 DDR5 5600 16G 单条":{"p":387,"u":240},"金泰克 DDR5 6000 16G 单条":{"p":410,"u":254},"金泰克 DDR5 5600 32G 单条":{"p":747,"u":463},"金泰克 DDR5 6000 32G 单条":{"p":792,"u":491},"金泰克 DDR5 6000 64G 单条":{"p":1526,"u":946},"宏想 DDR3 1333 4G 单条":{"u":16},"宏想 DDR3 1600 4G 单条":{"u":17},"宏想 DDR3 1600 8G 单条":{"u":70},"宏想 DDR3 1600 16G 单条":{"u":135},"宏想 DDR4 2666 8G 单条":{"p":125,"u":78},"宏想 DDR4 3000 8G 单条":{"p":130,"u":81},"宏想 DDR4 3200 8G 单条":{"p":135,"u":84},"宏想 DDR4 3000 16G 单条":{"p":260,"u":161},"宏想 DDR4 3200 16G 单条":{"p":270,"u":167},"宏想 DDR4 3200 32G 单条":{"p":520,"u":322},"宏想 DDR4 3600 32G 单条":{"p":545,"u":338},"宏想 DDR5 4800 16G 单条":{"p":404,"u":250},"宏想 DDR5 5600 16G 单条":{"p":430,"u":267},"宏想 DDR5 6000 16G 单条":{"p":456,"u":283},"宏想 DDR5 5600 32G 单条":{"p":830,"u":515},"宏想 DDR5 6000 32G 单条":{"p":880,"u":546},"宏想 DDR5 6000 64G 单条":{"p":1696,"u":1052},"协德 DDR3 1333 4G 单条":{"u":16},"协德 DDR3 1600 4G 单条":{"u":17},"协德 DDR3 1600 8G 单条":{"u":60},"协德 DDR3 1600 16G 单条":{"u":115},"协德 DDR4 2666 8G 单条":{"p":106,"u":66},"协德 DDR4 3000 8G 单条":{"p":110,"u":68},"协德 DDR4 3200 8G 单条":{"p":115,"u":71},"协德 DDR4 3000 16G 单条":{"p":221,"u":137},"协德 DDR4 3200 16G 单条":{"p":230,"u":143},"协德 DDR4 3200 32G 单条":{"p":442,"u":274},"协德 DDR4 3600 32G 单条":{"p":463,"u":287},"协德 DDR5 4800 16G 单条":{"p":344,"u":213},"协德 DDR5 5600 16G 单条":{"p":366,"u":227},"协德 DDR5 6000 16G 单条":{"p":387,"u":240},"协德 DDR5 5600 32G 单条":{"p":706,"u":438},"协德 DDR5 6000 32G 单条":{"p":748,"u":464},"协德 DDR5 6000 64G 单条":{"p":1442,"u":894},"金士顿 DDR4 3600 16G 单条":{"p":283,"u":175},"海盗船 DDR4 3600 16G 单条":{"p":300,"u":186},"芝奇 DDR4 3600 16G 单条":{"p":289,"u":179},"英睿达 DDR4 3600 16G 单条":{"p":278,"u":172},"影驰 DDR4 3600 16G 单条":{"p":264,"u":164},"宇瞻 DDR4 3600 16G 单条":{"p":283,"u":175},"十铨 DDR4 3600 16G 单条":{"p":272,"u":169},"阿斯加特 DDR4 3600 16G 单条":{"p":283,"u":175},"朗科 DDR4 3600 16G 单条":{"p":249,"u":154},"玖合 DDR4 3600 16G 单条":{"p":283,"u":175},"金泰克 DDR4 3600 16G 单条":{"p":255,"u":158},"宏想 DDR4 3600 16G 单条":{"p":283,"u":175},"协德 DDR4 3600 16G 单条":{"p":241,"u":149},"金士顿 DDR5 6400 32G 单条":{"p":930,"u":577},"威刚 DDR5 6400 32G 单条":{"p":892,"u":553},"海盗船 DDR5 6400 32G 单条":{"p":985,"u":611},"芝奇 DDR5 6400 32G 单条":{"p":948,"u":588},"光威 DDR5 6400 32G 单条":{"p":855,"u":530},"英睿达 DDR5 6400 32G 单条":{"p":911,"u":565},"金百达 DDR5 6400 32G 单条":{"p":874,"u":542},"影驰 DDR5 6400 32G 单条":{"p":865,"u":536},"宇瞻 DDR5 6400 32G 单条":{"p":930,"u":577},"十铨 DDR5 6400 32G 单条":{"p":892,"u":553},"阿斯加特 DDR5 6400 32G 单条":{"p":930,"u":577},"朗科 DDR5 6400 32G 单条":{"p":818,"u":507},"玖合 DDR5 6400 32G 单条":{"p":930,"u":577},"金泰克 DDR5 6400 32G 单条":{"p":837,"u":519},"宏想 DDR5 6400 32G 单条":{"p":930,"u":577},"协德 DDR5 6400 32G 单条":{"p":790,"u":490},"酷冷至尊 T400i":{"p":84,"u":28},"利民 AX120 R SE":{"p":59,"u":45},"利民 AK120":{"p":82,"u":45},"利民 PA120":{"p":132,"u":60},"利民 FC140":{"p":291,"u":152},"九州风神 玄冰400":{"p":35,"u":32},"九州风神 AK620":{"p":299,"u":144},"猫头鹰 NH-D15":{"p":606,"u":214},"猫头鹰 NH-U12S":{"p":530,"u":100},"雅浚 B3":{"p":83,"u":30},"利民 水冷 360":{"p":315,"u":195},"九州风神 冰堡垒360":{"p":382,"u":347},"瓦尔基里 E360":{"p":829,"u":514},"恩杰 Kraken 240":{"p":1198,"u":743},"先马 XW240":{"p":378,"u":234},"服务器风冷 SP3":{"p":194,"u":109},"超频三 红海H4":{"p":55,"u":45},"ID-COOLING SE-224":{"p":114,"u":71},"利民 水冷 240":{"p":218,"u":94},"超频三 巨浪360":{"p":283,"u":175},"服务器风冷 SP5":{"p":199,"u":158},"九州风神 大霜塔V5":{"u":68},"酷冷至尊 ML240L":{"u":189,"p":300},"酷冷至尊 暴雪T520":{"u":59},"追风者 NV5":{"u":128,"p":221},"分形工艺 North":{"u":560,"p":899},"乔思伯 HX6250":{"u":149},"乔思伯 CR-1000":{"p":58},"NZXT H5 Flow":{"p":349},"NAS 8 盘位机箱":{"p":279,"u":173},"NAS 12 盘位机箱":{"p":484,"u":300},"4U 服务器机箱":{"p":188,"u":117},"8 盘位工作站塔":{"p":523,"u":324}};
Object.entries(REAL_PRICES).forEach(([n,o])=>{const p=catOf.size&&[...catOf.keys()].find(x=>x.n===n);if(!p)return;if(o.p!=null)p.p=o.p;if(o.u!=null)p.u=o.u;});
/* CPU 实价修正（2026-10 闲鱼/京东） */
const CPU_PRICE_FIX2={'Intel Core i7-7800X':[null,180],'Intel Core i7-7820X':[null,200],'Intel Core i9-7900X':[null,480],'Intel Core i9-7940X':[null,600],'Intel Core i9-9980XE':[null,1600],'Intel Core i9-10980XE':[null,2500],'AMD Threadripper 1900X':[null,380],'AMD Threadripper 1920X':[null,620],'AMD Threadripper 1950X':[null,480],'AMD Threadripper 2920X':[null,800],'AMD Threadripper 2950X':[null,1400],'AMD Threadripper 2990WX':[null,2400],'AMD Threadripper 3970X':[null,3600],'AMD Threadripper 3990X':[null,9500],'AMD Threadripper 7960X':[8599,8200],'AMD Threadripper 7970X':[11299,10500],'AMD Threadripper 7980X':[21599,16700],'AMD Threadripper 7995WX':[38000,32000],'AMD EPYC 7702':[null,2200],'AMD EPYC 7763':[null,5200],'AMD EPYC 9654':[null,21500]};
C.forEach(c=>{const f=CPU_PRICE_FIX2[c.n];if(f){c.p=f[0];c.u=f[1];}});
function offerFromSource(x){
  const raw=REAL_PRICES[x.n];
  return CPU_PRICE_FIX2[x.n]||(raw&&[raw.p,raw.u]);
}
for(const x of allParts())estimateNewPrice(x,offerFromSource(x));
  /* 只挂全新价的主板（无二手实拍数据） */
  const MB_NEW_ONLY=new Set([]);
  B.forEach(b=>{if(MB_NEW_ONLY.has(b.n))b.u=null;});
  /* 最终价格校正（实拍价，避免被其它环节二次加工） */
  const MB_FINAL={'七彩虹 战斧 B550M-GAMING WIFI6E V14':[542,479]};
  B.forEach(b=>{const f=MB_FINAL[b.n];if(f){b.p=f[0];b.u=f[1];}});
  /* HEDT X299/X399：无实拍，按用户给的行情区间（2000多~3/4000）定的估算值 */
  const MB_EST_FIX={'精粤 B650M-D':[null,348],'精粤 B650I Night Devil V2.3':[null,404],'铭瑄 MS-Challenger B650M-K WIFI':[null,473],'铭瑄 MS-Terminator B650M WIFI6':[null,621],'微星 MAG B650M MORTAR WIFI':[null,792],'铭瑄 MS-Challenger H810M-K WIFI':[null,450],'铭瑄 MS-Challenger H810ITX WIFI':[null,548],'铭瑄 MS-eSport H810M WIFI ICE':[null,563],'华擎 B860M-X WiFi':[null,585],'七彩虹 BATTLE-AX B860M-E WIFI V20':[null,597],'铭瑄 MS-Terminator B860M WIFI':[null,684],'七彩虹 BATTLE-AX B860M-PLUS S WIFI7 V20':[null,702],'华擎 B860M Pro RS WiFi':[null,779],'微星 PRO B860M-B WIFI':[null,806],'华硕 TUF GAMING B860M-PLUS WIFI':[null,943],'华擎 Z890 Steel Legend':[1322,980],'华硕 ROG STRIX Z890-A':[1438,1046],'七彩虹 CVN Z890M':[1509,1085],'微星 MAG B860M MORTAR WIFI':[null,1091],'七彩虹 CVN B860I GAMING FROZEN V20':[null,1132],'微星 PRO Z890-P WIFI6E':[null,1169],'微星 X299 SLI PLUS':[0,1500],'华擎 X299 Taichi CLX':[0,1700],'华硕 ROG ZENITH EXTREME':[0,2000],'微星 X399 SLI PLUS':[0,1600],'华擎 X399 Taichi':[0,1700],'华硕 ROG ZENITH II EXTREME':[0,1800],'微星 TRX40 PRO':[0,1500]};
  B.forEach(b=>{const e=MB_EST_FIX[b.n];if(e){if(e[0]===0)b.p=null;else if(e[0]!=null)b.p=e[0];if(e[1]!=null)b.u=e[1];}});

/* 同一型号被重复录入过（GPU 有 1070 Ti/1080 Ti，内存有 16 个品牌各两份），保留先出现的一条 */
(function dedupeParts(){
  [G,C,B,M,P,K,H,ST].forEach(arr=>{
    const seen=new Set();
    for(let i=arr.length-1;i>=0;i--){if(seen.has(arr[i].n))arr.splice(i,1);else seen.add(arr[i].n);}
  });
})();
/* ================= 价格覆盖表 =================
   上面那批数字是 2026-10 按关键词挂牌价中位数估的，个别型号离实际成交价差得远
   （例：i7-2600 原来 119，实际二手挂牌 ~180）。这里留一张开发者用的覆盖表：
     key   = 型号全名（与商店里显示的一字不差）
     value = [全新价, 二手价]，null 表示这个渠道没有货（停产 / 只走二手）
   覆盖发生在所有整族系数之后，写多少就是多少，不再被缩放。
   注意：这是数据层的东西，游戏里没有入口，玩家看不到也改不了。 */

/* ===== 内存实拍校准（2026-10-30 用户淘宝截图）=====
   分清两类来源：
   · 卖 DDR3 拆机的那家二手店，其 DDR4 挂价是【二手拆机价】→ 写 u
   · 光威/金百达/雷克沙/阿斯加特/铭瑄/瓦尔基里 旗舰店的是【全新价】→ 写 p
   二手按品牌档次拉开差距，全新按规格档位走（旗舰店同规格各品牌差得不多）。 */
const RAM_U_RATE={'金士顿':1.0,'海盗船':1.05,'芝奇':0.90,'英睿达':0.96,'宇瞻':0.94,'阿斯加特':0.93,
  '威刚':0.88,'十铨':0.88,'光威':0.85,'影驰':0.86,'金百达':0.84,'金泰克':0.875,'玖合':0.82,'宏想':0.80,'协德':0.78,'朗科':0.82};
/* 二手 DDR4 基准（金士顿，二手店拆机实拍） */
const RAM_U_BASE={'DDR4 2133 8G':205,'DDR4 2400 8G':224,'DDR4 2666 8G':249,'DDR4 3000 8G':265,'DDR4 3200 8G':280,
  'DDR4 2133 16G':430,'DDR4 2400 16G':490,'DDR4 2666 16G':549,'DDR4 3000 16G':575,'DDR4 3200 16G':599,'DDR4 3600 16G':700,
  'DDR4 3200 32G':1150,'DDR4 3600 32G':1250};
/* 全新 DDR4 基准（旗舰店实拍：8G 379~397、16G 679~788、32G 1398~1833） */
const RAM_P_BASE={'DDR4 2133 8G':290,'DDR4 2400 8G':310,'DDR4 2666 8G':330,'DDR4 3000 8G':360,'DDR4 3200 8G':395,
  'DDR4 2133 16G':560,'DDR4 2400 16G':600,'DDR4 2666 16G':640,'DDR4 3000 16G':680,'DDR4 3200 16G':700,'DDR4 3600 16G':800,
  'DDR4 3200 32G':1500,'DDR4 3600 32G':1650};
const DDR3_OBS_U={'金士顿':[21,23,70],'威刚':[20,22,69],'芝奇':[23,23,63],'海盗船':[23,27,79],
  '宇瞻':[21,23,67],'金泰克':[21,23,67],'十铨':[21,23,67],'阿斯加特':[21,23,67],
  '光威':[19,20,64],'影驰':[19,20,65],'金百达':[18,19,66],'朗科':[16,17,62],'玖合':[17,18,70],'宏想':[16,17,70],'协德':[16,17,60]};
M.forEach(m=>{
  if(m.flag)return;   /* 用户淘宝实拍价的旗舰条不要被这轮公式覆盖 */
  const br=m.n.split(' ')[0];
  if(m.m==='DDR4'){
    const key=m.m+' '+m.mhz+' '+m.cap+'G';
    const pbase=RAM_P_BASE[key], ubase=RAM_U_BASE[key];
    if(pbase!=null)m.p=pbase;
    if(ubase!=null)m.u=br==='金士顿'?ubase:Math.round(ubase*(RAM_U_RATE[br]||0.86)/5)*5;
    if(m.mult>1){if(m.p!=null)m.p*=m.mult;if(m.u!=null)m.u*=m.mult;}
    return;
  }
  if(m.m==='DDR3'){
    const arr=DDR3_OBS_U[br];
    if(arr){
      if(m.cap===4&&m.mhz===1333)m.u=arr[0];
      else if(m.cap===4&&m.mhz===1600)m.u=arr[1];
      else if(m.cap===8&&m.mhz===1600)m.u=arr[2];
    }
    return;
  }
  if(m.m==='DDR5'){
    /* 2026-10-28 淘宝抓价（16G 1538~1799、32G 2569）清洗后取：16G 6000=1700、32G=2700。
       明显被低价件污染的样本不用（威刚 16G ¥95、光威 32G ¥100、金士顿 32G 1434 倒挂）。 */
    const baseF=m.cap===16?1700:(m.cap===24?2180:(m.cap===32?2700:5400));
    const ff=m.mhz===4800?0.78:(m.mhz===5600?0.95:(m.mhz===6400?1.05:1.0));
    const pr=Math.round(baseF*ff*(RAM_U_RATE[br]||0.86)/5)*5*(m.mult>1?m.mult:1);
    m.p=pr;m.u=Math.round(pr*0.62/5)*5;
  }
});

const AM5_INFERRED={
  /* 没有实拍全新价的：按二手 ×1.1 估 */
  'AMD Ryzen 5 7600':[740,669],
  'AMD Ryzen 7 7700':[960,875],
  'AMD Ryzen 7 7700X':[1210,1099],
  'AMD Ryzen 9 9900X':[2090,1900],
  'AMD Ryzen 5 8400F':[880,797],
  'AMD Ryzen 7 8700G':[1540,1399],
  'AMD Ryzen 5 7600X3D':[1670,1519],
  'AMD Ryzen 9 9900X3D':[3080,2799],
  'AMD Ryzen 9 7900X3D':[2200,1999],
  'AMD Ryzen 9 7950X3D':[3080,2799],
};
const PRICE_PATCH={
  /* 下面几条只做一件事：把被 ×1.4 缩放和手工覆盖搞乱的二手价拉回单调，
     不然会出现「更强的卡更便宜」的套利。数值仍待真实行情校准。 */
  'NVIDIA GeForce GTX 1070':[null,700],
  'NVIDIA GeForce GTX 1070 Ti':[null,820],
  'NVIDIA GeForce GTX 1080':[null,950],
  'NVIDIA GeForce GTX 1080 Ti':[null,1150],
  'AMD Radeon RX 5700':[null,700],
  /* 2026-10-30 审计：散热器按「散热瓦数」拉成单调阶梯。
     以前 150W 的 T400i 二手 ¥28，比 120W 的红海H4 ¥45 还便宜，属于明摆着的套利。 */
  '超频三 红海H4':[45,30],
  '九州风神 玄冰400':[45,34],
  '乔思伯 CR-1000':[55,36],
  '酷冷至尊 T400i':[75,45],
  '利民 AX120 R SE':[65,48],
  '雅浚 B3':[79,50],
  '利民 AK120':[85,62],
  'ID-COOLING SE-224':[95,62],
  '酷冷至尊 暴雪T520':[120,66],
  '利民 PA120':[145,98],
  '九州风神 AK620':[260,125],
  '九州风神 大霜塔V5':[200,120],
  '利民 FC140':[285,150],
  /* 2026-10-30 审计：E3 v2 二手价偏高（E3-1230 v2 实际 ~95）；i5-6500/7500 倒挂 */
  'Intel Xeon E3-1220 v2':[null,60],
  'Intel Xeon E3-1230 v2':[null,95],
  'Intel Xeon E3-1240 v2':[null,105],
  'Intel Xeon E3-1270 v2':[null,115],
  'Intel Core i5-6500':[null,110],
  /* 2026-10-30 审计：两代 i9 的二手价被算成了全新价的零头 */
  /* 2026-10-30 审计：同代显卡倒挂 */
  'NVIDIA GeForce RTX 3050 6G':[null,1100],
  'NVIDIA GeForce RTX 3060 Ti G6X':[null,2100],
  /* 2026-10-30 CPU 价格第二轮校准（按闲鱼成交价，同代拉成单调） */
  'AMD Ryzen 5 5500GT':[1099,959],
  'AMD Ryzen 7 5700X':[989,875],
  'AMD Ryzen 5 5600GT':[1319,1079],
  'AMD Ryzen 5 5600X':[799,670],
  'AMD Ryzen 5 2600':[null,225],
  'AMD Ryzen 7 2700X':[null,330],
  'AMD Ryzen 5 3600':[null,415],
  'AMD Ryzen 5 3600X':[null,445],
  'AMD Ryzen 7 3700X':[null,560],
  'AMD Ryzen 5 5500':[529,480],
  'AMD Ryzen 5 5600':[709,645],
  'AMD Ryzen 5 5600G':[1089,925],
  'AMD Ryzen 7 5700G':[1379,1150],
  'AMD Ryzen 7 5700X3D':[2059,1850],
  'AMD Ryzen 7 5800X':[null,995],
  'AMD Ryzen 9 5900X':[null,1560],
  'AMD Ryzen 5 5500X3D':[1579,1379],
  /* 2026-10-30 LGA1700 12/13 代按淘宝实拍（全新散片 + 梯度 = 盒装） */
  'Intel Core i5-12500':[null,1250],
  'Intel Core i5-12600':[null,1250],
  'Intel Core i7-13700K':[2400,2200],
  'Intel Core i7-12700F':[1600,1250],
  'Intel Core i7-12700K':[1775,1575],
  'AMD Athlon 3000G':[null,110],
  'AMD Ryzen 3 3100':[null,199],
  'AMD Ryzen 3 3200G':[null,250],
  'AMD Ryzen 5 3400G':[null,385],
  'AMD Ryzen 9 3900X':[null,880],
  'AMD Ryzen 9 3900XT':[null,930],
  'AMD Athlon 200GE':[null,48],
  'AMD Ryzen 7 1700':[null,220],
  'AMD Ryzen 5 1600':[null,135],
  'AMD Ryzen 3 1200':[null,40],
  'Intel Core i9-11900K':[null,1250],
  'Intel Core i9-10900K':[null,1250],
  'Intel Core i7-11700K':[null,850],
  'Intel Core i5-11600K':[null,650],
  'Intel Core i5-11400':[null,520],
  'Intel Core i5-11400F':[null,470],
  'Intel Core i7-2600':[null,140],
  'Intel Core i7-2600K':[null,170],
  'Intel Core i5-3570K':[null,105],
  'Intel Core i5-3450':[null,85],
  'Intel Core i3-2120':[null,30],
  'Intel Core i5-2300':[null,60],
  'Intel Core i7-4770':[null,170],
  'Intel Core i7-4790K':[null,230],
  'Intel Core i7-4770K':[null,200],
  'Intel Core i5-4690K':[null,135],
  'Intel Xeon E3-1271 v3':[null,160],
  'Intel Xeon E3-1246 v3':[null,150],
  'Intel Xeon E3-1226 v3':[null,130],
  'Intel Xeon E3-1225 v3':[null,120],
  'Intel Core i3-4160':[null,55],
  'Intel Core i3-4130':[null,45],
  'Intel Core i7-7700K':[null,380],
  'Intel Core i7-7700':[null,330],
  'Intel Core i5-7500':[null,165],
  'Intel Core i3-7100':[null,90],
  'Intel Core i3-6100':[null,80],
  'Intel Core i5-6600K':[null,175],
  'Intel Core Ultra 7 265K':[1780,1550],
  'Intel Core Ultra 7 265KF':[1715,1480],
  'Intel Core Ultra 5 245K':[1090,1010],
  'Intel Core Ultra 5 245KF':[1065,960],
  /* 2026-10-30 第三轮：按淘宝实拍截图校准（锐龙 5000 系 + FX） */
  'AMD Ryzen 7 5800X3D':[2380,2119],
  'AMD Ryzen 9 5950X':[null,2019],
  'AMD FX-8350':[null,220],
  /* 2026-10-30 第四轮：AM5 按淘宝实拍 */
  'AMD Ryzen 7 9800X3D':[2629,2379],
  'AMD Ryzen 9 9950X':[3049,2649],
  /* 没有全新依据的（截图里是拆机盒装/旧估算）先只走二手 */
  'AMD Ryzen 5 7500F':[789,545],
  'AMD Ryzen 5 8600G':[908,900],
  'AMD Ryzen 5 9500F':[829,800],
  'AMD Ryzen 5 7600X':[959,665],
  'AMD Ryzen 7 7800X3D':[2099,1629],
  'AMD Ryzen 9 7900X':[2399,1429],
  'AMD Ryzen 9 7950X':[2749,1829],
  'AMD Ryzen 5 9600X':[1155,899],
  'AMD Ryzen 7 9700X':[1489,1275],
  'AMD Ryzen 9 9950X3D':[4275,3699],
  'AMD FX-6300':[null,43],
  ...AM5_INFERRED,
  /* 2026-10-30 第四轮：13/14 代二手价（实拍），有全新价的保持 */
  'Intel Core i5-13600K':[null,1489],
  'Intel Core i7-13700':[null,2049],
  'Intel Core i7-13700F':[null,1489],
  'Intel Core i9-13900K':[3176,2559],

  /* 2026-10-31 全新盒装/散片实拍（盒装优先，散片按梯度补） */
  'Intel Core i3-12100F':[609,470],
  'Intel Core i3-12100':[779,680],
  'Intel Core i5-12400F':[839,690],
  'Intel Core i5-12400':[1035,890],
  'Intel Core i5-12490F':[829,690],
  'Intel Core i5-12600KF':[939,835],
  'Intel Core i5-12600K':[null,1320],
  'Intel Core i7-12700':[1769,1585],
  'Intel Core i7-12700KF':[1429,1250],
  'Intel Core i9-12900K':[2395,2140],
  'Intel Core i9-12900KF':[2248,2000],
  'Intel Core i3-13100F':[639,520],
  'Intel Core i3-13100':[759,645],
  'Intel Core i5-13400F':[965,730],
  'Intel Core i5-13400':[1095,890],
  'Intel Core i5-13490F':[1065,709],
  'Intel Core i5-13600KF':[1175,939],
  'Intel Core i3-14100F':[639,529],
  'Intel Core i3-14100':[779,659],
  'Intel Core i5-14400F':[939,809],
  'Intel Core i5-14600K':[1482,1449],
  'Intel Core i5-14600KF':[1345,1229],
  'Intel Core i7-14700':[2119,1989],
  'Intel Core i7-14700F':[2179,1959],
  'Intel Core i7-14700K':[2450,2349],
  'Intel Core i7-14700KF':[2229,1989],
  'Intel Core i9-14900K':[3250,2979],
  'Intel Core i9-14900KF':[3150,2499],

  /* 2026-10-31 14 代拆机实拍（另一家） */
  'Intel Core i3-14100':[779,660],
  'Intel Core i3-14100F':[639,567],
  'Intel Core i5-14400F':[939,827],
  'Intel Core i5-14500':[null,1417],
  'Intel Core i5-14600K':[1482,1347],
  'Intel Core i5-14600KF':[1345,1207],
  'Intel Core i7-14700':[2119,1957],
  'Intel Core i7-14700KF':[2229,1927],
  'Intel Core i5-14400':[1105,967],
  'Intel Core i5-14490F':[909,825],

  /* 2026-10-31 12/13 代拆机保实拍 */
  'Intel Core i5-12400F':[839,699],
  'Intel Core i5-12400':[1035,889],
  'Intel Core i5-12500':[null,1180],
  'Intel Core i5-12600KF':[939,830],
  'Intel Core i5-12600':[null,1200],
  'Intel Core i7-12700KF':[1429,1240],
  'Intel Core i7-12700K':[1775,1580],
  'Intel Core i3-13100':[759,679],
  'Intel Core i5-13400':[1095,929],
  'Intel Core i5-13600':[null,1270],
  'Intel Core i7-13700F':[null,1490],
  'Intel Core i7-13700':[null,2000],
  'Intel Core i7-13700KF':[null,1500],
  'Intel Core i9-13900KF':[null,1900],
  'Intel Core i9-13900K':[3176,2500],

  /* 2026-10-31 LGA1155 拆机实拍 */
  'Intel Core i3-2100':[null,12],
  'Intel Core i3-2120':[null,12],
  'Intel Core i5-2300':[null,43],
  'Intel Core i5-2400':[null,54],
  'Intel Core i5-3450':[null,56],
  'Intel Core i7-2600':[null,207],
  'Intel Core i7-3770':[null,227],
  /* 带 K 的没拍到，按非 K 往上放，避免倒挂 */
  'Intel Core i7-2600K':[null,230],
  'Intel Core i7-3770K':[null,250],

  /* 2026-10-31 LGA1155 第二轮（另一家更低） */
  'Intel Core i5-2300':[null,42],
  'Intel Core i5-2400':[null,51],
  'Intel Core i5-3450':[null,51],
  'Intel Core i5-2500K':[null,54],
  'Intel Core i7-2600':[null,203],
  'Intel Core i7-2600K':[null,178],
  'Intel Core i7-3770':[null,219],
  'Intel Core i7-3770K':[null,230],
  'Intel Core i5-2390T':[null,39],
  'Intel Core i5-2380P':[null,18],
  'Intel Core i5-2400S':[null,41],
  'Intel Core i5-3330S':[null,47],
  'Intel Core i5-3350P':[null,24],
  'Intel Core i5-3450S':[null,49],
  'Intel Core i5-3470S':[null,51],
  'Intel Core i5-3470T':[null,50],
  'Intel Core i5-3475S':[null,67],
  'Intel Core i5-3550S':[null,56],
  'Intel Core i5-3570S':[null,62],
  'Intel Core i3-3220':[null,16],
  'Intel Pentium G2030':[null,13],
  'Intel Core i5-3570K':[null,72],
  'Intel Xeon E3-1230 v2':[null,94],
  'Intel Xeon E3-1220 v2':[null,30],
  'Intel Xeon E3-1270 v2':[null,155],
  'Intel Xeon E3-1230 v2':[null,95],
  'Intel Xeon E3-1220 v2':[null,35],
  /* 2026-10-31 LGA1150 实拍（芯旺） */
  'Intel Core i7-4790K':[null,325],
  'Intel Core i7-4770':[null,285],
  'Intel Xeon E3-1246 v3':[null,240],
  'Intel Xeon E3-1231 v3':[null,165],
  'Intel Core i5-4690K':[null,125],
  'Intel Core i5-4590T':[null,110],
  'Intel Core i5-4590':[null,106],
  'Intel Core i5-4460':[null,95],
  'Intel Xeon E3-1220 v3':[null,58],
  'Intel Core i3-4160':[null,17],
  'Intel Xeon E3-1226 v3':[null,92],
  /* 2026-10-31 LGA1151（6/7 代）实拍（宇杰） */
  'Intel Core i7-7700K':[null,350],
  'Intel Core i7-7700':[null,330],
  'Intel Core i7-6700':[null,240],
  'Intel Core i7-6700K':[null,215],
  'Intel Core i5-7500':[null,115],
  'Intel Core i5-6600K':[null,90],
  'Intel Core i5-6500':[null,86],
  'Intel Core i5-6400':[null,82],
  'Intel Core i3-7100':[null,20],
  'Intel Core i3-6100':[null,16],
  'Intel Core i3-6100T':[null,22],
  'Intel Core i5-6500T':[null,80],
  'Intel Core i7-6700T':[null,220],
  'Intel Core i5-6600':[null,90],
  'Intel Core i5-7400':[null,104],
  'Intel Core i5-7600':[null,120],
  'Intel Core i5-7600K':[null,140],
  'Intel Core i3-7100T':[null,23],
  'Intel Core i3-4160T':[null,35],
  'Intel Core i5-2400S':[null,41],
  'Intel Core i5-3330S':[null,47],
  'Intel Core i5-3450S':[null,49],
  'Intel Core i5-3475S':[null,67],
  'Intel Core i5-3550S':[null,56],
  'Intel Core i5-3570S':[null,62],
  'Intel Core i5-4430S':[null,88],
  'Intel Core i5-4440S':[null,89],
  'Intel Core i5-4460S':[null,90],
  'Intel Core i5-4570S':[null,95],
  'Intel Core i5-4590S':[null,105],
  'Intel Core i5-4670S':[null,108],
  'Intel Core i5-4690S':[null,115],
  'Intel Core i7-4770S':[null,290],
  'Intel Core i7-4790S':[null,300],
  /* 2026-10-31 LGA1151V2（8 代）实拍（宇杰） */
  'Intel Core i3-8100':[null,107],
  'Intel Core i5-8400':[null,285],
  'Intel Core i5-8500':[null,288],
  'Intel Core i5-8600K':[null,315],
  'Intel Core i7-8700':[null,535],
  'Intel Core i7-8700K':[null,518],
  'Intel Core i3-8300':[null,130],
  'Intel Core i3-8350K':[null,145],
  'Intel Core i5-8600':[null,300],
  'Intel Core i3-8100T':[null,105],
  'Intel Core i5-8400T':[null,275],
  'Intel Core i7-8700T':[null,630],
  'Intel Core i3-8100':[null,111],
  'Intel Core i3-8300':[null,125],
  'Intel Core i5-8400':[null,282],
  'Intel Core i5-8500':[null,285],
  'Intel Core i5-8600':[null,289],
  'Intel Core i7-8700':[null,529],
  'Intel Core i7-8700T':[null,614],
  'Intel Core i3-9100F':[null,100],
  'Intel Core i5-9400F':[null,330],
  'Intel Core i7-9700K':[null,630],
  'Intel Core i3-9100':[null,135],
  'Intel Core i3-9100T':[null,115],
  'Intel Core i5-9400':[null,385],
  'Intel Core i5-9400T':[null,285],
  'Intel Core i5-9500':[null,390],
  'Intel Core i5-9500F':[null,335],
  'Intel Core i5-9500T':[null,290],
  'Intel Core i5-9600':[null,395],
  'Intel Core i5-9600T':[null,325],
  'Intel Core i5-9600K':[null,360],
  'Intel Core i5-9600KF':[null,350],
  'Intel Core i7-9700':[null,625],
  'Intel Core i7-9700F':[null,600],
  'Intel Core i7-9700KF':[null,610],
  'Intel Core i7-9700T':[null,605],
  /* 2026-10-31 9 代高端实拍（飞樾） */
  'Intel Core i9-9900K':[null,1119],
  'Intel Core i9-9900':[null,1199],
  'Intel Core i7-9700K':[null,629],
  'Intel Core i7-9700KF':[null,609],
  'Intel Core i7-9700T':[null,599],
  'Intel Core i9-9900KF':[null,1079],
  'Intel Core i9-9900KS':[null,1799],
  'Intel Core i9-9900T':[null,1249],
  /* 2026-10-31 8/9 代拆机散片（成都松瑞） */
  'Intel Core i7-8700':[null,530],
  'Intel Core i7-8700K':[null,520],
  'Intel Core i7-9700F':[null,600],
  'Intel Core i7-9700KF':[null,615],
  'Intel Core i7-9700':[null,630],
  'Intel Core i7-9700K':[null,640],
  'Intel Core i9-9900KF':[null,1110],
  'Intel Core i9-9900KS':[null,1680],
  'Intel Core i3-10100':[null,495],
  'Intel Core i3-10100F':[null,370],
  'Intel Core i3-10100T':[null,420],
  'Intel Core i3-10105':[null,515],
  'Intel Core i3-10105F':[null,390],
  'Intel Core i3-10105T':[null,440],
  'Intel Core i5-10400':[null,725],
  'Intel Core i5-10400F':[null,570],
  'Intel Core i5-10500':[null,720],
  'Intel Core i5-10500T':[null,640],
  'Intel Core i5-10600KF':[null,560],
  'Intel Core i7-10700':[null,1030],
  'Intel Core i7-10700F':[null,830],
  'Intel Core i7-10700K':[null,1065],
  'Intel Core i7-10700KF':[null,845],
  'Intel Core i9-10900F':[null,1310],
  'Intel Core i9-10900KF':[null,1667],
  'Intel Core i5-11400':[null,700],
  'Intel Core i5-11400F':[null,590],
  'Intel Core i5-11600K':[null,800],
  'Intel Core i7-11700K':[null,1070],
  'Intel Core i7-11700F':[null,825],
  'Intel Core i9-11900K':[null,2130],
  'Intel Core i9-11900F':[null,1260],
  'Intel Core i5-11500':[null,725],
  'Intel Core i5-11600KF':[null,660],
  'Intel Core i7-11700':[null,900],
  'Intel Core i7-11700KF':[null,980],
  'Intel Core i9-11900':[null,2232],
  'Intel Core i9-11900KF':[null,1390],
  /* 2026-10-31 LGA1851 中文盒装实拍（陆创） */
  'Intel Core Ultra 5 245K':[1090,1010],
  'Intel Core Ultra 5 245KF':[1065,960],
  'Intel Core Ultra 7 265K':[1780,1550],
  'Intel Core Ultra 7 265KF':[1715,1480],
  'Intel Core Ultra 9 285K':[3250,2980],
  'Intel Core Ultra 5 230F':[650,600],
  'Intel Core Ultra 3 205':[600,510],
  'Intel Core Ultra 5 225':[1160,950],
  'Intel Core Ultra 5 235':[1130,1030],
  'Intel Core Ultra 5 245':[1290,1250],
  'Intel Core Ultra 7 265':[2050,1885],
  'Intel Core Ultra 9 285':[3820,3440],
  'Intel Core Ultra 9 285T':[3550,3310],
  /* 2026-10-31 LGA2011-3 E5 实拍（远洋） */
  'Intel Xeon E5-2666 v3':[null,117],
  'Intel Xeon E5-2680 v3':[null,18],
  'Intel Xeon E5-2690 v3':[null,26],
  'Intel Xeon E5-2696 v3':[null,210],
  'Intel Xeon E5-2680 v4':[null,44],
  'Intel Xeon E5-2686 v4':[null,101],
  /* 2026-10-31 RTX 5090 按淘宝实价（5090 约 5 万，5090D 约 3.4 万） */
  'NVIDIA GeForce RTX 5090':[50500,48000],
  'NVIDIA GeForce RTX 5090 D':[34500,33000],
};
function allParts(){return [].concat(C,G,B,M,P,K,H,ST);}
(function applyPricePatch(patch){
  const idx=new Map();allParts().forEach(x=>idx.set(x.n,x));
  Object.keys(patch).forEach(k=>{
    const t=idx.get(k),v=patch[k];if(!t||!v)return;
    if(v[0]===null||typeof v[0]==='number')t.p=v[0];
    if(v[1]===null||typeof v[1]==='number')t.u=v[1];
  });
})(PRICE_PATCH);
/* ===== 抓价值回灌（2026-10-28 淘宝/闲鱼中位数，已剔除脏值）=====
   只装「能一一对应到库内型号」的：显卡按型号、电源按品牌+瓦数（该组合库内只有 1 款时）。
   散热/机箱的抓取是「品牌级中位数」，对不上具体型号，故不覆盖。 */
const GPU_CRAWL_U={"NVIDIA GeForce GT 1030":240,"NVIDIA GeForce GT 220":45,"NVIDIA GeForce GT 240":35,"NVIDIA GeForce GT 610":60,"NVIDIA GeForce GT 620":65,"NVIDIA GeForce GT 630":88,"NVIDIA GeForce GT 640":75,"NVIDIA GeForce GT 705":75,"NVIDIA GeForce GT 730":110,"NVIDIA GeForce GT 740":100,"NVIDIA GeForce GTX 1050":300,"NVIDIA GeForce GTX 1050 Ti":488,"NVIDIA GeForce GTX 1060 3G":418,"NVIDIA GeForce GTX 1060 5G":550,"NVIDIA GeForce GTX 1060 6G":620,"NVIDIA GeForce GTX 1070":686,"NVIDIA GeForce GTX 1070 Ti":735,"NVIDIA GeForce GTX 1080":700,"NVIDIA GeForce GTX 1080 Ti":899,"NVIDIA GeForce GTX 1630":380,"NVIDIA GeForce GTX 1650":620,"NVIDIA GeForce GTX 1650 Super":639,"NVIDIA GeForce GTX 1660 Super":850,"NVIDIA GeForce GTX 260":50,"NVIDIA GeForce GTX 275":80,"NVIDIA GeForce GTX 280":70,"NVIDIA GeForce GTX 285":69,"NVIDIA GeForce GTX 295":180,"NVIDIA GeForce GTX 460":308,"NVIDIA GeForce GTX 550 Ti":80,"NVIDIA GeForce GTX 560":58.37,"NVIDIA GeForce GTX 560 Ti":58.8,"NVIDIA GeForce GTX 580":98,"NVIDIA GeForce GTX 650":92,"NVIDIA GeForce GTX 650 Ti":90,"NVIDIA GeForce GTX 650 Ti Boost":99.99};
const PSU_CRAWL_P={"全汉 MEGA 550W":103,"全汉 MEGA 650W":154,"微星 MAG 550W":119,"全汉 MEGA 750W":188,"酷冷至尊 MWE 550W":142,"酷冷至尊 MWE 750W":279,"安钛克 NE 550W":85,"安钛克 NE 650W":129,"安钛克 NE 750W":129,"微星 MAG 750W":279,"振华 卓凌 550W":184,"振华 卓凌 750W":368,"微星 MAG 650W":279,"振华 卓凌 650W":436,"酷冷至尊 MWE 650W":119};
const D5_ANCHOR={'金士顿':1799,'海盗船':1538,'金百达':1690};
G.forEach(g=>{const v=GPU_CRAWL_U[g.n];if(v!=null){g.u=v;if(g.p!=null&&g.p<g.u*1.15)g.p=Math.round(g.u*1.2);}});
P.forEach(q=>{const v=PSU_CRAWL_P[q.n];if(v!=null){q.p=v;if(q.u!=null)q.u=Math.round(v*0.72);}});
M.forEach(m=>{
  if(m.m!=='DDR5'||m.flag)return;
  const br=m.n.split(' ')[0];
  const a=D5_ANCHOR[br]||Math.round(1700*(RAM_U_RATE[br]||0.86));
  const base=m.cap===16?a:(m.cap===24?Math.round(a*1.28):(m.cap===32?Math.round(a*1.65):Math.round(a*3.1)));
  const ff=m.mhz===4800?0.78:(m.mhz===5600?0.95:(m.mhz===6400?1.05:1.0));
  const unit=D5_ANCHOR[br]&&m.cap===16&&m.mhz===6000?a:Math.round(base*ff/5)*5;
  const pr=unit*(m.mult||1);
  m.p=pr;m.u=Math.round(pr*0.62/5)*5;
});


for(const x of allParts()){
  // DDR4 的基准是每根单价，双条套装已经在上面乘过数量。
  if(x.m==='DDR4'&&x.mhz&&RAM_P_BASE['DDR4 '+x.mhz+' '+x.cap+'G']!=null)continue;
  const quote=AM5_INFERRED[x.n]?null:PRICE_PATCH[x.n]||MB_FINAL[x.n]||offerFromSource(x);
  estimateNewPrice(x,quote);
}

/* ===== 开 8000 档（2026-11-03 淘宝实拍，只有套条）=====
   8000 是特挑 A-die 极限频率，只保留拍到实价的 6 款，不生成公式条目。 */
(function(){
  [['宏碁','掠夺者 冰刃',16,2,3899],['佰维','DW100',16,2,3900.52],
   ['芝奇','皇家戟',16,2,4798],['金士顿','叛逆者',16,2,5916.03],
   ['科赋','炎龙V',24,2,6699.82],['芝奇','幻锋戟',24,2,6965.35]].forEach(function(a){
    M.push({n:a[0]+' '+a[1]+' DDR5 8000 '+a[2]+'G×2 套条',m:'DDR5',cap:a[2],mhz:8000,
      st:1,cl:36,mult:2,kit:1,flag:1,p:a[4],u:null});
  });
})();

/* ===== 光威 天策/龙武/神武 各档实拍（2026-11-03 旗舰店 SKU 列表）=====
   只加有明确容量+频率+价格的行；单面/双面、龙武RGB弈 这类重复变体先不加。 */
(function(){
  const add=(name,mhz,cap,mult,cl,p)=>{
    M.push({n:name,m:'DDR5',cap:cap,mhz:mhz,st:1,cl:cl,mult:mult||1,
      kit:mult>1?1:0,flag:1,p:p,u:null});
  };
  /* 单条 16G 6000 */
  add('光威 天策 DDR5 6000 16G 单条',6000,16,1,46,1499);
  add('光威 龙武弈 DDR5 6000 16G 单条',6000,16,1,46,1609);
  add('光威 神武RGB DDR5 6000 16G 单条',6000,16,1,46,1699);
  /* 单条 16G 6400 */
  add('光威 龙武 黑 DDR5 6400 16G 单条',6400,16,1,46,1559);
  add('光威 龙武 银 DDR5 6400 16G 单条',6400,16,1,46,1999);
  /* 16G×2 套条 6000 */
  add('光威 天策 DDR5 6000 16G×2 套条',6000,16,2,46,3099);
  add('光威 神策RGB DDR5 6000 16G×2 套条',6000,16,2,46,4199);
  /* 16G×2 套条 6400 */
  add('光威 龙武 黑 DDR5 6400 16G×2 套条',6400,16,2,46,3119);
  add('光威 龙武 银 DDR5 6400 16G×2 套条',6400,16,2,46,3799);
  /* 32G×2 套条 6000 */
  add('光威 龙武 银 DDR5 6000 32G×2 套条',6000,32,2,46,7499);
})();

/* ===== DDR5 16G 5600 单条：换成实拍 =====
   2026-11-03 淘宝截图。海力士拆机条、三星原厂条按用户要求不收录；
   只留 5 个品牌，其余公式条目删掉。套条这档还没拍，先不动。 */
(function(){
  for(let i=M.length-1;i>=0;i--){const x=M[i];
    if(x.m==='DDR5'&&x.mhz===5600&&x.cap===16&&!(x.mult>1))M.splice(i,1);}
  [['威刚','威龙 D300',1259,46],['金百达','银爵',1270,46],['金泰克','速虎',1280,46],
   ['雷克沙','战神',1293,46],['枭鲸','审判者',1135,46],['光威','天策',1489,46]].forEach(function(a){
    M.push({n:a[0]+' '+a[1]+' DDR5 5600 16G 单条',m:'DDR5',cap:16,mhz:5600,st:1,cl:a[3],p:a[2],u:null,flag:1});
  });
})();

/* ===== DDR3 只留实拍过的 6 个品牌 =====
   2026-11-03 用户淘宝截图只覆盖 金士顿/威刚/海盗船/芝奇/宇瞻/金泰克；
   其余 9 个品牌（光威/英睿达/金百达/影驰/十铨/阿斯加特/朗科/玖合/协德）是 10-28 抓的估值，整类删掉。 */
(function(){
  const K=new Set(['金士顿','威刚','海盗船','芝奇','宇瞻','金泰克','协德','光威']);
  for(let i=M.length-1;i>=0;i--){const x=M[i];if(x.m==='DDR3'&&!K.has(x.n.split(' ')[0]))M.splice(i,1);}
  /* 协德、光威按「随机品牌/杂牌」那档算：4G1333 ¥17 / 4G1600 ¥19（马甲条 18.5 取整）/ 8G1600 ¥53 */
  M.forEach(function(x){
    if(x.m!=='DDR3')return;
    const br=x.n.split(' ')[0];
    if(br!=='协德'&&br!=='光威')return;
    x.p=null; x.u=(x.cap===8?53:(x.mhz===1333?17:19));
  });
})();

/* ===== DDR5 4800 整类替换为实拍 =====
   2026-11-03 用户淘宝截图（16G 4800 单条 ¥1060~1336，威刚 D50 16G×2 ¥2348）。
   这个频率只留拍到实价的型号，其余（含套条）全删，不再用公式补。 */
(function(){
  for(let i=M.length-1;i>=0;i--){const x=M[i];if(x.m==='DDR5'&&x.mhz===4800)M.splice(i,1);}
  [['英睿达','',1060,40],['威刚','D300',1170,28],['铭瑄','珈姝',1299,40],['光威','天策',1279,40],
   ['华硕','奔跑者',1290,40],['七彩虹','战斧',1336,28]].forEach(function(a){
    M.push({n:a[0]+(a[1]?' '+a[1]:'')+' DDR5 4800 16G 单条',m:'DDR5',cap:16,mhz:4800,st:1,cl:a[3],p:a[2],u:null,flag:1});
  });
  M.push({n:'威刚 D50 DDR5 4800 16G×2 套条',m:'DDR5',cap:16,mhz:4800,st:1,cl:40,
    mult:2,kit:1,flag:1,p:2348,u:null});
})();




/* 2026-10-31 跑分按 topcpu.net 全量校准（Cinebench R23 多核） */
const CPU_TC_SCORE={"AMD Ryzen 3 1200":3010,
"AMD Ryzen 3 2200G":3586,
"AMD Ryzen 3 3100":5627,
"AMD Ryzen 3 3200G":3292,
"AMD Ryzen 3 3300X":6787,
"AMD Ryzen 5 1400":4017,
"AMD Ryzen 5 1500X":4641,
"AMD Ryzen 5 1600":6233,
"AMD Ryzen 5 2400G":4801,
"AMD Ryzen 5 2600":7101,
"AMD Ryzen 5 2600X":7506,
"AMD Ryzen 5 3400G":4776,
"AMD Ryzen 5 3600":9245,
"AMD Ryzen 5 3600X":9493,
"AMD Ryzen 5 4500":9298,
"AMD Ryzen 5 5500":10550,
"AMD Ryzen 5 5500GT":6907,
"AMD Ryzen 5 5500X3D":9804,
"AMD Ryzen 5 5600":11040,
"AMD Ryzen 5 5600G":10850,
"AMD Ryzen 5 5600GT":8680,
"AMD Ryzen 5 5600X":11464,
"AMD Ryzen 5 7400F":13500,
"AMD Ryzen 5 7500F":13809,
"AMD Ryzen 5 7600":14389,
"AMD Ryzen 5 7600X":15204,
"AMD Ryzen 5 7600X3D":13469,
"AMD Ryzen 5 8400F":13361,
"AMD Ryzen 5 8500G":11521,
"AMD Ryzen 5 8600G":13359,
"AMD Ryzen 5 9500F":12810,
"AMD Ryzen 5 9600X":16284,
"AMD Ryzen 7 1700":8046,
"AMD Ryzen 7 1700X":8737,
"AMD Ryzen 7 2700":8871,
"AMD Ryzen 7 2700X":10106,
"AMD Ryzen 7 3700X":12173,
"AMD Ryzen 7 3800X":13812,
"AMD Ryzen 7 5700G":13945,
"AMD Ryzen 7 5700X":14028,
"AMD Ryzen 7 5700X3D":13524,
"AMD Ryzen 7 5800X":15228,
"AMD Ryzen 7 5800X3D":14514,
"AMD Ryzen 7 7700":19910,
"AMD Ryzen 7 7700X":20001,
"AMD Ryzen 7 7800X3D":17762,
"AMD Ryzen 7 8700G":17858,
"AMD Ryzen 7 9700X":19539,
"AMD Ryzen 7 9800X3D":23349,
"AMD Ryzen 9 3900X":18454,
"AMD Ryzen 9 3900XT":18437,
"AMD Ryzen 9 3950X":24396,
"AMD Ryzen 9 5900X":22046,
"AMD Ryzen 9 5950X":28782,
"AMD Ryzen 9 7900X":29242,
"AMD Ryzen 9 7900X3D":27084,
"AMD Ryzen 9 7950X":38165,
"AMD Ryzen 9 7950X3D":38581,
"AMD Ryzen 9 9900X":32626,
"AMD Ryzen 9 9900X3D":34524,
"AMD Ryzen 9 9950X":42074,
"AMD Ryzen 9 9950X3D":42369,
"Intel Core Ultra 5 245K":25099,
"Intel Core Ultra 5 245KF":25194,
"Intel Core Ultra 7 265K":36296,
"Intel Core Ultra 7 265KF":37273,
"Intel Core Ultra 9 285K":41583,
"Intel Core i3-10100":5565,
"Intel Core i3-10105F":5689,
"Intel Core i3-12100":7985,
"Intel Core i3-12100F":8443,
"Intel Core i3-13100":8566,
"Intel Core i3-13100F":8814,
"Intel Core i3-14100":9077,
"Intel Core i3-14100F":8756,
"Intel Core i3-6100":2565,
"Intel Core i3-6100T":2052,
"Intel Core i3-8100":3597,
"Intel Core i3-8100T":2878,
"Intel Core i3-8350K":4467,
"Intel Core i3-9100":3686,
"Intel Core i3-9100F":4117,
"Intel Core i3-9100T":2949,
"Intel Core i5-10400":7610,
"Intel Core i5-10400F":7576,
"Intel Core i5-10500":8137,
"Intel Core i5-10600KF":10477,
"Intel Core i5-11400":9558,
"Intel Core i5-11400F":10168,
"Intel Core i5-11600K":11277,
"Intel Core i5-12400":12344,
"Intel Core i5-12400F":12344,
"Intel Core i5-12490F":11488,
"Intel Core i5-12500":12471,
"Intel Core i5-12600":13367,
"Intel Core i5-12600K":17648,
"Intel Core i5-12600KF":17648,
"Intel Core i5-13400":14311,
"Intel Core i5-13400F":14311,
"Intel Core i5-13490F":16572,
"Intel Core i5-13600":22103,
"Intel Core i5-13600K":23847,
"Intel Core i5-13600KF":23847,
"Intel Core i5-14400":16900,
"Intel Core i5-14400F":16124,
"Intel Core i5-14500":21949,
"Intel Core i5-14600":23945,
"Intel Core i5-14600K":23983,
"Intel Core i5-14600KF":23983,
"Intel Core i5-6400":3214,
"Intel Core i5-6500":3420,
"Intel Core i5-6500T":2736,
"Intel Core i5-6600":3810,
"Intel Core i5-6600K":3963,
"Intel Core i5-7400":3369,
"Intel Core i5-7600K":4143,
"Intel Core i5-8400":5798,
"Intel Core i5-8400T":3638,
"Intel Core i5-8500":5502,
"Intel Core i5-8600K":6612,
"Intel Core i5-9400F":5579,
"Intel Core i5-9500":5952,
"Intel Core i5-9500F":5952,
"Intel Core i5-9500T":4762,
"Intel Core i5-9600K":6590,
"Intel Core i5-9600KF":7218,
"Intel Core i7-10700":10429,
"Intel Core i7-10700K":12983,
"Intel Core i7-11700F":11029,
"Intel Core i7-11700K":15011,
"Intel Core i7-12700":20599,
"Intel Core i7-12700F":19795,
"Intel Core i7-12700K":22801,
"Intel Core i7-12700KF":22801,
"Intel Core i7-13700":24993,
"Intel Core i7-13700F":25403,
"Intel Core i7-13700K":30770,
"Intel Core i7-13700KF":30770,
"Intel Core i7-14700":32602,
"Intel Core i7-14700F":32790,
"Intel Core i7-14700K":34805,
"Intel Core i7-14700KF":34805,
"Intel Core i7-14790F":29535,
"Intel Core i7-6700":4841,
"Intel Core i7-6700K":5646,
"Intel Core i7-6700T":3873,
"Intel Core i7-7700":5443,
"Intel Core i7-7700K":5881,
"Intel Core i7-8700":7068,
"Intel Core i7-8700K":8734,
"Intel Core i7-8700T":5654,
"Intel Core i7-9700":8524,
"Intel Core i7-9700F":8461,
"Intel Core i7-9700K":9416,
"Intel Core i7-9700KF":9090,
"Intel Core i7-9700T":6819,
"Intel Core i9-10900K":13761,
"Intel Core i9-11900F":13150,
"Intel Core i9-11900K":16211,
"Intel Core i9-12900":26454,
"Intel Core i9-12900F":26455,
"Intel Core i9-12900K":27422,
"Intel Core i9-12900KF":27422,
"Intel Core i9-12900KS":27796,
"Intel Core i9-13900":35774,
"Intel Core i9-13900F":35774,
"Intel Core i9-13900K":37263,
"Intel Core i9-13900KF":37263,
"Intel Core i9-14900":34901,
"Intel Core i9-14900K":38497,
"Intel Core i9-14900KF":38497,
"Intel Core i9-9900":12084,
"Intel Core i9-9900K":12496,
"Intel Xeon E3-1231 v3":4409,"Intel Core i3-2100":1422,"Intel Core i5-2400":2011,"Intel Core i5-2500K":2432,"Intel Core i5-3570K":2752,"Intel Core i7-2600K":3964,"Intel Core i7-3770":3650,"Intel Xeon E3-1230 v2":3466,"Intel Core i5-4460":3093,"Intel Core i5-4590":3133,"Intel Core i5-4690K":4243,"Intel Core i7-4770":3349,"Intel Core i7-4790K":4936,"Intel Core i3-7100":2824,"Intel Core i5-7500":4004,"Intel Xeon E5-2670":5476,"Intel Xeon E5-2620 v3":4720,"Intel Xeon E5-2630 v3":5758,"Intel Xeon E5-2678 v3":10327,"Intel Xeon E5-2690 v3":11611,"Intel Xeon E5-2696 v3":12416,"Intel Xeon E5-2699 v3":12503,"AMD FX-8350":3355,"AMD Athlon 200GE":2060,"AMD Athlon 3000G":2163,"AMD EPYC 9654":104913,"AMD FX-6350":2887,"AMD FX-8300":2498,"Intel Xeon E3-1220 v2":2761,"Intel Core i5-3470S":2440,"Intel Core i5-3470T":1453,"Intel Core i5-2400S":1965,"Intel Core i3-3220":1715,"Intel Pentium G2030":1215,"Intel Xeon E3-1220 v3":2778,"Intel Xeon E3-1226 v3":3152,"Intel Core i3-4160T":1859,"Intel Core i5-9400":5341,"Intel Core i5-9400T":4974,"Intel Core i5-4460S":2617,"Intel Core i7-4770S":4253,"Intel Core i5-4590T":2466,"Intel Core i5-7600":4362};

C.forEach(c=>{if(CPU_TC_SCORE[c.n]!=null)c.cs=CPU_TC_SCORE[c.n];});
/* 跑分核实修正（子智能体对照 Cinebench R23 / PassMark 复核，只改核实出偏差的 6 条） */
const CPU_CS_FIX={"AMD EPYC 9354": 52060, "AMD EPYC 9454": 62530, "AMD Threadripper 3960X": 34930, "Intel Core i7-4770": 4480, "Intel Core i7-7800X": 7270, "Intel Xeon E5-2666 v3": 8910};
C.forEach(c=>{if(CPU_CS_FIX[c.n]!=null)c.cs=CPU_CS_FIX[c.n];});


/* ================= 软件库 ================= */
const SOFTWARE=[
 {use:'docs',n:'Microsoft Office 全套',g:'办公',m:{ts:0,cs:2000,ram:4},r:{ts:0,cs:5000,ram:8}},
 {use:'meeting',n:'钉钉 / 腾讯会议',g:'办公',m:{ts:300,cs:2500,ram:8},r:{ts:800,cs:6000,ram:8}},
 {use:'books',n:'财务 ERP（用友 / 金蝶）',g:'办公',m:{ts:0,cs:4000,ram:8},r:{ts:0,cs:8000,ram:16}},
 {use:'web',n:'Chrome 同时 30 标签',g:'办公',m:{ts:0,cs:3000,ram:8},r:{ts:0,cs:5000,ram:16}},
 {use:'photo',n:'Photoshop 2026',diskMin:240,g:'办公',m:{minVram:2,ts:1500,cs:6000,ram:8},r:{minVram:4,ts:3000,cs:10000,ram:16},k:{minVram:8,ts:8000,cs:18000,ram:32}},
 {use:'video',n:'剪映 / Premiere 1080p',diskMin:240,g:'办公',m:{minVram:2,ts:2000,cs:8000,ram:16},r:{minVram:4,ts:4000,cs:12000,ram:16}},
 {use:'drawing',n:'AutoCAD 二维制图',diskMin:120,g:'办公',m:{ts:1000,cs:5000,ram:8},r:{ts:2500,cs:9000,ram:16}},
 {use:'esports',n:'《CS2》',diskMin:160,g:'游戏',m:{ts:1200,cs:3500,ram:8},r:{ts:2500,cs:5000,ram:8},k:{minVram:6,ts:12000,cs:12000,ram:16}},
 {use:'esports',n:'《绝地求生》',diskMin:120,g:'游戏',m:{minVram:2,ts:3000,cs:6000,ram:16},r:{minVram:4,ts:6000,cs:8000,ram:16},k:{minVram:8,ts:18000,cs:14000,ram:32}},
 {use:'game',n:'《赛博朋克2077》',solidMin:240,g:'游戏',m:{minVram:6,ts:4500,cs:7000,ram:16},r:{minVram:8,ts:9000,cs:9000,ram:16},k:{minVram:12,ts:25000,cs:14000,ram:32}},
 {use:'game',n:'《黑神话：悟空》',solidMin:240,g:'游戏',m:{minVram:6,ts:5000,cs:7000,ram:16},r:{minVram:8,ts:10000,cs:9000,ram:16},k:{minVram:12,ts:26000,cs:14000,ram:32}},
 {use:'game',n:'《极限竞速：地平线5》',diskMin:240,g:'游戏',m:{minVram:4,ts:4000,cs:7000,ram:16},r:{minVram:6,ts:8000,cs:9000,ram:16},k:{minVram:8,ts:22000,cs:14000,ram:32}},
 {use:'game',n:'《城市：天际线2》',diskMin:120,g:'游戏',m:{minVram:4,ts:4000,cs:12000,ram:16},r:{minVram:8,ts:8000,cs:16000,ram:32},k:{minVram:12,ts:15000,cs:25000,ram:64}},
 {use:'stream',n:'OBS 1080p60 直播推流',diskMin:120,g:'游戏',m:{ts:3000,cs:10000,ram:16},r:{ts:6000,cs:14000,ram:16}},
 {use:'post',n:'达芬奇 4K 剪辑',diskMin:500,g:'工作站',m:{minVram:6,ts:6000,cs:15000,ram:32},r:{minVram:8,ts:12000,cs:20000,ram:64},k:{minVram:12,ts:25000,cs:28000,ram:128}},
 {use:'render',n:'Blender Cycles 渲染',diskMin:240,g:'工作站',m:{minVram:4,ts:5000,cs:15000,ram:32},r:{minVram:8,ts:9000,cs:22000,ram:64},k:{minVram:12,ts:26000,cs:40000,ram:128}},
 {use:'corona',n:'3ds Max + Corona',diskMin:240,g:'工作站',m:{minVram:4,ts:6000,cs:18000,ram:32},r:{minVram:6,ts:12000,cs:25000,ram:64},k:{minVram:8,ts:22000,cs:38000,ram:128}},
 {use:'model',n:'AutoCAD 三维建模',diskMin:120,g:'工作站',m:{minVram:2,ts:3000,cs:8000,ram:16},r:{minVram:4,ts:6000,cs:12000,ram:32}},
 {use:'compute',n:'ANSYS 有限元仿真',diskMin:500,g:'工作站',m:{ts:2000,cs:20000,ram:64},r:{ts:3000,cs:30000,ram:128}},
 {use:'vm',n:'虚拟机 8 开',solidMin:480,g:'工作站',m:{ts:800,cs:12000,ram:32},r:{ts:1000,cs:20000,ram:64}},
 {use:'video',n:'剪映 1080p 简单剪辑（核显可用）',g:'办公',m:{ts:400,cs:3000,ram:8},r:{ts:1500,cs:5500,ram:16}},
 {use:'esports',n:'《无畏契约》电竞',diskMin:120,g:'游戏',m:{ts:1200,cs:3500,ram:8},r:{ts:2500,cs:5000,ram:8},k:{minVram:6,ts:12000,cs:12000,ram:16}},
 {use:'esports',n:'《DOTA2》',diskMin:120,g:'游戏',m:{ts:1500,cs:4000,ram:8},r:{ts:3000,cs:5500,ram:8},k:{minVram:6,ts:14000,cs:13000,ram:16}},
 {use:'esports',n:'《穿越火线 HD》',diskMin:120,g:'游戏',m:{ts:1000,cs:3500,ram:8},r:{ts:2200,cs:5000,ram:8}},
 {use:'game',n:'《原神》',diskMin:240,g:'游戏',m:{minVram:4,ts:2000,cs:5000,ram:16},r:{minVram:6,ts:5000,cs:8000,ram:16},k:{minVram:8,ts:14000,cs:13000,ram:16}},
 {use:'esports',n:'《永劫无间》',solidMin:240,g:'游戏',m:{minVram:4,ts:3000,cs:6000,ram:16},r:{minVram:6,ts:7000,cs:9000,ram:16},k:{minVram:8,ts:20000,cs:14000,ram:32}},
 {use:'game',n:'《艾尔登法环》',diskMin:120,g:'游戏',m:{minVram:3,ts:2500,cs:6000,ram:16},r:{minVram:6,ts:6000,cs:8000,ram:16}},
 {use:'esports',n:'《三角洲行动》',solidMin:240,g:'游戏',m:{minVram:4,ts:3000,cs:6000,ram:16},r:{minVram:6,ts:8000,cs:10000,ram:16}},
 {use:'game',n:'《幻兽帕鲁》',solidMin:120,g:'游戏',m:{minVram:4,ts:2500,cs:5000,ram:16},r:{minVram:6,ts:5000,cs:8000,ram:16}},
 {use:'seller',n:'千牛 / 电商客服 8 开',g:'办公',m:{ts:0,cs:5000,ram:8},r:{ts:0,cs:8000,ram:16},k:{ts:0,cs:12000,ram:32}},
 {use:'lesson',n:'网课录屏 + 直播',g:'办公',m:{ts:300,cs:4000,ram:8},r:{ts:1000,cs:7000,ram:16}},
 {use:'code',n:'VS Code + Docker 编程',solidMin:240,g:'办公',m:{ts:0,cs:5000,ram:16},r:{ts:0,cs:9000,ram:32}},
 {use:'post',n:'达芬奇 4K 调色',diskMin:500,g:'工作站',m:{minVram:6,ts:1500,cs:10000,ram:32},r:{minVram:8,ts:3000,cs:16000,ram:64}},
 {use:'ai',n:'本地 AI 推理（量化模型）',solidMin:240,g:'工作站',m:{minVram:8,ts:3000,cs:9000,ram:32},r:{minVram:12,ts:6000,cs:14000,ram:64}},
 {use:'render',n:'Blender 多机渲染农场',diskMin:240,g:'工作站',m:{minVram:4,ts:2000,cs:12000,ram:32},r:{minVram:8,ts:3000,cs:20000,ram:64}},
 {use:'cinema',n:'4K 家庭影院播放（HEVC）',decode4k:true,g:'办公',m:{ts:0,cs:4000,ram:8},r:{ts:500,cs:6000,ram:16}},
 {use:'video',n:'剪映多轨道 4K',solidMin:480,g:'办公',m:{minVram:4,ts:2000,cs:9000,ram:16},r:{minVram:8,ts:4000,cs:14000,ram:32}},
 WCEconomy.vr,
 {use:'print',n:'WPS 表格 / 开票打印',g:'办公',m:{ts:0,cs:2000,ram:8},r:{ts:0,cs:4000,ram:8}},
 {use:'esports',n:'《英雄联盟》',g:'游戏',m:{ts:1200,cs:2000,ram:8},r:{ts:2400,cs:2000,ram:8},k:{minVram:6,ts:12000,cs:12000,ram:16}},
 {use:'render',n:'Blender Cycles 双卡渲染',dualGpu:true,diskMin:240,g:'工作站',m:{minVram:6,ts:24000,cs:12000,ram:32}},
 {use:'post',n:'Premiere 多轨 4K 剪辑',diskMin:500,g:'工作站',m:{minVram:4,ts:4000,cs:8000,ram:16}}];
// 剧情和软件库查同一条需求，商店改价不改变软件本身的需要。
function useSoftware(names,level='m'){
  const apps=[].concat(names).map(name=>SOFTWARE.find(s=>s.n===name));
  return WCOrders.software(apps,level);
}
function chenmoCardJob(){
  return {cat:'游戏机',tier:0,name:'给陈默的旧电脑加一张显卡',
    ...useSoftware('《英雄联盟》','r'),dedicated:true,newOnly:false,tight:false,
    partBudget:550,labor:50,
    extra:['加一张独显就行，原机配件不用再买','二手卡也行，先量机箱，再看电源余量']};
}

const POOL={'0-0':[0,1,2,3,29,35,38],'0-1':[4,5,6,1,30,31,36],'0-2':[4,5,6,36],
 '1-0':[7,8,13,21,22,23,24,39],'1-1':[9,10,11,12,25,26,27,28],'1-2':[9,10,11,12,25,27],
 '2-0':[14,15,16,17,19,32,33,34],'2-1':[18,15,16,33],'2-2':[14,15,16,17,18,19,32,33,34]};

/* ================= 第一章剧情 ================= */
const STORY=[];
STORY[1]={day:1,id:'c1d1',who:'陈默',role:'高中同学',av:'陈',col:'#5b8cff',
  lines:[
    '今晚要交的片子，就在这个 U 盘里。',
    '剪 1080p，先用核显。二手件也行。'
  ],
  tip:'挑一颗带核显的 CPU，这台就不用另买显卡。',
  job:{cat:'办公机',tier:0,name:'新手单 · 老同学的第一台剪辑机',
    ...useSoftware('剪映 1080p 简单剪辑（核显可用）'),newOnly:false,tight:true,
    partBudget:620,labor:100,
    extra:['可以用二手件，内存允许混搭','核显够用，不用另买显卡']},
  saveTo:'陈默',
  after:'三十六，三十七……哎，过去了！',
  reward:{money:200,note:'陈默把成片发到了同学群。'}};

STORY[2]={day:2,id:'c1d2',who:'陈默',role:'高中同学',av:'陈',col:'#5b8cff',carry:'陈默',
  lines:[
    '你配的那台剪片子够用。',
    '昨晚一打团，我就得问室友，我还活着没？',
    '能加张显卡吗？别的先不换。'
  ],
  tip:'粉框是自带件。先看机箱限长和电源余量。',
  job:chenmoCardJob(),
  after:'这回看清了，是我自己走进塔里的。',
  reward:{money:300}};

STORY[3]={day:3,id:'c1d3',who:'周芹',role:'打印店老板',av:'周',col:'#63a9e8',
  lines:[
    '小旺，上午有人来打两张纸，我这电脑倒蓝了三回。',
    '平时就打打表格、开开票。旧配件也行，月底对账可别再卡了。'
  ],
  tip:'表格、开票软件能一起开，能接打印机就行。',
  job:{cat:'办公机',tier:0,name:'打印店的账目机',
    ...useSoftware('WPS 表格 / 开票打印'),newOnly:false,tight:true,
    partBudget:600,labor:80,
    extra:['可以用二手配件，核显就够了']},
  after:'你听，外头又有人喊打印了。这回不用让人家等啦。',
  reward:{money:400,note:'周芹在发票背面写下了打印店的电话。'}};

STORY[4]={day:4,id:'c1d4',who:'隔壁老王介绍的客户',role:'同行转来的压价单',av:'王',col:'#9c2358',
  lines:[
    '老王让我来问问，配件三百五，手工费另算一百。',
    '二手也成。今天能不能抱回去打两局？'
  ],
  tip:'配件预算很紧，接单前先算成本。',
  job:{cat:'游戏机',tier:0,name:'压价单 · 三百五的配件预算',
    ...useSoftware('《英雄联盟》'),newOnly:false,tight:true,
    partBudget:350,labor:100,
    extra:['可以用二手件，内存允许混搭']},
  after:'行啊，这价钱你都给我凑齐了。老王还等着听信儿呢。',
  reward:{money:600,note:'老王来打听了两回配置。'}};

STORY[5]={day:5,id:'c1d5',who:'老周',role:'城东配件批发',av:'周',col:'#5fc98a',
  lines:[
    '城东送配件的老周，咱俩电话里聊过。',
    '给我外甥配台电脑上网课，电源挑个新的。',
    '他妈说了，摄像头得能照见他的作业本。'
  ],
  tip:'上网课用，电源选全新的。',
  job:{cat:'办公机',tier:0,name:'人脉单 · 老周外甥的上网课机器',
    ...useSoftware('钉钉 / 腾讯会议'),newOnly:false,tight:false,
    partBudget:400,labor:80,newFor:['psu'],
    extra:['电源要用全新的']},
  after:'我姐刚打了个视频来。作业看得清清楚楚，这小子可没法躲了。',
  reward:{flag:'supplier',note:'老周给你留货，普通单配件差价加成 5%。'}};

STORY[6]={day:6,id:'c1d6',who:'李响',role:'大学生',av:'李',col:'#ff9ac7',
  lines:[
    '老板，宿舍四个人吃鸡，就我落地最晚。',
    '显卡我想要 AMD 的。型号你挑，别超预算啊。'
  ],
  tip:'显卡选 AMD，内存至少 16 GB。',
  job:{cat:'游戏机',tier:1,name:'指定单 · 学生的 A 卡游戏机',
    ...useSoftware('《绝地求生》'),newOnly:false,tight:false,
    partBudget:1400,labor:100,gpuPref:'amd',
    extra:['显卡只要 AMD']},
  after:'我落地捡完枪了，他们还在天上飘呢。',
  reward:{money:400,note:'李响把店铺定位发进了宿舍群。'}};

STORY[7]={day:7,id:'c1d7',who:'沈工',role:'三维工作室',av:'沈',col:'#ffc5db',
  lines:[
    '昨晚渲了半宿，早上一看，才到第六秒。',
    '这台跑 Blender，装两张一样的卡。通宵开着，散热得跟上。'
  ],
  tip:'选有两条 x16 插槽的主板，两张显卡用同一型号。别忘了算总功耗。',
  job:{cat:'工作机',tier:1,name:'毕业单 · 工作室的双卡渲染机',
    ...useSoftware('Blender Cycles 双卡渲染'),newOnly:false,tight:false,
    partBudget:4200,labor:200,
    extra:[]},
  after:'两张卡都跑满了。今晚我能把折叠床收起来了。',
  reward:{flag:'workPro',note:'沈工推荐了你的店，工作机配件差价加成 8%。'}};

/* ===== 第二章 · 修修补补（第 8–12 天）=====
   这一章的活不是装机，是「看病」：客户把坏掉的机器抱来，症状写在对白里，
   你要花钱做检测、找出坏件、换掉它。换错件钱白花，客户回家还得再跑一趟。 */
STORY[8]={day:8,id:'c2d1',who:'陈默',role:'高中同学',av:'陈',col:'#5b8cff',
  lines:[
    '还记得上回视频里那风扇声吗？这回一点声儿都没了。',
    '剪到一半突然黑屏，后头还有股糊味。我赶紧拔了插头。'
  ],
  tip:'先检查供电，确认故障再换件。',
  job:{cat:'办公机',tier:0,name:'抢修单 · 黑屏的剪辑机',
    sw:'剪映 1080p 简单剪辑（核显可用）',level:'m',
    target:{ts:400,cs:3000,ram:8},newOnly:false,tight:true,
    partBudget:450,labor:60,
    extra:['整机已经抱到店里','只收维修费，配件另算'],
    repair:{fault:'psu',clues:[
      '按开机键一点反应都没有：电源灯不亮，机箱风扇一下也不转',
      '机箱里有一股糊味，靠近电源的位置最明显',
      '电源风扇用手拨都拨不动（堵转）']}},
  after:'听见风扇转我居然还挺高兴。片子也在，谢了。',
  reward:{money:250,note:'陈默把你的名片发到了同学群。'}};

STORY[9]={day:9,id:'c2d2',who:'周芹',role:'打印店老板',av:'周',col:'#63a9e8',
  lines:[
    '小旺，你看我拍的这行英文，蓝底白字的。',
    '每回重启都够我记两笔账，第三笔还没存呢，又蓝了。'
  ],
  tip:'反复蓝屏，先根据错误码检查内存。',
  job:{cat:'办公机',tier:0,name:'维修单 · 蓝屏的账目机',
    ...useSoftware('WPS 表格 / 开票打印'),newOnly:false,tight:false,
    partBudget:350,labor:50,
    extra:['整机已经抱到店里'],
    repair:{fault:'ram',clues:[
      '用一会儿就蓝屏，错误码 MEMORY_MANAGEMENT',
      '重启之后能撑一阵，然后又蓝',
      '临时换上一根同代内存，开机后连续记账也没再蓝屏']}},
  after:'这几笔账总算对上了。你那几张价目表，明早过来拿啊。',
  reward:{money:300}};

STORY[10]={day:10,id:'c2d3',who:'同行老王',role:'同行转来的中间人',av:'王',col:'#9c2358',
  lines:[
    '这客人约了下班来拿。我那边还有两台没收尾，帮我看看？',
    '一开机就有竖道儿。线换了两根，驱动装完照样掉。'
  ],
  tip:'换线、换接口都无效，再查显卡。',
  job:{cat:'游戏机',tier:0,name:'转手单 · 花屏的游戏机',
    sw:'游戏画面测试',level:'m',
    target:{ts:2500,cs:2000,ram:8},newOnly:false,tight:false,
    partBudget:450,labor:80,
    extra:['整机已经抱到店里'],
    repair:{fault:'gpu1',clues:[
      '开机自检画面就有竖条纹，进系统后花屏',
      '驱动反复掉，画面一黑又恢复（TDR）',
      '换了一根线、换了个接口，还是一样']}},
  after:'换下来的卡给我留着，我得拿给客人看。改天我替你顶个班。',
  reward:{money:200}};

STORY[11]={day:11,id:'c2d4',who:'网吧老板',role:'镇上的网吧',av:'网',col:'#7de0a8',
  lines:[
    '靠窗那台，放着一下午都没事。',
    '客人一进游戏，风扇先吼一阵，接着就关机。今天光换座都换了三回。'
  ],
  tip:'高负载时关机，先看散热器和硅脂。',
  job:{cat:'游戏机',tier:0,name:'维修单 · 一开游戏就关机',
    sw:'游戏负载测试',level:'m',
    target:{ts:2500,cs:2000,ram:8},newOnly:false,tight:false,
    partBudget:250,labor:50,
    extra:['整机已经抱到店里'],
    repair:{fault:'dust',clues:[
      '进游戏三分钟就自动关机，待机却没事',
      '风扇狂转、噪音很大，出风口烫手',
      '拆开侧板：散热器鳍片被灰堵成毡，硅脂干成粉']}},
  after:'嚯，清出来这么多灰！剩下那排我也得拆开瞅瞅。',
  reward:{money:350}};

STORY[12]={day:12,id:'c2d5',who:'沈工',role:'三维工作室',av:'沈',col:'#ffc5db',
  lines:[
    '预览机一渲染就卡死，硬盘灯亮着不灭。',
    '你听，咔哒、咔哒。工程有备份，你看这盘还能用吗？'
  ],
  tip:'有异响又频繁卡死，检查硬盘。',
  job:{cat:'工作机',tier:0,name:'收尾单 · 卡死的预览机',
    sw:'Blender Cycles 渲染',level:'m',
    target:{ts:5000,cs:15000,ram:32},newOnly:false,tight:false,
    partBudget:500,labor:120,
    extra:['整机已经抱到店里'],
    repair:{fault:'disk',clues:[
      '渲染一会儿整机卡死，硬盘灯长亮不灭',
      '机箱里有咔哒、咔哒的响声',
      'BIOS 里有时认不到这块盘，SMART 报重映射扇区']}},
  after:'备份拷回去了，预览也能放了。我去叫他们把片子过一遍。',
  reward:{flag:'diagPro',note:'沈工在工单上签了字，把预览机带回去了。'}};


/* ===== 第三章 · 门面（第 13–18 天）=====
   名声传出去以后，来找你的不再是邻居：工作室、网吧、学校都来了。
   这一章考的不是"会不会装"，是"敢不敢接、接了能不能按时交"。 */
STORY[13]={day:13,id:'c3d1',who:'陈默',role:'高中同学',av:'陈',col:'#5b8cff',carry:'陈默',
  lines:[
    '你看，机箱上还贴着开业那天的保修贴。',
    '给我加张显卡，晚上跟室友打两把。'
  ],
  tip:'旧机已带来。亲手装好独立显卡，交机后收店，明天开始自由接单。',
  job:chenmoCardJob(),
  after:'等你开了分店，我能拿这张老贴纸去打个折吧？',
  reward:{money:300,note:'我把新保修贴贴在旧的旁边。'}};

STORY[14]={day:14,id:'c3d2',who:'苏姐',role:'自媒体工作室',av:'苏',col:'#ff9ac7',
  lines:[
    '四个人轮着用两台电脑，昨天连午休都排上号了。',
    '想添三台一样的，先做一台。我带了段四机位的素材，咱们拿它试。',
    '全要新件，发票抬头我发你手机上。'
  ],
  tip:'做一台全新样机，剪多轨 4K。另备 4 块机械硬盘存素材。',
  job:{cat:'工作机',tier:2,name:'工作室的剪辑样机',sampleQty:3,hddCount:4,
    ...useSoftware('Premiere 多轨 4K 剪辑'),newOnly:true,tight:false,
    partBudget:5200,labor:180,
    extra:['配件全新，至少 4 块机械硬盘存素材','按一台样机结算，另外两台由工作室采购']},
  after:'四条轨一起放也跟得上。配置单给我留一份，另外两台照着来。',
  reward:{money:700,note:'苏姐订下了另外两台。'}};

STORY[15]={day:15,id:'c3d3',who:'小吴',role:'刚毕业',av:'吴',col:'#7de0a8',
  lines:[
    '我刚拿到第一个月工资，买了张二手卡。卖家说就拆开看了一眼。',
    '一装上全是竖线。他说怪我电源，可我用原来那张就好好的。'
  ],
  tip:'先查显卡，保留检测结果方便售后。',
  job:{cat:'游戏机',tier:0,name:'维修单 · 网上淘来的花屏卡',
    sw:'游戏画面测试',level:'m',
    target:{ts:2500,cs:2000,ram:8},newOnly:false,tight:false,
    partBudget:600,labor:60,
    extra:['整机已经抱到店里'],
    repair:{fault:'gpu1',clues:[
      '开机就花屏、竖条纹，进系统后驱动反复掉',
      '换线、换接口、换显示器都没用',
      '显卡背面的螺丝有拆过的痕迹，风扇上积着厚厚一层灰']}},
  after:'能帮我拍一下测试结果吗？我怕过了今晚，他就不给退了。',
  reward:{money:300,note:'小吴把检测照片交给了平台。'}};

STORY[16]={day:16,id:'c3d4',who:'网吧老板',role:'镇上的网吧',av:'网',col:'#7de0a8',
  lines:[
    '里头那排十台，客人进门一看就绕着走。',
    '你先给我配一台试试。吃鸡和 CS2 都能跑顺了，剩下九台照着改。'
  ],
  tip:'按一台算预算，优先保证游戏帧数。',
  job:{cat:'游戏机',tier:1,name:'网吧的试玩样机',sampleQty:10,
    ...useSoftware(['《绝地求生》','《CS2》'],'r'),solidMin:240,newOnly:false,tight:false,
    partBudget:2400,labor:120,
    extra:['先装一台给客人试玩，只结算这一台']},
  after:'先把这台摆门口。明天我再送两台来，店里得留几台做生意。',
  reward:{money:900,note:'网吧定下了余下九台的翻新方案。'}};

STORY[17]={day:17,id:'c3d5',who:'教务处主任',role:'镇中学',av:'教',col:'#ffc5db',
  lines:[
    '上周教表格，老师都讲到求和了，后排还有人等着开机。',
    '机房要换三十台。先给我一台样机，老师试过再定。',
    '配件得是新的，发票和保修单也得齐。'
  ],
  tip:'先装一台全新办公机，预算按单台算。',
  job:{cat:'办公机',tier:2,name:'学校机房的办公样机',sampleQty:30,
    ...useSoftware('Microsoft Office 全套','r'),newOnly:true,tight:false,
    partBudget:1500,labor:100,
    extra:['配件全新，开票保修','先交一台给老师试用，按一台结算']},
  after:'老师上机试了试，说这回能多讲两道题。合同带来了吗？',
  reward:{money:400,note:'学校确认了样机配置。'}};

STORY[18]={day:18,id:'c3d6',who:'房东',role:'铺面房东',av:'房',col:'#fa8fb6',
  lines:[
    '我进门还得侧着走。隔壁那间大铺子空了，每月多一千二，你想想？',
    '还有，帮我配台收银机。我那一排网页可得一直开着，关哪个都找不着。'
  ],
  tip:'收银机要同时开 30 个网页，内存至少 16 GB。',
  job:{cat:'办公机',tier:1,name:'开张单 · 新铺面的第一台机器',
    ...useSoftware('Chrome 同时 30 标签','r'),newOnly:false,tight:false,
    partBudget:1100,labor:80,
    extra:['给新店的收银机用','预算别超，房租还没交']},
  after:'嚯，开这么多页也没卡。隔壁的钥匙放这儿了，你有空去量量。',
  reward:{money:1200,note:'新铺面的收银台总算能用了。'}};

/* 立绘只在角色登场时开始解码，避免启动时同时创建多个视频解码器。 */
window.PORTRAIT_VIDS=window.PORTRAIT_VIDS||{};
/* ---------- 视频立绘（Seedance 绿幕 → WebGL 抠像） ---------- */
window.PORTRAIT_VIDEO=window.PORTRAIT_VIDEO||{};
const SpriteVid=(function(){
  // 客户端用的绿幕视频已在打包时按每套动作的范围取景，同一张画布无需再放大和裁切。
  const VS='attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FS=`precision mediump float;varying vec2 uv;uniform sampler2D tex;uniform vec2 px;
  float green(vec3 c){return c.g-max(c.r,c.b);}
  float matte(vec2 u){return 1.0-smoothstep(-0.02,0.16,green(texture2D(tex,u).rgb));}
  void main(){
    vec3 rgb=texture2D(tex,uv).rgb;
    float g=green(rgb);
    float a=1.0-smoothstep(-0.02,0.16,g);
    if(g>-.08 && g<.28){
      vec2 h=vec2(px.x,0.),v=vec2(0.,px.y);
      a=a*.57+.1075*(matte(uv+h)+matte(uv-h)+matte(uv+v)+matte(uv-v));
    }
    rgb.g=mix(rgb.g,max(rgb.r,rgb.b),clamp(g*6.0,0.0,1.0));
    gl_FragColor=vec4(rgb*a,a);
  }`;
  function sh(gl,t,src){const o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);return o;}
  function mount(canvas,key,uri,poster,portrait=false){
    /* 视频下载或解码期间先显示静态立绘，WebGL 不可用时也能看见角色。 */
    const layout=portrait?'center / auto '+(key.startsWith('mojie_')?'93%':'97%'):'center bottom / contain';
    const still=poster?'url("'+poster+'") '+layout+' no-repeat':'';
    let player=null,playing=false;
    // 安卓切到后台可能回收画布。丢失时保留本句的立绘，恢复时只重建当前角色。
    function lost(event){
      event.preventDefault();
      canvas.style.background=still;
      player?.destroy();
      player=null;
    }
    function init(){
      canvas.style.background=still;
      try{player=createPlayer(canvas,key,uri);}
      catch(e){console.warn('动态立绘无法加载，保留静态立绘',e);}
      if(playing)player?.play();
    }
    canvas.addEventListener('webglcontextlost',lost);
    canvas.addEventListener('webglcontextrestored',init);
    init();
    return {
      play(){playing=true;player?.play();},
      pause(){playing=false;player?.pause();},
      destroy(){
        canvas.removeEventListener('webglcontextlost',lost);
        canvas.removeEventListener('webglcontextrestored',init);
        player?.destroy();
        player=null;
      }
    };
  }
  function createPlayer(canvas,key,uri){
    // 按实际显示尺寸和像素密度渲染，避免给小立绘逐帧处理整张 1080p 画布。
    const scale=Math.max(12,Math.min(60,Math.ceil((canvas.clientHeight||520)*(window.devicePixelRatio||1)/16)));
    const W=9*scale,H=16*scale;
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
    const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false});
    if(!gl)return softwarePortrait(canvas,key,uri);
    if(gl.isContextLost())return null;
    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const prog=gl.createProgram();
    for(const shader of [sh(gl,gl.VERTEX_SHADER,VS),sh(gl,gl.FRAGMENT_SHADER,FS)]){
      gl.attachShader(prog,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS)){gl.deleteProgram(prog);return null;}
    gl.useProgram(prog);
    const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const loc=gl.getAttribLocation(prog,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.useProgram(prog);gl.uniform1i(gl.getUniformLocation(prog,'tex'),0);
    const px=gl.getUniformLocation(prog,'px');
    return videoLoop(canvas,key,uri,v=>{
      gl.uniform2f(px,1/v.videoWidth,1/v.videoHeight);
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,v);
      gl.viewport(0,0,W,H);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    },()=>{gl.deleteBuffer(buf);gl.deleteTexture(tex);gl.deleteProgram(prog);});
  }
  function softwarePortrait(canvas,key,uri){
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(!ctx)return null;
    const w=canvas.width=Math.min(canvas.width,288),h=canvas.height=w*16/9;
    return videoLoop(canvas,key,uri,v=>{
      ctx.drawImage(v,0,0,w,h);
      const img=ctx.getImageData(0,0,w,h),d=img.data;
      for(let i=0;i<d.length;i+=4){
        const edge=Math.max(d[i],d[i+2]),green=d[i+1]-edge;
        if(green>0)d[i+1]=edge;
        const t=Math.min(1,Math.max(0,(green+5)/46));
        d[i+3]=255*(1-t*t*(3-2*t));
      }
      ctx.putImageData(img,0,0);
    });
  }
  function videoLoop(canvas,key,uri,render,release){
    let v=(window.PORTRAIT_VIDS||{})[key];
    if(!v){
      v=document.createElement('video');
      v.muted=true;v.loop=true;v.playsInline=true;v.setAttribute('playsinline','');
      v.src=uri;window.PORTRAIT_VIDS[key]=v;
    }
    v.muted=true;v.loop=true;
    const videoFrames=typeof v.requestVideoFrameCallback==='function'&&typeof v.cancelVideoFrameCallback==='function';
    let frame=null,dead=false,painted=false;
    function schedule(){
      frame=videoFrames?v.requestVideoFrameCallback(draw):requestAnimationFrame(draw);
    }
    function draw(){
      frame=null;
      if(dead||v.paused)return;
      if(v.readyState>=2){
        render(v);
        if(!painted){painted=true;canvas.style.background='';}
      }
      schedule();
    }
    const api={
      play(){
        if(dead||frame!==null)return;
        const p=v.play();
        if(p&&p.catch)p.catch(()=>{});
        schedule();
      },
      pause(){
        v.pause();
        if(frame!==null){
          if(videoFrames)v.cancelVideoFrameCallback(frame);else cancelAnimationFrame(frame);
          frame=null;
        }
      },
      destroy(){
        dead=true;api.pause();
        release?.();
      }
    };
    return api;
  }
  return {mount};
})();

const SPRITES={
  '惠晴':{default:WCAssets.url('assets/rhythm/huiqing.webp'),quiet:WCAssets.url('assets/rhythm/huiqing-quiet.webp')},
  '茶水狐':{default:WCAssets.url('assets/rhythm/teafox.webp'),sorry:WCAssets.url('assets/rhythm/teafox-sorry.webp')},
  '刘警官':{default:WCAssets.url('assets/officer-liu.webp')},
  '某菇':{default:WCAssets.url('assets/people-mogu.webp')},
  '不是阿妈':{
    cups:WCAssets.url('assets/ama-cups.webp'),
    phone:WCAssets.url('assets/ama-phone.webp'),
    default:WCAssets.url('assets/ama-relaxed.webp')
  },
  mojie:{
    default:__IMG9,
    smirk:__IMG10,
    serious:__IMG11,
    work:__IMG12,
    skirt:__IMG13,
    dress:__IMG14
  },
  wangcai:{
    default:__IMG15,
    serious:__IMG16,
    awkward:__IMG17,
    listen:WCAssets.url('assets/wangcai-listen.webp'),
    tease:WCAssets.url('assets/wangcai-tease.webp'),
    shaken:WCAssets.url('assets/wangcai-shaken.webp'),
    call:WCAssets.url('assets/wangcai-call.webp'),
    footage:WCAssets.url('assets/wangcai-footage.webp'),
    work:__IMG18
  }
};
/* 每段剧情里墨桀穿什么、什么表情 */
/* 第2天「二手1060」剧情的插图：闲鱼商品页 / 与卖家聊天 */
const PLOT_ARTS={list:__IMG19,chat:__IMG20,gramo:WCAssets.url('assets/gramo.webp'),
  tea:WCAssets.url('assets/cafe-counter.webp'),locked:WCAssets.url('assets/shop-closed.webp'),
  ledger:WCAssets.url('assets/first-ledger.webp'),broken:WCAssets.url('assets/shop_robbed.webp'),
  robbery:WCAssets.url('assets/robbery.webp'),
  fan:WCAssets.url('assets/vlog/power.webp')};
const PLOT_SPRITE={mojie2:'smirk',mojie6:'default',mojie9:'work',mojie12:'default',
  mojie15:'serious',mojie17:'serious',mojie21:'skirt',mojie24:'smirk',mojie27:'dress',mojie30:'dress'};
/* 旺财（玩家）在每段剧情里的状态 */
const PLOT_SPRITE_WC={mojie6:'work',mojie9:'work',mojie15:'serious',mojie17:'serious',mojie24:'serious'};
/* 竖版剧情背景（手机）：同一家店，无人版，9:16 */
const PLOT_CG_PORTRAIT=__IMG21;
const CHAR_AVATAR={'我':__IMG22,
  '惠晴':WCAssets.url('assets/rhythm/huiqing-face.webp'),'茶水狐':WCAssets.url('assets/rhythm/teafox-face.webp'),
  '不是阿妈':WCAssets.url('assets/ama-avatar.webp'),
  '某菇':SPRITES['某菇'].default,
  '爸爸':PLOT_ARTS.gramo,
  '墨桀':__IMG23};
const CHAR_COL={'我':'#be3873','墨桀':'#4fc4a8','韩经理':'#8a7dff','陈默':'#5b8cff','周芹':'#db639c'};
/* 剧情里主角也叫旺财，头像/颜色跟「我」共用 */
try{CHAR_AVATAR['旺财']=CHAR_AVATAR['我'];CHAR_COL['旺财']=CHAR_COL['我'];}catch(e){}
const PLOT_EVENTS={
  opening:{id:'opening',who:'我',role:'开业第一天',av:'我',col:'#ffc5db',
    shots:{2:{pose:'awkward'},3:{actor:''},5:{pose:'listen'},8:{pose:'awkward'},9:{pose:'serious'}},
    lines:[
      '红布挂在招牌的「店」字上。我踮起脚，又拽了一把。',
      '墨桀：哎，松手！你拽的是灯箱的电线！',
      '我：那你还在底下喝汽水？接我一下！',
      '我刚踩到地上，一阵风把红布吹了下来。',
      '墨桀：行，开张了。看一眼手机，钱转你了。',
      '我：八千？说好借五千的啊。',
      '墨桀：你那张开店预算我看了，连螺丝都算进去了。',
      '墨桀：我就想问问，你打算吃什么？',
      '我：是啊，吃什么？',
      '我：……笔借我一下。我给你打个借条。',
      '店里还没买信纸。我翻过一张开业传单，在背面写下「今借到墨桀捌仟元整」。'
    ],
    tip:'墨桀借给你 8,000 元。'},
  /* 零元购 & 刘警官看现场：这两场也走开场那种整屏剧情，不再用游戏底图上的弹窗 */
  robberyCase:{id:'robberyCase',who:'我',role:'店老板',av:'我',col:'#ffc5db',
    // 从旺财的视角过完第一晚。她点开回放之前，玩家也看不到监控里的事。
    artAt:[[2,'ledger'],[3,'locked'],[5,'broken'],[7,'robbery']],
    musicAt:[[0,'story'],[5,'night']],dawnAt:5,
    shots:{1:{actor:'我',pose:'default'},2:{actor:''},
           5:{actor:''},6:{actor:'我',pose:'footage'},7:{actor:''}},
    effects:{3:['shutter',240]},
    lines:[
      '我把陈默坐过的小凳子推回柜台底下。头一天当老板，还真有点舍不得关门。',
      '翻开新本子，我在第一行写下陈默的名字，前头标了个「1」。',
      '再添两个零。嗯，像家大店了。\n我把笔横在第二行，明早接着写。',
      '拉下卷帘门，拧了两圈钥匙。走出几步，我又折回来往上提了一下。',
      '纹丝不动。我这才放心回了家。',
      '第二天一早，钥匙还在兜里，我就看见了柜台底下那张小凳子。',
      '卷帘门左下角豁了个大口子。我蹲在门口，点开手机里的监控。',
      '凌晨两点十七分，画面里多了三个人影。',
      '卷帘门左下角翘起来，底下伸进来一只手。',
      '三个人钻进店里，把货连箱抱了出去。最后一个还折回来，搬走了工作台上的机器。'
    ],
    tip:'开业当晚，店里失窃。'},
  policeCaseVisit:{id:'policeCaseVisit',who:'刘警官',role:'民警 · 街坊',av:'刘',col:'#6b8cff',
    art:PLOT_ARTS.broken,
    effects:{3:['knock',480]},
    // 逐句取景，倒看也能还原同一帧。空 actor 表示只留背景，不沿用前一句的角色。
    shots:{
      0:{art:WCAssets.url('assets/aftermath.webp'),actor:''},
      1:{actor:'我',pose:'call'},2:{pose:'call'},3:{actor:''},
      5:{pose:'footage'},8:{pose:'footage'},9:{actor:''}
    },
    lines:[
      '我把进度条往回拖，又看见了昨晚的自己，正弯着腰试那把锁。',
      '我拨了 110。接线员问丢了什么，我看了一圈空货架。',
      '我：……我给您报还剩什么吧。',
      '没过多久，卷帘门响了两声。这回是有人在敲门。',
      '刘警官：报案的是你？我姓刘。门先别动，我拍两张照。',
      '我：我有监控。就是太黑了，看不清脸。',
      '刘警官：时间拍清楚就有用。街口还有个探头，我去调。',
      '刘警官：丢的配件有序列号吗？能找到几个算几个。',
      '我：有！我怕保修的时候说不清，每箱都拍过照。',
      '我蹲在门槛上，一张张往回翻。第一张是昨天刚挂好的招牌。'
    ],
    tip:'整理进货记录和序列号，等刘警官来电。'},
  police1:{id:'police1',who:'刘警官',role:'民警 · 街坊',av:'刘',col:'#6b8cff',
    shots:{2:{pose:'tease'},4:{pose:'serious'},6:{pose:'listen'}},
    lines:[
      '刚把卷帘门拉到一半，有人在底下敲了两下。',
      '刘警官：还接活吗？我家那台老电脑，开个机够我下碗面。',
      '我：连煮带吃？',
      '刘警官：吃两口吧。汤还烫。',
      '我：明天搬来，我先测下硬盘。工钱五十，换件另算。',
      '刘警官：好。对了，所里有三台也该换了，回头你给报个价。',
      '我：我留个电话给您？',
      '刘警官：有。你那一长串序列号，我手机里还存着呢。'
    ],
    tip:'刘警官想给家里修电脑，也问了所里三台办公机的报价。'},
  mojie2:{id:'mojie2',who:'墨桀',role:'死党 · 八千块的债主',av:'墨',col:'#4fc4a8',
    lines:[
      '爸那台旧电脑的电源键旁边，也贴了张纸条。「按这里开机。」',
      '接单、记账倒是挺快。一进游戏，我跑了两步，画面还在原地。',
      '闲鱼上有张 GTX 1060。卖家开价六百二。',
      '照片里连风扇叶都擦得干干净净。我点了「我要买」。',
      '卡寄到那天，我换了两台机器试。风扇倒是转，屏幕一直黑着。',
      '卖家让我查电源和主板。我把换卡能亮的视频也发了过去。',
      '等了半小时，聊天框上头的「在线」变成了「刚刚来过」。',
      '我翻出开箱录像和快递单，找平台申请了退款。'
    ],
    tip:'买二手配件，记得保留开箱和测试记录。'},
  mojie6:{id:'mojie6',who:'墨桀',role:'死党 · 八千块的债主',av:'墨',col:'#4fc4a8',
    lines:[
      '墨桀：我在门口站半天了，汽水都喝完了。',
      '我：刚在理线，没看见你。拉张凳子坐啊。',
      '墨桀：这张？上头三块主板，我坐哪块？',
      '我：等会儿，我给你腾个地儿。',
      '墨桀：你先吃面吧。再等一会儿，筷子都能立住了。'
    ],
    tip:'墨桀来店里看看。'},
  mojie12:{id:'mojie12',who:'墨桀',role:'死党 · 八千块的债主',av:'墨',col:'#4fc4a8',
    shots:{1:{pose:'listen'},3:{pose:'tease'}},
    lines:[
      '墨桀：我发小等会儿来装机。先说好，照价收。',
      '我：你都特地跑一趟了，手工费我给他免了吧？',
      '墨桀：上回我去他店里剪头发，他收了我八十。',
      '我：那我也收八十？',
      '墨桀：你这儿贴的价目表到底给谁看的？'
    ],
    tip:'墨桀介绍了一位朋友。'},
  mojie9:{id:'mojie9',who:'墨桀',role:'死党 · 八千块的债主',av:'墨',col:'#4fc4a8',
    lines:[
      '墨桀把机箱往柜台上一放，灰扑了我一脸。',
      '墨桀：我姑家的。她说开着电脑看剧，得把字幕也打开。',
      '我：风扇响成这样，开字幕都得跟着抖。',
      '墨桀：她给了我五十块清灰费，你收好了。',
      '我：怎么全是硬币？',
      '墨桀：她把我小时候那只存钱罐砸了。'
    ],
    tip:'墨桀送来了一台需要清灰的旧电脑。'},
  mojie17:{id:'mojie17',who:'墨桀',role:'死党 · 八千块的债主',av:'墨',col:'#4fc4a8',
    shots:{4:{pose:'tease'}},
    lines:[
      '墨桀拿过我手边的计算器，又按了一遍乘号。',
      '墨桀：三十台？这钱都得你先垫？',
      '我：哪敢啊。先交一台样机，等学校签了合同再说。',
      '墨桀：吓我一跳。我刚才都开始算我卡里还有多少了。',
      '我：那你接着算。算完看看够不够请我吃顿夜宵。'
    ],
    tip:'学校先看一台样机。'},
  mojie21:{id:'mojie21',who:'墨桀',role:'死党 · 八千块的债主',av:'墨',col:'#4fc4a8',
    shots:{3:{pose:'listen'}},
    lines:[
      '墨桀：街口挂了张转租的纸，电话我拍下来了。',
      '我：你进来之前先帮我把门边那箱挪一下。',
      '墨桀：往哪儿挪？',
      '我：往……算了，把电话号码发我。'
    ],
    tip:'街口有间铺子在转租。'},
  mojie24:{id:'mojie24',who:'墨桀',role:'死党 · 八千块的债主',av:'墨',col:'#4fc4a8',
    lines:[
      '墨桀：隔壁老王那张报价单，你看了没？同一款显卡，便宜好几百。',
      '我：看了。翻到背面，最底下有行小字。',
      '墨桀：拆机，翻新，店保三个月。嚯，我还以为这是打印机漏墨了。',
      '我：我这儿也卖二手。喏，新旧分两栏，保多久写旁边。',
      '墨桀：这字倒是大。在马路对面都能看清。'
    ],
    tip:'新旧配件分开报价，保修期限写清楚。'},
  mojie27:{id:'mojie27',who:'墨桀',role:'死党 · 八千块的债主',av:'墨',col:'#4fc4a8',
    shots:{1:{pose:'tease'},3:{pose:'listen'},5:{pose:'serious'}},
    lines:[
      '墨桀把一张配置单推到我面前。',
      '我：这回又是哪门亲戚？',
      '墨桀：我。排到我了吧？',
      '我：你家那台不是还能用吗？',
      '墨桀：我一进 VRChat，朋友就问我在哪儿坐飞机。风扇太吵了。',
      '我：行。就按这张单子来？',
      '墨桀：嗯。我要戴头显逛人多的房间。机箱别亮，我晚上还要睡觉。'
    ],
    tip:'墨桀给自己订了台电脑。'},
  mojie30:{id:'mojie30',who:'墨桀',role:'死党 · 八千块的债主',av:'墨',col:'#4fc4a8',
    shots:{2:{pose:'tease'},3:{actor:'墨桀'},5:{pose:'tease'},6:{actor:''}},
    lines:[
      '开店满一个月的晚上，墨桀提了两罐汽水过来。',
      '墨桀：你那块红布呢？我还想再给你揭一次。',
      '我：在你屁股底下。',
      '墨桀站起来。凳子上多了块红垫子，边儿缝得歪歪扭扭。',
      '墨桀：这回归我坐了？',
      '我：翻过来看看。',
      '垫子背面，我拿记号笔写了四个字。',
      '「墨桀专座」'
    ],
    tip:'开店满一个月了。'},
  mojie15:{id:'mojie15',who:'墨桀',role:'死党 · 八千块的债主',av:'墨',col:'#4fc4a8',
    shots:{4:{actor:''},5:{pose:'listen'},7:{pose:'tease'}},
    lines:[
      '我把刚数好的八千块推到墨桀面前。',
      '我：再数数。上回开张借你的，八千。',
      '墨桀：等一下，我找个东西。',
      '墨桀从钱包夹层里抽出一张折得方方正正的纸，沿着折痕慢慢摊开。',
      '纸上印着「旺财装机店，开业大吉」。翻到背面，是我的字。',
      '我：你还真把这张传单留着啊。',
      '墨桀：借条当然得留。喏，现在还你。',
      '我：等会儿。正面写着，凭这张传单免费清灰一次。',
      '墨桀：……那你把正面还我。'
    ],
    tip:'借墨桀的 8,000 元已经还清。'},
  legendOffer:{id:'legendOffer',who:'神秘人',role:'卖碟的客人',voiceCast:{'神秘人':'某菇'},
    shots:{2:{pose:'listen'},4:{pose:'awkward'},6:{actor:''},7:{actor:'我',pose:'listen'}},
    lines:[
      '一个纸袋滑到我手边。我从里头抽出一张薄薄的圆片，还以为是张衬纸。',
      '神秘人：你那台留声机，试过声儿没？',
      '我：还没。你这张……里面有碟吧？',
      '神秘人：你手上拿的就是。',
      '我：……哦。那里面有几首？',
      '神秘人：一首。',
      '我把圆片举到灯下，转了半圈。还真有一圈圈细纹。',
      '我把碟递还给她。她把纸袋口折了两折，收进黑斗篷里。'
    ]},
  policeBulk:{id:'policeBulk',who:'刘警官',role:'派出所',
    shots:{1:{pose:'tease'},3:{pose:'serious'}},
    lines:[
      '刘警官：旺财，我家那台电脑现在开机可快了。',
      '我：面还没下锅就好了吧？',
      '刘警官：嗯。上次说的三台办公机，所里批了。报价单还留着吗？',
      '我：留着呢。我给您找出来。'
    ]},
  chenmoPickup:{id:'chenmoPickup',who:'陈默',role:'高中同学',av:'陈',col:'#5b8cff',
    shots:{0:{actor:'陈默'},1:{pose:'listen'},3:{pose:'listen'},7:{pose:'tease'}},
    artAt:[[10,'locked']],
    lines:[
      '陈默拉了张凳子坐下，说就试一局。两分钟后，屏幕灰了。',
      '我：还卡？',
      '陈默：不卡了。这回看得可清楚了。',
      '我：看清什么了？',
      '陈默：我自己走进塔里的。',
      '他抱起机箱，走到门口又退回来。',
      '陈默：你那开业传单还有吗？给我一张。',
      '我：保修贴、传单……你还集上了？',
      '陈默：给楼下打印店的周姨。她那台电脑今天又蓝屏了。',
      '我：明早九点开门，你让她过来吧。'
    ]},
  day3end:{id:'day3end',who:'韩经理',role:'上门推销 · 配件批发',av:'韩',col:'#8a7dff',
    shots:{2:{pose:'listen'},4:{pose:'tease'},5:{actor:''}},
    lines:[
      '门外有人把半张报价单从卷帘门底下递了进来。',
      '韩经理：老板，技嘉的主板要吗？这批能给你打七折。',
      '我：谢谢啊，技嘉的件我店里不进。',
      '韩经理：您先看一眼价格，最右边那栏。',
      '我：您也看一眼，门上贴的第一行。',
      '报价单慢慢缩了回去。'
    ],
    tip:'店里不进、不卖技嘉配件。'}
};
/* 剧情、聊天和接单卡共用一套开闭。连续场景交给 end 收尾，不依赖定时器猜下一幕。 */
const Scene={
  playing:null,chain:false,chainAt:0,
  chrome(on){document.body.classList.toggle('scene-mode',!on);if(on)try{renderAll();}catch(e){}},
  begin(){this.chain=true;this.chainAt=Date.now();},
  enter(kind){this.playing=kind;this.chrome(false);coachHide();},
  exit(){this.playing=null;this.resume();},
  end(){this.chain=false;this.resume();},
  busy(){return !!this.playing||this.chain;},
  resume(){
    if(this.busy())return;
    // 被抢到重开张的长剧情自己管理幕布，场景之间不能露出店铺。
    if(!_storyChain){StoryReader.stop();storyCurtain(false);}
    if(document.body.classList.contains('scene-mode'))this.chrome(true);
  }
};
/* 剧情链幕布：整段剧情播放期间盖住游戏底页，场与场之间也不露出来 */
let _curtainWatch=0,_storyChain=false;
function storyCurtain(on){
  try{
    let el=document.getElementById('storyCurtain');
    if(on){
      if(!el){el=document.createElement('div');el.id='storyCurtain';document.body.appendChild(el);}
      el.classList.add('on');document.body.classList.add('story-curtain');
      clearInterval(_curtainWatch);
      let idle=0;
      _curtainWatch=setInterval(function(){
        try{
          const active=document.querySelector('#plotEvent,#chatPop,#storyPop,#mask.on,#diffPick,#pcDesk');
          idle=active?0:idle+2000;
          /* 8 秒都没有任何剧情层：链断了，收幕布回游戏，别把玩家困在空白页 */
          if(idle>=8000){el.classList.remove('on');document.body.classList.remove('story-curtain');clearInterval(_curtainWatch);_curtainWatch=0;}
        }catch(e){}
      },2000);
    }else{
      if(el)el.classList.remove('on');
      document.body.classList.remove('story-curtain');
      clearInterval(_curtainWatch);_curtainWatch=0;
    }
  }catch(e){}
}

/* 临时整屏剧情：破案/重开张/猫咖这些场次也用开场那种剧情，
   临时拼一个 PLOT_EVENTS 条目，播完就删；忙时重试，别丢场。 */
let _tmpPlotSeq=0;
function playTempPlot(lines,onDone,options={},tries=0){
  try{
    if(typeof playPlotEvent!=='function')return false;
    const key='__tmpStory_'+(_tmpPlotSeq++);
    PLOT_EVENTS[key]={id:key,lines:lines.slice(),...options};
    if(!playPlotEvent(key,function(){try{delete PLOT_EVENTS[key];}catch(e){} if(typeof onDone==='function')onDone();})){
      try{delete PLOT_EVENTS[key];}catch(e){}
      if(tries<20)setTimeout(()=>playTempPlot(lines,onDone,options,tries+1),900);
      return false;
    }
    return true;
  }catch(e){return false;}
}
function playPlotEvent(evId,onDone,ending=[]){
  const rawEvent=PLOT_EVENTS[evId];if(!rawEvent)return false;
  const ev=window.WCRhythm?.active?WCRhythmMemories.adapt(evId,rawEvent):rawEvent;
  if(document.getElementById('plotEvent'))return false;
  if(typeof sceneBusy==='function'&&sceneBusy('plotEvent'))return false;
  const lines=(ev.lines||[]).concat(ending);
  if(!lines.length){if(typeof onDone==='function')onDone();return true;}
  /* 竖屏背景以当前事件的专用插画为先。 */
  let baseArt=PLOT_CG_PORTRAIT;
  try{
    const _f=(state.story&&state.story.flags)||{};
    if(_f.robbery&&!_f.reopen&&evId!=='robberyCase')baseArt=WCAssets.url('assets/shop_robbed.webp');
  }catch(e){}
  if(ev.art)baseArt=ev.art;
  const valueAt=(seq,i)=>{
    let key='';
    for(const [start,value] of seq||[])if(i>=start)key=value;
    return key;
  };
  const artFor=i=>{
    if(ev.shots?.[i]?.art)return ev.shots[i].art;
    return PLOT_ARTS[valueAt(ev.artAt,i)]||baseArt;
  };
  const ov=document.createElement('div');
  ov.className='plotCg';ov.id='plotEvent';
  ov.dataset.story=ev.voiceScene||evId;
  ov.dataset.scene=evId;
  if(ev.musicAt)ov.dataset.music=valueAt(ev.musicAt,0);
  if(ev.listen)ov.dataset.listen=ev.listen;
  ov.dataset.closed=String(!!ev.closed||!!state?.story?.flags?.robbery&&!state.story.flags.reopen);
  const blossom=`<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <g fill="currentColor">
      ${[0,72,144,216,288].map(a=>'<path transform="rotate('+a+' 12 12)" d="M12 12Q5.2 5.6 10.7 1L12 3.3 13.3 1Q18.8 5.6 12 12"/>').join('')}
    </g>
    <circle cx="12" cy="12" r="1.9" fill="#ffe3a4"/>
  </svg>`;
  ov.innerHTML=`<div class="scene-stage">
    <img class="scene-art" id="galCg" alt="">
    <div class="scene-light"></div>
    <div class="scene-actor" aria-hidden="true">
      <img class="gal-sprite" id="galSprite" alt="" style="display:none">
      <canvas id="galVid" width="9" height="16" style="display:none"></canvas>
    </div>
    <div class="scene-dialog is-nar">
      <div class="scene-name" id="galName">
        <span id="galAv" aria-hidden="true"></span>
        <span id="galWho"></span>
        ${blossom}
      </div>
      <div id="galText"><span></span></div>
      <div class="scene-foot">
        <button id="galPrev" type="button" aria-label="上一句">
          <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <path d="M7.4 3.8 3 8.2l4.4 4.4M3 8.2h8.1c3.7 0 5.9 2.7 5.9 6.9"/>
          </svg>回看</button>
        <span class="scene-floret" aria-hidden="true">${blossom}</span>
        <button id="galHint" type="button"></button>
      </div>
    </div></div>`;
  const scene=ov.querySelector('.scene-stage'),box=ov.querySelector('.scene-dialog');
  const cg=ov.querySelector('#galCg'),prev=ov.querySelector('#galPrev');
  cg.src=artFor(0);
  document.body.appendChild(ov);Scene.enter('plot');
  try{ if(!_storyChain)storyCurtain(true); }catch(e){}
  requestAnimationFrame(()=>ov.classList.add('on'));
  const first=ev.startAt??0;
  const mark=window.WCRhythm?.bookmark?.(),offset=ev.rhOffset||0;
  const saved=mark?.line-offset;
  const initial=Number.isInteger(saved)&&saved>=first&&saved<lines.length?saved:first;
  let filmAttempted=false;
  let closed=false,idx=0,typing=false,full='',timer=0;
  let soundTimer=0,sound='',furthest=-1;
  function stopLineSound(){
    clearTimeout(soundTimer);
    if(sound)SFX.stop(sound);
    sound='';
  }
  const avEl=ov.querySelector('#galAv'),whoEl=ov.querySelector('#galWho'),
        textEl=ov.querySelector('#galText'),hint=ov.querySelector('#galHint');
  const words=textEl.firstElementChild;
  const close=()=>{if(closed)return;closed=true;clearTimeout(timer);
    reader.close();
    stopLineSound();
    if(vidPlayer){try{vidPlayer.destroy();}catch(e){}vidPlayer=null;}
    ov.style.opacity='0';
    setTimeout(()=>{
      ov.remove();
      Scene.exit();
      if(typeof onDone==='function')onDone();
    },260);
  };
  const parse=raw=>{
    if(ev.speaker)return {who:ev.speaker,voice:ev.speaker,txt:raw};
    const prefix=raw.match(/^([^：]{1,5})：/);
    const voice=prefix?.[1]||null;
    // 纸条是爸爸的画外音，保留留声机插画，不挂角色名和头像。
    const who=voice==='旁白'||voice==='父亲的便笺'?null:voice;
    return{who,voice:ev.voiceCast?.[voice]||voice,txt:prefix?raw.slice(prefix[0].length):raw};
  };
  const spriteEl=ov.querySelector('#galSprite');
  try{if(!reducedMotion()&&window.Live2Dish&&spriteEl){Live2Dish.attach(spriteEl);spriteEl.classList.add('l2d-on');}}catch(e){}
  const vidEl=ov.querySelector('#galVid');
  let vidPlayer=null,vidKey='';
  const portraitFor=(who,poseOverride)=>{
    let src=null,key='',actor='',pose='';
    if(who==='墨桀'){
      pose=poseOverride||PLOT_SPRITE[evId]||'default';
      if(evId==='mojie2'&&!state.story.flags.gpuWon)pose='serious';
      actor='mojie';key='mojie_'+pose;src=SPRITES.mojie[pose];
    }else if(who==='我'||who==='旺财'){
      const f=state?.story?.flags;
      // 退款到账时她还在后怕。没退成的分支里，她在记序列号。
      const refundPose=evId==='mojie2'?(window.WCRhythm?.active||f?.gpuWon?'shaken':'serious'):'';
      pose=poseOverride||refundPose||PLOT_SPRITE_WC[evId]||(f?.robbery&&!f.reopen?'serious':'default');
      actor='wangcai';key='wangcai_'+pose;src=SPRITES.wangcai[pose];
    }else if(who==='不是阿妈'){
      actor='ama';pose=poseOverride||'default';src=SPRITES[who][pose];
    }else if(who==='某菇'){
      actor='mogu';src=SPRITES[who].default;
    }else if(who==='惠晴'||who==='茶水狐'){
      actor=who==='惠晴'?'huiqing':'teafox';pose=poseOverride||'default';
      src=SPRITES[who][pose]||SPRITES[who].default;
    }else if(who==='陈默'||who==='周芹'||who==='刘警官'){
      actor=who==='陈默'?'chenmo':who==='周芹'?'zhouqin':'officer';
      src=SPRITES[who]?.default;
    }
    return {actor,pose,src,key};
  };
  // 同一镜头的旁白保留角色和道具。插画切换或指定空镜后，回看也不会串回上一位说话人。
  const frames=[],preload=new Set();
  for(let n=0;n<lines.length;n++){
    const line=parse(lines[n]),art=artFor(n),shot=ev.shots?.[n],prev=frames[n-1];
    const hold=!line.who&&prev?.art===art;
    const actor=shot?.actor??line.who??(hold?prev.actor:'');
    const pose=shot?.pose??(hold&&actor===prev.actor?prev.pose:undefined);
    frames.push({line,art,actor,pose});
    preload.add(art);
    preload.add(portraitFor(actor,pose).src);
  }
  for(const src of preload)if(src){const im=new Image();im.src=src;im.decode?.().catch(()=>{});}
  const showSprite=(who,poseOverride)=>{
    const {actor,pose,src,key}=portraitFor(who,poseOverride);
    if(scene.dataset.actor!==actor||scene.dataset.pose!==pose){
      scene.dataset.actor=src?actor:'';
      scene.dataset.pose=pose;
      window.WCScenePortrait?.(spriteEl,actor,pose);
    }
    scene.classList.toggle('portrait',!!src);
    const uri=key&&window.PORTRAIT_VIDEO?.[key];
    if(uri&&!reducedMotion()){
      spriteEl.style.display='none';
      vidEl.style.display='';
      if(vidKey!==key){
        if(vidPlayer)vidPlayer.destroy();
        vidKey=key;
        vidPlayer=SpriteVid.mount(vidEl,key,uri,src,true);
      }
      if(vidPlayer)vidPlayer.play();
      return;
    }
    vidEl.style.display='none';
    if(vidPlayer)vidPlayer.pause();
    if(src&&spriteEl.getAttribute('src')!==src)spriteEl.src=src;
    spriteEl.style.display=src?'':'none';
    spriteEl.classList.toggle('show',!!src);
  };
  function setSpeaker(who,speaker,pose){
    // 旁白沿用前一个出场角色，专用的整屏插画保留原来的取景。
    showSprite(who,pose);
    box.classList.toggle('is-nar',!speaker);
    const label=speaker==='我'?'旺财':speaker||'';
    if(whoEl.textContent===label&&avEl.dataset.pose===scene.dataset.pose)return;
    avEl.dataset.pose=scene.dataset.pose;
    avEl.classList.toggle('is-wangcai',label==='旺财');
    avEl.classList.toggle('is-ama',label==='不是阿妈');
    avEl.classList.toggle('is-mogu',label==='某菇');
    whoEl.textContent=label;
    avEl.textContent='';
    if(!speaker)return;
    const av=label==='旺财'?SPRITES.wangcai[scene.dataset.pose]||SPRITES.wangcai.default:
      CHAR_AVATAR[speaker]||window.CHAT_ACTORS?.[speaker]?.av;
    if(av){
      const im=new Image();
      im.src=av;im.alt='';
      avEl.appendChild(im);
    }else avEl.textContent=speaker.slice(-1);
  }
  const moreBelow=()=>textEl.scrollHeight-textEl.scrollTop-textEl.clientHeight>3;
  function updateHint(){
    const action=StoryReader.enabled?'暂停':typing?'全文':moreBelow()?'翻页':idx>=lines.length?'结束':'继续';
    hint.textContent=action;
    hint.setAttribute('aria-label',action==='全文'?'轻触显示全文':'轻触'+action);
  }
  const reader=StoryReader.attach(ov,ov,advance,updateHint);
  const view=document.createElement('button');
  view.id='galView';view.textContent='看图';view.hidden=true;
  view.onclick=e=>{
    e.stopPropagation();
    if(closed||view.hidden)return;
    StoryReader.stop();
    ov.classList.add('view-art');
  };
  ov.appendChild(view);
  mark?.bind(ov,finish=>{
    // 只做与正常关场相同的清理，不执行推进剧情或结算的回调。
    onDone=()=>{
      if(evId.startsWith('__tmpStory_'))delete PLOT_EVENTS[evId];
      finish();
    };
    close();
  });
  function lineReady(wasTyped){
    updateHint();
    // 超长对白按可见页依次读完，一次只前进一页。
    const pages=Math.max(1,Math.ceil(textEl.scrollHeight/Math.max(1,textEl.clientHeight)));
    reader.wait(full,wasTyped,pages);
  }
  /* 较短的双行对白优先在句号或分句处换行。打字过程中只排一次，避免文字来回跳。 */
  function wrapDialogue(raw){
    if(raw.includes('\n')||raw.length<10)return raw;
    const style=getComputedStyle(textEl);
    const columns=Math.floor(textEl.clientWidth/(parseFloat(style.fontSize)+(parseFloat(style.letterSpacing)||0)));
    if(raw.length<=columns||raw.length>columns*2)return raw;
    let at=-1,best=Infinity;
    for(let i=Math.max(4,raw.length-columns);i<=Math.min(raw.length-4,columns);i++){
      const ch=raw[i-1];
      if(!'。！？，；、…'.includes(ch)||'。！？，；、…”」）'.includes(raw[i]))continue;
      const score=Math.abs(i-raw.length/2)+('。！？'.includes(ch)?0:columns);
      if(score<best){at=i;best=score;}
    }
    return at<0?raw:raw.slice(0,at)+'\n'+raw.slice(at);
  }
  function displayLine(number,instant=false){
    clearTimeout(timer);
    if(closed||number<0||number>=lines.length)return;
    mark?.at(number+offset);
    stopLineSound();
    if(!filmAttempted&&number===ev.filmAt&&!instant&&(!reducedMotion()||ev.filmOnly)){
      filmAttempted=true;
      reader.reset();
      if(window.WCEncore?.play(ov,{
        finish:close,only:!!ev.filmOnly,
        // 若设备中途解码失败，只补上尚未读完的台词。
        fallback:time=>time>=7.55?close():displayLine(number+(time>=4.65?1:0))
      })){
        ev.onFilm?.();
        return;
      }
    }
    // 只在从锁好的门读到次日清晨时叠化。回翻、续读和快进直接落在目标画面。
    scene.querySelector('.scene-dusk')?.remove();
    if(number===ev.dawnAt&&idx===number&&!instant&&!reducedMotion()){
      const dusk=document.createElement('div');
      dusk.className='scene-dusk is-locked';
      dusk.setAttribute('aria-hidden','true');
      const previous=cg.cloneNode(false);
      previous.removeAttribute('id');
      dusk.appendChild(previous);
      dusk.onanimationend=e=>{if(e.target===dusk)dusk.remove();};
      cg.after(dusk);
    }
    idx=number+1;
    const {line,art,actor,pose}=frames[number];
    if(cg.getAttribute('src')!==art)cg.src=art;
    const photo=art===PLOT_ARTS.ledger?'ledger':art===PLOT_ARTS.robbery?'robbery':WCPeople.gallery.get(art);
    if(photo!==scene.dataset.photo){
      if(photo==='curtain'||photo==='teaRide')scene.style.setProperty('--wings','url("'+art+'")');
      else scene.style.removeProperty('--wings');
    }
    scene.dataset.photo=photo||'';
    scene.classList.toggle('is-photo',!!photo||WCScreening.episodes.some(ep=>ep.cover===art));
    view.hidden=!scene.classList.contains('is-photo');
    const gramophone=art===PLOT_ARTS.gramo;
    scene.classList.toggle('is-insert',art===PLOT_ARTS.chat||art===PLOT_ARTS.list||!!ev.inserts?.includes(art));
    scene.classList.toggle('is-tea',art===PLOT_ARTS.tea);
    scene.classList.toggle('is-gramo',gramophone);
    scene.classList.toggle('is-locked',art===PLOT_ARTS.locked);
    if(ev.voiceScene==='videoIntro')WCVideoPost.showFan(scene,art===PLOT_ARTS.fan);
    if(ev.musicAt){
      ov.dataset.music=valueAt(ev.musicAt,number);
      WCAudio.checkScene();
    }
    setSpeaker(actor,line.who,pose);
    const scope=ev.voiceKey||'plot:'+(ev.voiceScene||evId);
    reader.speak(window.WCRhythm?.active?WCRhythmBook.voice(scope,line.voice,line.txt):scope,line.voice,line.txt);
    prev.disabled=number===first;
    full=wrapDialogue(line.txt);
    textEl.dataset.line=full;
    words.textContent='';
    textEl.scrollTop=0;
    typing=!instant&&!reducedMotion();
    // 按经过的时间推进打字，遇到解码或绘制占用一帧时一次补齐多个字。
    let shown=typing?0:full.length,next=performance.now();
    const tick=()=>{
      if(closed)return;
      const now=performance.now();
      while(shown<full.length&&next<=now){
        const ch=full.charAt(shown++);
        next+='，、；：'.includes(ch)?135:'。！？…'.includes(ch)?260:ch==='—'?190:ch==='\n'?0:52;
      }
      words.textContent=full.slice(0,shown);
      if(shown>=full.length){
        const wasTyped=typing;
        typing=false;
        lineReady(wasTyped);
        return;
      }
      timer=setTimeout(tick,Math.max(1,next-now));
    };
    tick();
    updateHint();
    // 声音跟随镜头里的动作。快进、回看和离开页面时不补播。
    const cue=ev.effects?.[number];
    if(cue&&!instant&&number>furthest){
      const [name,wait]=cue;
      soundTimer=setTimeout(()=>{
        if(closed||!ov.isConnected||idx!==number+1||document.hidden)return;
        sound=name;SFX[name]();
      },wait);
    }
    furthest=Math.max(furthest,number);
  }
  prev.onclick=e=>{
    e.stopPropagation();
    if(ov.classList.contains('in-film'))return;
    StoryReader.stop();
    if(idx>first+1)displayLine(idx-2,true);
  };
  textEl.onscroll=updateHint;
  function advance(){
    if(closed||ov.classList.contains('in-film'))return;
    if(typing){
      clearTimeout(timer);
      typing=false;words.textContent=full;
      lineReady(false);
    }else if(moreBelow()){
      const h=parseFloat(getComputedStyle(textEl).lineHeight);
      textEl.scrollTop+=Math.max(1,Math.floor((textEl.clientHeight+1)/h))*h;
      lineReady(false);
    }else if(idx>=lines.length){
      close();
    }else{
      displayLine(idx);
    }
  }
  ov.onclick=()=>{
    if(ov.classList.contains('in-film'))return;
    if(ov.classList.contains('view-art')){ov.classList.remove('view-art');return;}
    if(!StoryReader.stop())advance();
  };
  displayLine(initial);
  return true;
}

/* 重开时实际经历这次退货，结尾由保存在存档中的仲裁结果决定。 */
PLOT_EVENTS.mojie2.artAt=[[2,'list'],[5,'chat'],[7,'cg']];
/* 把待播对白同扣款、换天一起存档。只有读到结尾才标记为已看。 */
const DAY_VISITS={5:'day3end',6:'mojie6',9:'mojie9',12:'mojie12',17:'mojie17',21:'mojie21',24:'mojie24',27:'mojie27',30:'mojie30'};
const SIDE_VISITS=['mojie15','police1','policeBulk','legendOffer'];
function visitFlag(id){return id==='day3end'?id:'plot_'+id;}
function queueVisit(id){
  const f=state.story.flags;
  if(!id||f[visitFlag(id)])return;
  if(!Array.isArray(f.pendingVisits))f.pendingVisits=[];
  if(!f.pendingVisits.includes(id))f.pendingVisits.push(id);
}
function pendingVisit(){
  const f=state.story.flags;
  return Array.isArray(f.pendingVisits)&&f.pendingVisits.find(id=>
    (SIDE_VISITS.includes(id)||Object.values(DAY_VISITS).includes(id))&&!f[visitFlag(id)]);
}
function playVisit(id){
  const owner=state;
  return playPlotEvent(id,()=>{
    if(owner!==state)return;
    const f=state.story.flags;
    f[visitFlag(id)]=true;
    f.pendingVisits=f.pendingVisits.filter(x=>x!==id);
    if(!f.pendingVisits.length)delete f.pendingVisits;
    window.__GRAMO?.finishVisit(id);
    save();
    maybeStoryPopup();
  });
}

/* 可提前还款。重开后的第 15 天起，现金足够时自动还款。 */
const DEBT_AMOUNT=8000, DEBT_DUE_DAY=15;
function debtPaid(){
  try{return !!(state&&state.story&&state.story.flags&&state.story.flags.repaid);}catch(e){return true;}
}
function updateDebtUI(){
  const el=document.getElementById('debtTxt');if(!el)return;
  if(!state||debtPaid()||state.over){el.style.display='none';return;}
  el.style.display='';
  el.innerHTML='欠墨桀<b>¥8,000</b><span style="opacity:.6;font-size:10px;margin-left:4px">还钱</span>';
  el.style.cursor='pointer';
}
function settleDebt(){
  if(!state||state.over||debtPaid()||!(state.cash>=DEBT_AMOUNT))return false;
  WCEconomy.post(state,-DEBT_AMOUNT);
  state.story.flags.repaid=true;
  queueVisit('mojie15');
  return true;
}
function repayDebt(){
  if(!state||debtPaid()){toast('这笔钱已经还过了');return;}
  if((state.cash||0)<DEBT_AMOUNT){toast('现金不够，攒够 ¥8,000 再来还');return;}
  const owner=state;
  const caution=WCEconomy.readyToRepay(state,DEBT_AMOUNT)?'':'<br>还完可能不够进货或付账，确定现在还吗？';
  modal('还钱给墨桀','现在还给墨桀 <b>¥8,000</b> 吗？<br>现金 '+money(state.cash)+' → '+money(state.cash-DEBT_AMOUNT)+caution,()=>{
    if(owner!==state||!settleDebt())return;
    save();renderAll();
  });
}
function debtDue(){
  if(gday()<DEBT_DUE_DAY||!WCEconomy.readyToRepay(state,DEBT_AMOUNT)||!settleDebt())return false;
  state.story.flags.debtDone=true;
  return true;
}

const CHAPTERS=[
  {id:1,name:'开张',end:7,tail:'好几张新工单上，留的都是熟人的电话。'},
  {id:2,name:'修修补补',end:12,tail:'工具箱里多了一支笔，专门在胶带上写故障。'},
  {id:3,name:'门面',end:18,tail:'门口又来了位客人，先探进来半个身子，问能不能修电脑。'}
];
function chapterBanner(){
  for(const c of CHAPTERS){
    const flag='ch'+c.id+'end';
    if(gday()>c.end&&!state.story.flags[flag]){
      state.story.flags[flag]=true;save();
      const next=CHAPTERS.find(x=>x.id===c.id+1);
      const number=['','一','二','三'];
      const sub=next?`第${number[next.id]}章 · ${next.name}`:'第三章完 · 店里照常营业';
      return `<div class="chat"><div class="h">
        <div class="av" style="background:linear-gradient(180deg,#f286a6,#9c2358);color:#50213f">章</div>
        <div><div class="who">第${number[c.id]}章 · ${c.name}</div><div class="role">已完成</div></div></div>
        <div class="line">${c.tail}</div>
        <div class="tip">${sub}</div></div>`;
    }
  }
  return '';
}
/* 支线工单不占主线排期，公用接单卡、回执与故事存档。 */
const SEVEN_STORY={
  id:'g5',who:'某菇',role:'7co 的歌迷',av:'菇',col:'#b73775',
  lines:[
    '这台机器，昨晚遭了雷劫。',
    '……好吧。楼里跳闸了。',
    '硬盘里有张演唱会的合影。别的都能不要，那张得留着。'
  ],
  tip:'接单当天修好。保留原来的硬盘，先检查处理器和供电。',
  job:{cat:'办公机',tier:0,name:'维修单 · 某菇的旧电脑',
    sw:'恢复开机，保留原盘',level:'m',target:{ts:0,cs:2000,ram:8},
    partBudget:350,labor:80,extra:['接单当天交付','保留客户的原硬盘'],
    repair:{fault:'cpu',clues:[
      '风扇转、屏幕不亮，主板连续短鸣',
      '机箱里积了灰，处理器的触点有烧灼痕迹',
      '上周楼里跳闸，来电以后再也没开过机'
    ]}},
  after:'就是这张！最后一排，斗篷还在滴水的那个……咳。那是我的分身。',
  reward:{note:'某菇把电话号码写在名片背面。去「生活」找她，可以买唱片和手办。'}
};
function storyDef(id){
  if(id==='g5')return SEVEN_STORY;
  return STORY.find(s=>s&&s.id===id)||null;
}
function isReopeningDay(day=state.day){
  const f=state.story?.flags;
  return !!f?.reopen && day===f.reopenDay;
}
function isChenmoUpgrade(j){
  return !!j&&(j.id==='CG1'||j.storyId==='c3d1'||j.storyId==='c1d2');
}
function openingOrder(){
  const upgrade=isReopeningDay();
  if(state.day!==1&&!upgrade)return null;
  return state.jobs.find(j=>(j.status==='open'||j.status==='taken')&&
    (upgrade?isChenmoUpgrade(j):j.storyId==='c1d1'));
}
/* 旧版在重开当天提前发了普通单。次日按原状态和剩余交期归还，保留各单的工作台。 */
function deferEarlyOrders(){
  if(!isReopeningDay()||state.story.done.c3d1)return;
  const upgrade=openingOrder();
  if(upgrade){
    upgrade.deadline=null;upgrade.dueDay=null;
    state.story.done.c1d1=true;
    state.story.done.c1d2=1;
  }
  const later=state.jobs.filter(j=>!isChenmoUpgrade(j)&&(j.status==='open'||j.status==='taken'));
  if(!later.length)return;
  state.afterChenmo={jobs:later,overflow:state.overflowJobs||0};
  if(later.some(j=>j.id===state.activeId)){
    state.afterChenmo.activeId=state.activeId;
    state.activeId=upgrade?.status==='taken'?upgrade.id:null;
    build=state.benches[state.activeId]||newBuild();state.panel='jobs';
  }
  state.overflowJobs=0;
  state.jobs=state.jobs.filter(j=>!later.includes(j));
  state.dayTotal=Math.max(state.jobs.length,state.dayTotal-later.length);
}
/* 早期存档可能直接打烊，少了首单旧机。只在客户档案缺失时按首日教学清单恢复。 */
function chenmoStarterPC(){
  const b=partsToBuild(['mb','cpu','cooler','ram','disk','psu','case'].map(cat=>({cat,part:tutPick(cat)})));
  b.paste=true;
  return b;
}
function storyToday(){
  const f=(state.story&&state.story.flags)||{};
  /* 零元购这条线：第 2 天没抢之前、抢完到重开张之前，都别显示当天的剧情卡
     （以前第 2 天会先把陈默「加张卡」那张旧卡摆在工单页顶上） */
  if(state.day===2&&!f.robbery)return null;
  if(f.robbery&&!f.reopen)return null;
  /* 重开张后会补发早期剧情单。工单页和接单卡必须读同一位顾客，不能用绝对日历查表。 */
  const jobs=(state.jobs||[]).filter(j=>j.story&&(j.status==='taken'||j.status==='open')&&storyDef(j.storyId));
  const current=jobs.find(j=>j.id===state.activeId)||jobs.find(j=>j.bornDay===state.day)||jobs[0];
  return current?storyDef(current.storyId):null;
}
// 留声机支线由来访事件发单，不走主章节的奖励与回放表。
function storyOrder(j){
  // 剧情来信由玩家选完方案才生成工单。普通回头客仍按日常工单处理。
  return !!j&&(!!j.story||j.id==='PL1'||j.id==='PL2'||(!!j.visit&&j.visit!=='regular'));
}
function requiredStoryOrder(j){
  return storyOrder(j)&&!j.visit;
}
function unseenStoryJob(){
  const seen=state.story?.seen||{};
  return state.jobs.find(j=>j.story&&(j.status==='open'||j.status==='taken'&&j.autoStory)&&
    !seen[j.storyId]&&storyDef(j.storyId));
}
function buildStoryJob(s){
  const j=Object.assign({id:'S'+s.day,story:true,atCost:true,storyId:s.id,client:s.who,status:'open',
    ultra:false,gpuPref:null,tight:false,newOnly:false,extra:[]},s.job);
  j.carry=s.carry||null;j.minMhz=j.minMhz||0;
  if(j.solidMin&&j.solidMin>=j.diskMin)delete j.diskMin;
  /* 剧情单给 3 天交期，别让新手一上来就超时 */
  j.deadline=3;j.dueDay=s.day+2;j.bornDay=s.day;
  if(j.storyId==='c2d1'||j.storyId==='c2d2')WCReturnJobs.prepareRepair(j,state);
  WCEconomy.storyTerms(j);
  return j;
}
function chatHTML(s){
  /* 工单页的剧情卡：特殊 NPC（陈默/周芹/墨桀/我）有头像就用头像，没有才退回文字色块 */
  let av='';try{av=(typeof CHAR_AVATAR!=='undefined'&&CHAR_AVATAR[s.who])||'';}catch(e){}
  return `<div class="chat"><div class="h">
    <div class="av${av?' ph':''}" style="${av?'':'background:'+(s.col||'#5b8cff')}">${av?`<img src="${av}" alt="${s.who||''}">`:(s.av||s.who[0])}</div>
    <div><div class="who">${s.who}</div><div class="role">${s.role||'剧情客户'}</div></div></div>
    ${(s.lines||[]).map(t=>`<div class="line">${t}</div>`).join('')}</div>`;
}

/* ================= 任务 ================= */
const SPEC={
'办公机':[
 {cpu:c=>c.s==='LGA1150'&&c.ig===1,mb:b=>b.s==='LGA1150'&&b.m==='DDR3',ram:r=>r.m==='DDR3'&&r.cap<=8,psu:p=>p.w>=300,case:k=>k.ff.includes('MATX'),disk:d=>d.kind==='sata'&&d.cap<=480},
 {cpu:c=>c.s==='LGA1200'&&c.ig===1,mb:b=>b.s==='LGA1200'&&b.m==='DDR4',ram:r=>r.m==='DDR4'&&r.cap<=8,psu:p=>p.w>=400,case:k=>k.ff.includes('MATX'),disk:d=>d.kind==='m2'&&d.cap<=512},
 {cpu:c=>c.s==='LGA1700'&&c.ig===1,mb:b=>b.s==='LGA1700'&&b.m==='DDR4',ram:r=>r.m==='DDR4'&&r.cap<=16,psu:p=>p.w>=450,case:k=>k.ff.includes('MATX'),disk:d=>d.kind==='m2'&&d.cap<=1000,gpu:g=>g.ts<=2000}],
'游戏机':[
 {cpu:c=>c.s==='AM4'&&c.cs>=11000,mb:b=>b.s==='AM4'&&b.m==='DDR4',ram:r=>r.m==='DDR4'&&r.cap>=8&&r.cap<=16,psu:p=>p.w>=650,case:k=>k.ff.includes('ATX')&&k.mg>=380,disk:d=>d.kind==='m2'&&d.cap>=1000,gpu:g=>g.ts>=8500&&g.ts<=9500},
 {cpu:c=>c.s==='LGA1700'&&c.cs>=24000,mb:b=>b.s==='LGA1700'&&b.m==='DDR5',ram:r=>r.m==='DDR5'&&r.cap>=16,psu:p=>p.w>=850,case:k=>k.ff.includes('ATX')&&k.mg>=380,disk:d=>d.kind==='m2'&&d.cap>=1000,gpu:g=>g.ts>=17000&&g.ts<=18500},
 {cpu:c=>c.s==='AM5'&&c.cs>=18000,mb:b=>b.s==='AM5'&&b.m==='DDR5',ram:r=>r.m==='DDR5'&&r.cap>=16,psu:p=>p.w>=1000,case:k=>k.ff.includes('ATX')&&k.mg>=380,disk:d=>d.kind==='m2'&&d.cap>=2000,gpu:g=>g.ts>=26000&&g.ts<=29000}],
'工作机':[
 {cpu:c=>c.s==='SP3',mb:b=>b.s==='SP3',ram:r=>r.m==='DDR4'&&r.cap>=32,psu:p=>p.w>=1000,case:k=>k.bay>=8,disk:d=>d.kind==='m2'&&d.cap>=1000},
 {cpu:c=>c.s==='SP5',mb:b=>b.s==='SP5',ram:r=>r.m==='DDR5'&&r.cap>=32,psu:p=>p.w>=1500,case:k=>k.bay>=6,disk:d=>d.kind==='m2'&&d.cap>=2000,gpu:g=>g.ts>=30000,gpu2:true},
 {cpu:c=>c.s==='AM4'&&c.cs>=11000,mb:b=>b.s==='AM4'&&b.m==='DDR4',ram:r=>r.m==='DDR4'&&r.cap>=16,psu:p=>p.w>=650,case:k=>k.bay>=8,disk:d=>d.kind==='hdd'&&d.cap>=8000}]};
/* 职业与工单用途一起确定，姓名单独抽取。 */
const CLIENT_NAMES=['王建国','李秀兰','张伟','刘敏','陈静','杨帆','赵磊','黄晓燕','周涛','吴倩',
'徐鹏','孙丽娟','胡军','朱文博','高翔','林晓东','何雨桐','郭强','马晓峰','罗静怡',
'梁文杰','宋佳','郑海涛','谢楠','韩雪','唐志强','冯磊','于洋','董秀英','萧然',
'程立','曹阳','袁媛','邓超','许静','傅明','沈佳琪','曾勇','彭涛','吕文',
'苏晴','卢俊','蒋雯','蔡旭','贾斌','丁宁','魏东','薛梅'];
function pickTier(rand,cat){
  const w={'办公机':[0.55,0.33,0.12],'游戏机':[0.46,0.34,0.20],'工作机':[0.42,0.33,0.25]}[cat];
  const r=rand();let acc=0;for(let i=0;i<3;i++){acc+=w[i];if(r<acc)return i;}return 0;
}
function pickGpuPref(rand,cat,tier){
  if(cat==='游戏机'){const r=rand();if(r<0.45)return null;if(r<0.80)return 'nvidia';return 'amd';}
  if(cat==='工作机'&&tier===1)return rand()<0.7?'nvidia':null;return null;
}
const brandOK=(g,pref)=>!pref||(pref==='nvidia'?isNVIDIA(g):isAMD(g));
const prefName=p=>p==='nvidia'?'NVIDIA':p==='amd'?'AMD':null;
function pickCheap(arr,pred,usedOK){const pool=arr.filter(x=>pred(x)&&(usedOK||x.p!=null));if(!pool.length)return null;
  return pool.reduce((a,b)=>cheapest(a)<=cheapest(b)?a:b);}
/* 今天该出哪张剧情单：
   重开张之前按天数走；重开张之后按「还没上过的剧情，最小天数优先」一天一场补。
   被抢那半个月现在整段跳过，不这样做第 5~16 天的剧情单就永远轮不到了。 */
function storyPick(day){
  const st=(state&&state.story)||null;
  const f=(st&&st.flags)||{};
  if(!f.reopen){
    /* 被抢之后、重开张之前店是关着的：第 2 天不能再冒出陈默加显卡的剧情单，
       这些没上过的剧情单留到重开张之后由下面的补发逻辑一场一场补。 */
    if(f.robbery)return null;
    return STORY[day]||null;
  }
  const done=(st&&st.done)||{};
  const busy={};
  (state.jobs||[]).forEach(function(x){ if(x&&x.storyId)busy[x.storyId]=1; });
  const list=[];
  Object.keys(STORY).forEach(function(k){ if(STORY[k])list.push(STORY[k]); });
  list.sort(function(a,b){ return a.day-b.day; });
  for(let i=0;i<list.length;i++){
    const s=list[i];
    if(done[s.id]||busy[s.id])continue;
    return s;
  }
  return null;
}
function makeJobs(dateStr,day){
  /* 被抢之后、重开张之前店是关着的：不派单，玩家只等案子和重开张 */
  const _f=(state&&state.story&&state.story.flags)||{};
  if((_f.robbery&&!_f.reopen)||isReopeningDay(day))return [];
  /* 第 2 天一开始就是零元购：先别派单，免得工单列表先冒出 3 单 */
  if(day===2&&!_f.robbery)return [];
  const rand=rngFrom(hash(dateStr+'#'+day+'#'+((state&&state.seed)||0))),jobs=[];
  const s=storyPick(day);
  if(s&&!(state.story&&state.story.done[s.id])){
    const jb=buildStoryJob(s);
    /* 补发的剧情单（原来的天数已经跳过了）交期要从今天算，否则一出生就过期 */
    jb.bornDay=day;jb.dueDay=day+2;
    jobs.push(jb);
  }
  /* 第 1 天只有老同学这一单：店刚开张，街坊还不知道这儿有家装机店 */
  if(day===1)return jobs;
  if(state.afterChenmo){
    const held=state.afterChenmo;
    state.overflowJobs=held.overflow;
    for(const order of held.jobs){
      if(order.dueDay!=null)order.dueDay++;
      if(order.bornDay!=null)order.bornDay++;
    }
    return held.jobs.concat(jobs.filter(j=>!held.jobs.some(o=>o.storyId===j.storyId)));
  }
  const d=WCEconomy.operatingDay(state,day);
  const base=repUnlocked()?Math.max(2,repOrderCount(rand)):3+(rand()<.35?1:0);
  const n=base+WCVideoPost.orderBonus(state.fans);
  const _playerCap=5;
  /* 批量单：口碑起来了 + B站有人看，才会有公司/学校成批下单 */
  try{
    const _repNow=(state.rep&&state.rep.score)||3;
    const _fanNow=state.fans||0;
    const _bulkP=_repNow<4.2?0:Math.min(0.10,0.02+(_repNow-4.2)*0.03);
    if(d>=15&&_fanNow>=3000&&_bulkP>0&&rand()<_bulkP){
      const qty=6+Math.floor(rand()*5);          /* 6~10 台 */
      const unitCost=Math.max(1200,Math.round(900+rand()*900));
      jobs.push({id:'B'+day+'-'+qty,dailyOffer:true,cat:'办公机',tier:0,baseCost:unitCost,
        name:'批量单 · '+(qty)+' 台办公机',
        client:['城东的物流公司','街口的会计事务所','一所职高','社区活动中心'][Math.floor(rand()*4)],
        clientRole:'单位采购',sw:'Office',swList:'Office',level:'m',
        target:{ts:0,cs:0,ram:8},newOnly:false,tight:false,ultra:false,gpuPref:null,
        extra:['一次性 '+qty+' 台，件你负责采买','按台数结算件费，价差归你',
               '不设交期'],
        status:'open',deadline:null,dueDay:null,bornDay:day,   /* 批量单不设交期 */
        hideScore:true,minMhz:0,assembly:true,grade:'low',
        ...WCEconomy.bulkTerms(unitCost,qty)});
    }
  }catch(e){}

  const _realN=Math.min(n,_playerCap);
  state.overflowJobs=n-_realN;
  jobs.push(...WCEconomy.regular(state,day,_realN,rand));
  return jobs;
}


/* 播放和音量由 audio.js 统一管理。游戏只负责触发已完成的动作。 */
const SFX=WCAudio.fx;
const VOL=WCAudio.levels;
// 旧表部分型号记录的是全部 PCI/PCIe 槽位。装机只计可装显卡的长槽，游戏最多支持两张。
const SINGLE_GPU_BOARDS=new Set([
  '华硕 P8H61-M LX','微星 H61M-P31','华南 B75','华硕 P8B75-M',
  '华擎 B75M-DGS','精粤 H81M-H','华硕 H81M-K','微星 H81M-P33',
  '精粤 H97M-VH PLUS','华硕 H97M-E','精粤 B85M-VDH','微星 B85M-E45',
  '华硕 B85M-G','铭瑄 MS-H110M 全固版','七彩虹 C.H110M-K 全固态版 V20','铭瑄 MS-B150M Combo',
  '七彩虹 战斧C.B150M-D 魔音版 V22','华硕 PRIME B250M-K','华南 H311 VHD3','七彩虹 战斧B365M-D 魔音版 V20',
  '华擎 B365M-HDV','华硕 EX-B360M-V3','华硕 PRIME H410M-K','微星 H410M PRO',
  '华擎 H410M-HDV','铭瑄 MS-挑战者 H410M','华硕 PRIME H510M-F','微星 H510M PRO',
  '七彩虹 H510M-D M.2','华擎 H510M-HDV/M.2','华硕 PRIME B560M-K','七彩虹 B560M-D PRO',
  '华硕 PRIME B460M-K','铭瑄 MS-挑战者 B460M','微星 B460M PRO-VDH WIFI','华硕 PRIME H610M-E D4',
  '铭瑄 MS-挑战者 H610M','昂达 H610-VH4-B','精粤 H610M-D PLUS','华硕 EX-B660M-V5 D4',
  '铭瑄 MS-挑战者 B660M-K','七彩虹 网驰 B660M-G DELUXE V20','华硕 EX-B760M-V5 D4','昂达 B760E-B',
  '微星 B760M BOMBER WIFI D5','铭瑄 MS-Challenger H810M-K WIFI','铭瑄 MS-eSport H810M WIFI ICE','微星 PRO B860M-B WIFI',
  '七彩虹 BATTLE-AX B860M-E WIFI V20','华擎 B860M-X WiFi','精粤 X99M-D D3','华南 X99-4MT V2.0',
  '华南 X99-P4T','华南 X99-4MF PLUS','华南 X99M-F','华硕 PRIME A520M-K',
  '昂达 A520-VH','精粤 A520M-H','华硕 PRIME A320M-K','微星 A320M-A PRO',
  '华擎 A320M-HDV','七彩虹 断剑C.A320M','精粤 B450M PRO','华擎 B550M-HDV',
  '七彩虹 战斧 B550M-GAMING WIFI6E V14','精粤 B550M PRO','精粤 B550M GAMING ARGB','华硕 PRIME A620M-K',
  '微星 PRO A620M-E','华硕 A620M-AYW WIFI','华硕 B650M-AYW WIFI','微星 B650M GAMING WIFI',
  '精粤 B650M-D','铭瑄 MS-Challenger B650M-K WIFI','微星 760GM-P23 (FX)','华硕 M5A78L-M LX3'
]);
const boardGpuSlots=new Map();
for(const b of B){
  b.pcie=b.ff==='ITX'||SINGLE_GPU_BOARDS.has(b.n)?1:Math.min(2,b.pcie);
  boardGpuSlots.set(b.n,b.pcie);
}
function restoreBoardSlots(p,b){
  if(!p?.dimm||!boardGpuSlots.has(p.n))return;
  // 旧版已经装好的卡能继续用，拆掉后不允许向不存在的槽位装回。
  p.pcie=Math.max(boardGpuSlots.get(p.n),b?.gpu2?2:b?.gpu1?1:0);
}
/* ================= 状态 ================= */
const SAVE='pcbs2_biz_v17';
const SLOT_KEY=i=>'pcbs2_biz_slot'+i;
function newBuild(){
  return {case:null,psu:null,mb:null,cpu:null,cooler:null,gpu1:null,gpu2:null,paste:false,
          rams:[null,null,null,null],m2:[null,null,null,null],sata:[null,null,null,null,null,null]};
}
let state=null,build=newBuild(),curCat='cpu';
function defaultFilt(){return {price:[],extra:[],cond:[],series:[],ig:'all',mem:[],cap:[],mhz:[],sort:'usedAsc',minPerf:0,q:''};}
let filt=defaultFilt();
let swOpen={};
function today(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
let restoringSave=false,restarting=false;
function save(){
  if(window.WCRhythm?.active)return WCRhythm.store();
  /* 渲染章节卡也会触发存档，读档成功前不能覆盖原进度。 */
  if(restoringSave||restarting)return;
  try{localStorage.setItem(SAVE,JSON.stringify({v:3,ts:Date.now(),state,build}));}catch(e){}
}
/* 旧版直接保存 state。标题、手动读档与文件导入共用同一套检查。 */
function parseSave(raw){
  const data=JSON.parse(raw);
  const d=data&&data.state?data:{state:data};
  const st=d.state;
  if(!st||typeof st.date!=='string'||!Number.isFinite(st.day)||!Number.isFinite(st.cash)
    ||!Array.isArray(st.jobs)||st.jobs.some(j=>!j||typeof j!=='object')
    ||(st.inv!=null&&(!Array.isArray(st.inv)||st.inv.some(x=>!x||!x.part))))return null;
  if(d.build&&!['rams','m2','sata'].every(k=>Array.isArray(d.build[k])))return null;
  return d;
}
function readSave(key){
  try{return parseSave(localStorage.getItem(key));}catch(e){return null;}
}
function applyState(st,bd){
  state=st;
  state.cash=yuan(state.cash);
  window.__GRAMO?.sync();
  const savedBuild=bd||(st.activeId&&st.benches&&st.benches[st.activeId]);
  build=savedBuild?JSON.parse(JSON.stringify(savedBuild)):newBuild();
  state.inv=state.inv||[];
  state.story=state.story||{done:{},flags:{}};
  state.story.done=state.story.done||{};state.story.flags=state.story.flags||{};
  state.customers=state.customers||{};state.diag=state.diag||{};
  state.benches=state.benches||{};
  if(state.activeId)state.benches[state.activeId]=build;
  state.tut=state.tut||{done:{},hidden:false};
  state.tut.done=state.tut.done||{};
  state.rep=state.rep||{score:3,log:[],bad:0};
  state.life=state.life||{car:null,house:null};
  state.extraIncome=state.extraIncome||0;
  state.done=state.done||[];
  WCJournal.restore(state);
  (state.jobs||[]).forEach(j=>{
    WCOrders.restore(j);
    if(j.story&&['c1d3','c1d4','c1d6','c3d5'].includes(j.storyId))WCEconomy.storyTerms(j);
    if(!j.story&&j.hideScore===undefined)j.hideScore=(hash(String(j.id))%100)<90;
  });
  state.pcBox=state.pcBox||[];
  state.tb=state.tb||null;state.inv.forEach(x=>{if(x.owner===undefined)x.owner=null;});
  state.machines=state.machines||[];state.benchMachines=state.benchMachines||{};
  if(typeof state.dayStartCash!=='number')state.dayStartCash=state.cash;
  state.todayIn=yuan(state.todayIn||0);state.todayOut=yuan(state.todayOut||0);state.todayStory=state.todayStory||0;
  if(!state.dayTotal)state.dayTotal=state.jobs.length;
  if(state.afterChenmo?.jobs)for(const j of state.afterChenmo.jobs){
    WCOrders.restore(j);
    if(j.story&&['c1d3','c1d4','c1d6','c3d5'].includes(j.storyId))WCEconomy.storyTerms(j);
  }
  if(!state.panel||state.panel==='taobao'||state.panel==='xianyu')state.panel='jobs';
  restoreStockIds();
  // 旧版生成的维修机漏了硅脂，沈工的预览机还缺机箱。只补齐原装件，不覆盖玩家已经更换的部件。
  for(const j of state.jobs){
    if(!j.repair||j.repairVersion)continue;
    j.minMhz=0;j.repairVersion=1;
    const b=state.benches[j.id];
    if(!b)continue;
    if(b.cpu?.owner===j.id&&b.cooler?.owner===j.id)b.paste=true;
    if(j.storyId==='c2d5'&&!b.case&&b.mb?.owner===j.id&&
       !state.inv.some(item=>item.owner===j.id&&item.cat==='case')){
      const original=repairMachine(j);
      if(original.case)b.case=original.case;
    }
  }
  /* 旧版把批量单当普通工单，已装的自购件退回库存。 */
  for(const j of state.jobs){
    if(!j.bulkQty||!state.benches[j.id])continue;
    const old=state.benches[j.id];
    returnBenchParts(old);
    delete state.benches[j.id];
    if(state.activeId===j.id){state.activeId=null;build=newBuild();state.panel='jobs';}
  }
  deferEarlyOrders();
  receiveStoryOrders();
  if(isReopeningDay()&&isChenmoUpgrade(job()))curCat='gpu';
  filt=defaultFilt();
  const r=document.getElementById('result');if(r){r.className='';r.innerHTML='';}
}
function newGame(silent){const d=today();
  state={date:d,day:1,cash:8000,jobs:[],dayTotal:0,activeId:null,panel:'jobs',inv:[],pcBox:[],
    story:{done:{},flags:{}},customers:{},tb:null,diag:{},benches:{},machines:[],benchMachines:{},
    dayStartCash:8000,todayIn:0,todayOut:0,todayStory:0,
    rep:{score:3,log:[],bad:0},life:{car:null,house:null},extraIncome:0,done:[],
    tut:{done:{},hidden:false},seed:(Math.random()*1e9)|0};
  state.jobs=makeJobs(d,1);state.dayTotal=state.jobs.length;build=newBuild();
  window.__GRAMO?.sync();
  giftStarterStock();
  const r=document.getElementById('result');if(r){r.className='';r.innerHTML='';}
  /* silent：初始化时只要内存里有一局可渲染，不写盘——不然还没开局就多出一条「第1天」的自动存档 */
  if(!silent)save();}

let uidSeq=1;
function installedItems(b){
  return [b.case,b.psu,b.mb,b.cpu,b.cooler,b.gpu1,b.gpu2,...(b.rams||[]),...(b.m2||[]),...(b.sata||[])].filter(Boolean);
}
function restoreStockIds(){
  // 每件实物的编号跟着工单走。已装件不能在读档后把编号让给下一件新货。
  uidSeq=1;
  const mounted=new Map();
  // 同号时保留当前工作台的编号，旧档中闲置台面的冲突件另取新号。
  const benches=Object.entries(state.benches).sort(([a],[b])=>
    Number(b===state.activeId)-Number(a===state.activeId));
  const updateSpec=({part:p},machine)=>{
    restoreBoardSlots(p,machine);
    if(machine&&p===machine.cpu?.part&&machine.mb&&!cpuMemoryFits(p,machine.mb.part))
      machine.legacyMemoryPair=true;
    restoreCooler(p,machine);
  };
  for(const [id,b] of benches){
    if(!b)continue;
    const machine=state.machines.find(m=>m.mid===state.benchMachines[id]);
    alignDiskBays(b);
    for(const item of installedItems(b)){
      updateSpec(item,b);
      if(!machine||machine.members&&!machine.members.includes(item.uid))restoreStarterPrice(item);
      if(item.uid){
        if(!mounted.has(item.uid))mounted.set(item.uid,[]);
        mounted.get(item.uid).push(item);
      }
    }
  }
  for(const m of [...state.machines,...Object.values(state.customers)]){
    const b=m?.build||m?.machine;
    if(b)installedItems(b).forEach(item=>updateSpec(item,b));
  }
  state.inv.forEach(item=>{updateSpec(item);restoreStarterPrice(item);});
  for(const uid of [...mounted.keys(),...state.inv.map(x=>x.uid)]){
    if(/^i\d+$/.test(uid))uidSeq=Math.max(uidSeq,Number(uid.slice(1))+1);
  }
  // 早期存档的两个台面可能用了相同编号，不能因此吞掉其中一份。
  // 一套内存共享一个实物编号，改号时也要同步整机成员表。
  const ids=new Set();
  for(const [id,b] of benches){
    if(!b)continue;
    const members=state.machines.find(m=>m.mid===state.benchMachines[id])?.members;
    const reserve=items=>{
      const prev=items[0].uid;
      let uid=prev;
      if(!prev||ids.has(prev)){
        uid='i'+uidSeq++;
        if(prev&&members?.includes(prev))members[members.indexOf(prev)]=uid;
        for(const item of items)item.uid=uid;
      }
      ids.add(uid);
    };
    for(const it of installedItems(b))if(!b.rams?.includes(it))reserve([it]);
    for(const kit of ramKits(b.rams||[]))reserve(kit.indices.map(i=>b.rams[i]));
  }
  state.inv=state.inv.filter(item=>{
    if(mounted.get(item.uid)?.some(x=>x.part.n===item.part.n&&x.paid===item.paid&&
       x.shop===item.shop&&(x.owner||null)===item.owner))return false;
    if(!item.uid||ids.has(item.uid))item.uid='i'+uidSeq++;
    ids.add(item.uid);
    return true;
  });
}
function addInv(item){
  if(item.cat==='cooler')restoreCooler(item.part);
  if(item.cat==='mb')restoreBoardSlots(item.part);
  state.inv.push({uid:item.uid||'i'+uidSeq++,cat:item.cat,part:item.part,paid:item.paid,
    shop:item.shop,owner:item.owner||null,broken:!!item.broken,faulty:!!(item.faulty||item.part?.faulty)});
}
function invList(cat){return state.inv.filter(x=>x.cat===cat);}

// 旧版按空的全新价给开局货记了 0 元。只订正那批自有货，留住原型号、编号和当时的报价。
// 客户自带件、拆机件、清仓包以及玩家自己买入的价格不能用今天的标价覆盖。
const LEGACY_STARTER_USED=new Set([
  'Intel Core i9-10980XE','AMD Threadripper 1900X','AMD Threadripper 1920X',
  'AMD Threadripper 1950X','AMD Threadripper 2920X','AMD Threadripper 2950X',
  'AMD Threadripper 2990WX','AMD Threadripper 3970X','AMD Threadripper 3990X',
  'AMD EPYC 7702','铭瑄 MS-挑战者 B460M','华硕 TUF GAMING B460M-PLUS',
  '微星 B460M PRO-VDH WIFI','华硕 ROG STRIX Z490-A','微星 MPG Z490 GAMING PLUS',
  '华擎 Z490 Phantom Gaming 4','华硕 PRIME H610M-E D4','铭瑄 MS-挑战者 H610M',
  '昂达 H610-VH4-B','华硕 EX-B660M-V5 D4','NVIDIA Titan X (Pascal)',
  'NVIDIA Titan Xp','NVIDIA Titan V','NVIDIA GeForce RTX 2060',
  'NVIDIA GeForce RTX 2060 Super','NVIDIA GeForce RTX 2070','NVIDIA GeForce RTX 2070 Super',
  'NVIDIA GeForce RTX 2080','NVIDIA GeForce RTX 2080 Super','NVIDIA GeForce RTX 2080 Ti',
  'Intel Core i5-11400','Intel Core i5-11400F','铭瑄 MS-挑战者 B660M-K',
  '七彩虹 网驰 B660M-G DELUXE V20',
]);
function restoreStarterPrice(item){
  const p=item.part;
  if(item.shop==='own'&&!item.owner&&item.paid===0&&/^i\d+$/.test(item.uid)&&
     p?.p==null&&p?.u>0&&LEGACY_STARTER_USED.has(p.n)){
    item.paid=yuan(p.u);
    item.shop='xianyu';
  }
}

// 旺财开店前进的货，成本计在配件上，开局不重复扣钱。只按有货的渠道取价。
function giftStarterStock(){
  const cost=p=>p.p??p.u;
  const stocked=items=>items.filter(p=>cost(p)>0).sort((a,b)=>cost(a)-cost(b));
  const midPick=(items,n)=>{
    const list=stocked(items),start=Math.min(Math.floor(list.length*.3),Math.max(0,list.length-n));
    return list.slice(start,start+n);
  };
  const put=(cat,part)=>addInv({cat,part,paid:yuan(cost(part)),shop:part.p==null?'xianyu':'own'});
  const fill=(cat,parts)=>parts.forEach(p=>put(cat,p));

  // 各备十件常用配件。板和 U 选相同接口，避免把停产的服务器件当成中价办公件。
  for(const [socket,n] of [['LGA1151V2',4],['LGA1200',3],['AM4',3]]){
    fill('cpu',midPick(C.filter(p=>p.s===socket),n));
    fill('mb',midPick(B.filter(p=>p.s===socket&&p.m==='DDR4'),n));
  }
  fill('cooler',midPick(H.filter(p=>!p.estimated&&p.s.some(s=>['AM4','LGA1151V2','LGA1200','LGA1700'].includes(s))),10));
  fill('disk',midPick(ST,10));
  fill('gpu',midPick(G.filter(p=>p.ts>=2400&&p.tbp<=200),10));
  fill('psu',midPick(P.filter(p=>p.w>=400),10));
  fill('case',midPick(K,10));

  // 两根单条一组，不能把一套两根的整套报价算成一根。
  const pairs=(items,n)=>stocked(items.filter(r=>!(r.mult>1))).slice(0,n).forEach(p=>{
    put('ram',p);put('ram',p);
  });
  pairs(M.filter(r=>r.m==='DDR4'&&r.mhz===3200&&r.cap===8),5);

  // 第 11 代和 B660 的 D4 版不能配这批 DDR5。
  fill('cpu',stocked(C.filter(p=>p.s==='LGA1700'&&p.ig)).slice(0,3));
  fill('mb',stocked(B.filter(p=>p.s==='LGA1700'&&p.m==='DDR5')).slice(0,3));
  pairs(M.filter(r=>r.m==='DDR5'&&r.cap===16),2);
}

/* ================= 开局剧情线：零元购 → 报警 → 重开张 ================= */
(function(){
  const A={};
  function g(){ try{ return state.story.flags||(state.story.flags={}); }catch(e){ return {}; } }
  A.stolen=function(){ return !!g().robbery; };

  /* 被打劫：清空仓库与整机 */
  A.doRobbery=function(){
    try{
      try{ g().stolenInv=JSON.stringify(state.inv||[]); }catch(e){}
      state.inv=[]; state.machines=[];
      state.benchMachines={};
      /* 店被搬空了，当天的单（包括已接的陈默加显卡）全部作废 */
      state.jobs=[]; state.activeId=null; state.dayTotal=0; state.todayStory=0;
      build=newBuild();
      g().robbery=1;
      g().robberyDay=state.day-1;
      g().policeDay=state.day;
      g().caseDay=state.day+2;
      g().reopenDay=state.day+15;
    }catch(e){}
  };

  // 只在日历真正翻页时结算。启动或读取同一天的进度不会再发钱。
  A.settleDay=function(){
    const owner=state,bill=WCEconomy.settle(state);
    if(!bill)return;
    const {income,monthly,lines,paid}=bill;
    return function(){
      if(owner!==state)return;
      if(!monthly){
        const msg=[];
        if(income)msg.push('师傅装机 +'+money(income));
        if(paid)msg.push('补缴月账 '+money(paid));
        if(msg.length)toast(msg.join(' · '));
        return;
      }
      modal('月底账单',lines.join('<br>')+'<br><br><b>本次扣款 '+money(paid)+'</b><br>现金 '+money(state.cash));
      document.getElementById('mYes').textContent='知道了';
      document.getElementById('mNo').style.display='none';
    };
  };
  A.onNewDay=function(){
    const show=A.settleDay();
    save();
    if(!A.resume()&&show)show();
  };


  // 一段剧情对应一个可恢复的步骤。物品、难度、扣款与下一步一起存档。
  let nextTimer=0;
  const lockLine='我关了灯，锁好新卷帘门，又往上提了一下。纹丝不动。';
  const steps=['robbery','visit','case','choice','result','reopen','gpu','chat','offer','pickup',
    'videoIntro','videoDesk','videoPost','lockShop','closing'];
  // 旧版 policeDay 存的是失窃当晚，破案日仍按原存档算。
  function caseDay(f){return f.caseDay||((f.policeDay||1)+3);}
  function pendingStep(){
    const f=g();
    if(steps.includes(f.arcStep))return f.arcStep;
    // 旧版在开场时就标记了“破案”和“重开”，这里根据实际进度补回断点。
    if(!f.robbery)return state.day===2&&!f.reopen?'robbery':'';
    if(!f.reopen){
      if(state.diff&&f.policeDone)return 'result';
      if(state.day>=caseDay(f))return f.policeDone?'choice':'case';
      return 'visit';
    }
    // 旧版没有记录显卡纠纷的结果，跳过已可能发生的扣款，只补未派发的工单。
    if(isReopeningDay()&&!state.story.done.c3d1){
      const order=openingOrder();
      if(!order)return 'chat';
      if(order.status==='open'&&!state.story.seen?.[order.storyId])return 'offer';
    }
    return '';
  }
  function advance(step){
    g().arcStep=step;
    save();
    launch(step);
  }
  function launch(step){
    clearTimeout(nextTimer);
    if(['choice','offer','videoDesk','videoPost','closing'].includes(step))StoryReader.stop();
    const owner=state;
    const valid=()=>state===owner&&g().arcStep===step;
    const next=fn=>()=>{if(valid())fn();};
    _storyChain=true;
    storyCurtain(true);
    document.getElementById('storyCurtain')?.classList.toggle('at-pc',step==='videoDesk'||step==='videoPost');
    if((typeof sceneBusy==='function'&&sceneBusy())||document.querySelector('#smask.on,#diffPick,#hoOverlay,#dayOverlay')){
      nextTimer=setTimeout(next(()=>launch(step)),80);
      return;
    }
    switch(step){
      case 'robbery':
        playPlotEvent('robberyCase',next(()=>{
          A.doRobbery();
          advance('visit');
        }));
        break;
      case 'visit':
        playPlotEvent('policeCaseVisit',next(()=>{
          const f=g();
          f.robberyReported=1;f.policeVisit=1;
          jumpTo(caseDay(f));
          advance('case');
        }));
        break;
      case 'case':
        showCase(next(()=>advance('choice')));
        break;
      case 'choice':
        chooseDifficulty(next);
        break;
      case 'result':
        showCaseResult(next(()=>A.skipToReopen()));
        break;
      case 'reopen':
        A.playReopen(next(()=>advance('gpu')));
        break;
      case 'gpu':
        A.ownGpuStory(next(()=>advance('chat')));
        break;
      case 'pickup':{
        const first=needsVideoIntro();
        playPlotEvent('chenmoPickup',next(()=>advance(first?'videoIntro':'closing')),first?[]:[lockLine]);
        break;
      }
      case 'videoIntro':
        playVideoStory(true,next(()=>{
          g().videoGuideSeen=1;
          advance('videoDesk');
        }));
        break;
      case 'videoDesk':
        window.openPcDesk({
          shoot:next(()=>advance('videoPost')),
          later:next(()=>advance('lockShop'))
        });
        break;
      case 'videoPost':
        // 拍完后即使在 CG 或结果页退游戏，也只接收尾，不再结算一次。
        if(g().lastVideoDay===state.day)advance('lockShop');
        else showVideoCard(true,next(()=>advance('lockShop')));
        break;
      case 'lockShop':{
        const posted=g().lastVideoDay===state.day;
        const lines=posted?['第一条评论来得倒快。陈默：「灯是我举的。」',lockLine]:[lockLine];
        playTempPlot(lines,next(()=>advance('closing')),{voiceScene:'lockShop',art:PLOT_ARTS.locked,
          shots:posted?{0:{actor:'',art:WCAssets.url('assets/vlog/reveal.webp')}}:{}});
        break;
      }
      case 'closing':
        closeBusinessDay();
        _storyChain=false;
        storyCurtain(false);
        break;
      case 'chat':
        if(typeof playChatScene!=='function'||!playChatScene('chat_chenmo_gpu',next(()=>advance('offer')))){
          advance('offer');
        }
        break;
      case 'offer':
        offerChenmoUpgrade(next(finishOffer));
        break;
    }
  }
  A.resume=function(){
    if(window.WCRhythm?.active)return false;
    const step=pendingStep();
    if(!step)return false;
    if(g().robbery&&!g().reopen){
      state.jobs=[];state.activeId=null;state.dayTotal=0;state.todayStory=0;
    }
    advance(step);
    return true;
  };
  function jumpTo(day){
    if(day<=state.day)return;
    const d=new Date(state.date+'T12:00:00');
    d.setDate(d.getDate()+day-state.day);
    state.date=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    state.day=day;
  }


    const OPTIONS=[
      ['wangcai','「单子还在，东西找齐了我就接着干。」','旺财 · 超简单',
        '全部找回，每月水电 1,000 元。','那你倒是把杯子挪挪。再泡一会儿，单子上的字都没了。'],
      ['mojie','「能找回来几件算几件，先把门修好。」','墨桀 · 简单',
        '找回约三成，每月水电 1,000 元。','修卷帘门的电话发你了。提我名字，别让他多收上门费。'],
      ['mogu','「我先开门接点维修的活儿，赚点房租。」','某菇 · 中等',
        '货物全损，每月房租和水电共 6,000 元。','巧了，我店里收银机老死机。等你开门，我头一个来。'],
      ['486','「手头的钱不够，得借一笔修店。」','486难度',
        '货物全损，首月账单 20,625 元（含贷款）。建议每天做两单。','我认识个办贷款的。利息你自己问清楚，别急着签。']
    ];

    function chooseDifficulty(next){
      const old=document.getElementById('diffPick'); if(old) old.remove();
      const ov=document.createElement('div'); ov.id='diffPick';
      ov.style.setProperty('--counter','url("'+PLOT_ARTS.tea+'")');
      ov.innerHTML='<div class="dp-box"><div class="dp-hd">接下来怎么打算？</div>'
        + OPTIONS.map(function(x){
            return '<button class="dp-item" data-d="'+x[0]+'">'
              +'<span class="dp-tag">'+x[2]+'</span><b>'+x[1]+'</b><span class="dp-desc">'+x[3]+'</span></button>';
          }).join('')
        +'</div>';
      document.body.appendChild(ov);
      requestAnimationFrame(function(){ ov.classList.add('on'); });
      ov.querySelectorAll('.dp-item').forEach(function(b){
        b.onclick=function(){
          if(!ov.isConnected||!ov.classList.contains('on'))return;
          ov.classList.remove('on');
          const diff=b.dataset.d;
          ov.remove();
          next(()=>applyDifficulty(diff))();
        };
      });
    }

    function applyDifficulty(diff){
      const f=g();
      state.diff=diff;
      try{
        const stolen=JSON.parse(f.stolenInv||'[]');
        if(stolen.length){
          let list=[];
          if(diff==='wangcai') list=stolen.slice();
          else if(diff==='mojie'){
            const n=Math.max(1,Math.round(stolen.length*0.3));
            list=stolen.slice().sort(function(){return Math.random()-0.5;}).slice(0,n);
          }
          list.forEach(it=>{restoreStarterPrice(it);restoreCooler(it.part);state.inv.push(it);});
          for(const item of list)uidSeq=Math.max(uidSeq,(Number(String(item.uid).slice(1))||0)+1);
        }
      }catch(e){}
      /* 每月固定支出：水电所有人交；房租只有中/困难交；困难再加税 */
      if(diff==='486'){
        state.debt2={principal:30000, remain:30000, periods:12, paid:0, rate:0.05, monthly:30000/12};
        state.rent={month:15000, util:1000, tax:2000, lastDay:0};
      }else if(diff==='mogu'){
        state.rent={month:5000, util:1000, tax:0, lastDay:0};
      }else{
        state.rent={month:0, util:1000, tax:0, lastDay:0};
      }
      delete f.stolenInv;
      f.policeDone=1;
      advance('result');
    }
    function showCaseResult(after){
      const diff=state.diff;
      const reply=(OPTIONS.find(x=>x[0]===diff)||OPTIONS[2])[4];
      const caseLines=[
        '不是阿妈：'+reply,
        '下午，门外又响了两声。刘警官带着人过来指认现场。',
        '刘警官：你看，撬的是左下角，对吧？',
        '我：嗯。监控里先伸进来一只手，就在这儿。'
      ];
      const policeLines={
        wangcai:'你报的那批配件找齐了。来，咱们照着清单再核一遍。',
        mojie:'清单上打了勾的是找回来的。剩下的已经转了好几手了。',
        mogu:'人找到了。你那批货，转手太快，没追回来。',
        '486':'人找到了。仓库里只剩几个空箱子，里面的货没追回来。'
      };
      caseLines.push('刘警官：'+(policeLines[diff]||policeLines.mogu));
      caseLines.push('刘警官：这是我的电话。回头清点的时候再想起什么，就打给我。');
      caseLines.push('柜台玻璃底下原来只压着一张价目表。我挪了挪，给那张名片腾了块地方。');
      playTempPlot(caseLines,after,{voiceScene:'case',musicAt:[[0,'cafe'],[1,'report']],shots:{1:{actor:''},3:{pose:'serious'},6:{actor:''}}});
    }
  function showCase(after){
    playTempPlot([
      '报案两天了，卷帘门还歪着。隔壁猫咖的老板弯腰钻了进来。',
      '不是阿妈：快，接一下。手都冻麻了。',
      '我把奶茶往桌上一放，进货单上多了两个水印。',
      '不是阿妈：坦克是没有后视镜的。',
      '不是阿妈：枪炮是不长眼的。',
      '不是阿妈：黑哥们儿的语言是不通的。',
      '不是阿妈：昨儿我路过，你就在看这张单子。',
      '我：我在算，下个月还进得起多少货。',
      '不是阿妈：那……店还开吗？'
    ],after,{
      voiceScene:'cafe',musicAt:[[0,'cafe']],artAt:[[2,'tea'],[3,'cg']],effects:{2:['tea',350]},
      shots:{
        0:{actor:'不是阿妈',pose:'cups'},1:{pose:'cups'},
        2:{actor:''},3:{pose:'default'},7:{pose:'serious'}
      }
    });
  }

  /* ---- B站：用那台旧电脑拍装机视频，涨粉 → 单量变多 ---- */
  function needsVideoIntro(){
    return !g().videoGuideSeen&&!g().lastVideoDay&&!(state.fans>0);
  }
  function playVideoStory(withChenmo,done){
    if(withChenmo){
      playTempPlot([
        '我正要收起桌角的手机，陈默又把机箱放下了。',
        '陈默：等等，刚才那段再放一遍。',
        '我：你走进塔里那段？',
        '陈默：……往前倒。刚开机那儿。',
        '风扇一转，灯亮了。就这两秒，陈默看了三遍。',
        '陈默：拿我这台拍条视频，发 B 站呗。比发传单管用。',
        '我：成。那你先别走，帮我举个灯。'
      ],done,{voiceScene:'videoIntro',shots:{
        1:{actor:'陈默'},2:{pose:'tease'},4:{actor:'',art:PLOT_ARTS.fan},
        6:{pose:'work'}
      }});
      return;
    }
    // 老存档或提前点进来的玩家也能认识拍摄入口，不让陈默重新来取机。
    playTempPlot([
      '我翻到一段试机录像。刚按下开关，手机就栽进了螺丝盒。',
      '画面一片黑。倒是那声「哐」，录得挺清楚。',
      '这回我把支架拧紧了。拍条能看清的，发到 B 站试试。'
    ],done,{voiceScene:'videoRetry',shots:{1:{actor:'我',pose:'awkward'},
      2:{actor:'',art:WCAssets.url('assets/vlog/setup.webp')}}});
  }
  A.readFirstVideo=next=>playVideoStory(true,next);
  function openVideoStory(replay){
    const owner=state;
    const mask=document.getElementById('mask');
    if(mask.classList.contains('on'))finishMaskClose(mask);
    const collected=state.story.done.c3d1||(g().reopen&&gday()>1);
    playVideoStory(replay&&collected,()=>{
      if(state!==owner)return;
      if(replay){
        showVideoCard(false);
        WCVideoPost.play();
      }else{
        g().videoGuideSeen=1;
        save();
        showVideoCard(true);
      }
    });
  }
  A.videoUI=function(){
    if(_storyChain||Scene.busy()||document.getElementById('postFilm'))return;
    if(needsVideoIntro()&&state.day>=2)openVideoStory(false);
    else showVideoCard(false);
  };
  function showVideoCard(first,onDone=null){
    const owner=state,day=state.day,days=WCVideoPost.daysLeft(state);
    modal(first?'第一条装机视频':'拍条视频发 B 站',WCVideoPost.card(state,{first}),()=>{
      // 先把发布写进存档。过场只显示结果，切后台、跳过和返回都不再结算。
      if(days||state!==owner||state.day!==day)return;
      if(!WCVideoPost.publish(state))return;
      save();
      renderAll();
      modal('视频发出去了',WCVideoPost.card(state,{published:true}),onDone);
      document.getElementById('mNo').style.display='none';
      document.getElementById('mYes').textContent=onDone?'收工':'好';
      WCVideoPost.play();
    });
    const replay=document.getElementById('postReplay');
    if(replay)replay.onclick=()=>openVideoStory(true);
    const later=document.getElementById('mNo');
    later.textContent=onDone?'先收工':days?'关闭':'先不拍';
    if(onDone)later.onclick=()=>{
      closeMask(document.getElementById('mask'));
      onDone();
    };
    const shoot=document.getElementById('mYes');
    shoot.textContent=days?'素材不够':'拍一条';
    shoot.disabled=!!days;
  }

  // 让接单卡接住微信的幕布。接单或查看工单后，才允许操作店铺。
  function offerChenmoUpgrade(onDone){
    let order=openingOrder();
    if(!order&&!state.story.done.c3d1){
      order=buildStoryJob(storyDef('c3d1'));
      Object.assign(order,{id:'CG1',bornDay:state.day,deadline:null,dueDay:null});
      state.jobs.push(order);
      state.dayTotal=(state.dayTotal||0)+1;
    }
    state.story.done.c1d1=true;
    state.story.done.c1d2=1;
    delete g().stolenInv;
    save();
    if(order?.status==='open'&&!state.story.seen?.[order.storyId]&&playStory(storyDef(order.storyId),order,onDone))return;
    onDone();
  }
  function finishOffer(){
    delete g().arcStep;
    _storyChain=false;
    storyCurtain(false);
    save();renderAll();
  }

  /* ---- 被抢之后不再空转半个月：案子一结，日历直接跳到重开张那天 ----
     之前是玩家要自己「打烊」十几次才等到重开张，中间十几天空得没内容。
     跳过去以后，第 5~16 天没上过的剧情单由 storyPick() 从重开张次日起一天一场补。 */
  A.skipToReopen=function(){
    const f=g();
    jumpTo(f.reopenDay||state.day+15);
    f.reopen=1;
    f.policeDone=1;
    state.activeId=null;
    state.benches={};state.diag={};state.benchMachines={};
    // 今天不开自由订单。等陈默的微信结束才把他的机器带进店。
    state.jobs=[];state.dayTotal=0;state.overflowJobs=0;state.panel='jobs';
    state.cash=Math.max(state.cash,0);
    state.dayStartCash=state.cash;
    state.todayIn=0;state.todayOut=0;state.todayStory=0;
    build=newBuild();
    advance('reopen');
  };

  // 软核的连续演出只读场景。不要触发经营里的失窃扣款、难度选择、倒计时和手把手教学。
  A.readCafe=showCase;
  A.readCaseResult=showCaseResult;
  A.readLock=next=>playTempPlot([
    '剪完我才发现，右上角露着陈默半只手。',
    '第一条评论来得倒快。陈默：「灯是我举的。」',
    lockLine
  ],next,{voiceScene:'lockShop',art:PLOT_ARTS.locked,
    shots:{0:{actor:'',art:WCAssets.url('assets/vlog/reveal.webp')},
           1:{actor:'',art:WCAssets.url('assets/vlog/reveal.webp')},2:{actor:''}}});
  A.playReopen=function(after,replayGift=false){
    const diff=state.diff||'mogu';
    const TEXT={
      wangcai:['我照着照片把追回的配件放回原位。最后一箱推上去，刚好挡住墙上那道划痕。'],
      mojie:  ['追回来的配件只够摆一层。我把它们往前挪了挪，价签也跟着挪了挪。'],
      mogu:   ['我把空货架擦了一遍，又在门外挂了块小黑板。','「修电脑」'],
      '486':  ['门修好了，货架还空着。三万块重建贷款的还款表，就压在刘警官的名片旁边。',
               '贷款分十二期，年息 5%。每期还本金 2,500 元，利息按剩下的本金算。',
               '我又在下面补了一行。每月房租一万五，水电一千，税两千。']
    };
    const lines=['店关了半个月。新卷帘门装好的那天，我试着拉了三回。','第三回拉上去，我就让它敞着了。'].concat(TEXT[diff]||TEXT.mogu);
    const owner=state;
    const giftAt=lines.length;
    if(replayGift||!window.__GRAMO.G().intro)lines.push(
      '修门那几天，爸寄了两个箱子来。大的装着他的旧电脑，小的倒裹了三层泡沫。',
      '是台留声机。我把铜喇叭安上，才发现唱针底下压了张纸条。',
      '父亲的便笺：「店里就你一个人，嫌静了就放点歌。」',
      '我把箱子翻了个底朝天，才看到纸条背面还有一行。',
      '父亲的便笺：「碟自己买——爸」'
    );
    playTempPlot(lines,()=>{
      if(state!==owner)return;
      if(!replayGift)window.__GRAMO.receiveGift();
      after();
    },{voiceScene:'reopen',artAt:[[giftAt+1,'gramo']]});
  };

  A.ownGpuStory=function(after){
    const f=g();
    const soft=window.WCRhythm?.active;
    if(!soft&&typeof f.gpuWon!=='boolean'){
      f.gpuWon=Math.random()<0.8;
      if(!f.gpuWon){
        WCEconomy.post(state,-620);
      }
      save();
    }
    const ending=soft||f.gpuWon?[
      '今早刚拉开新卷帘门，手机就响了。六百二，原路退回。',
      '墨桀：你这一宿没睡，就等这条消息呢？',
      '我：嗯。现在敢把那段开箱录像删了。'
    ]:[
      '平台回复，录像没拍到卡上的序列号，没法确认是同一张卡。六百二没退回来。',
      '墨桀：你往桌子上架手机干吗？',
      '我：下回拆包，先把序列号拍清楚。'
    ];
    playPlotEvent('mojie2',after,ending);
  };

  /* 换件、清灰、装系统之后须重新读实际机器。 */
  A.diagCard=function(){
    if(!state.hasDiagCard){ try{toast('还没有检测卡，去店铺发展里买一张');}catch(e){} return; }
    const j=state.jobs.find(x=>x.id===state.activeId&&x.repair);
    const [code,meaning]=diagnoseBench(j);
    modal('故障检测卡',
      '<img src="'+WCAssets.url('assets/diagcard.webp')+'" style="width:100%;display:block;border-radius:12px;margin-bottom:10px">'
      +'<div style="font-size:14.5px;line-height:1.9;color:#794764">'
      +'<div style="display:flex;justify-content:center;padding:8px 0 10px">'+segSvg(code)+'</div>'
      +meaning+'<br><br>'
      +'<span style="color:#794764;font-size:12.5px">'
      +'完整代码表可以在电脑桌面的「故障码纸条」里查看。</span></div>',null);
    setTimeout(function(){ const y=document.getElementById('mYes'); if(y)y.textContent='拔下来'; },30);
  };

  window.__ARC=A;
})();
function part(k){return build[k]?build[k].part:null;}
function ramPart(i){return build.rams[i]?build.rams[i].part:null;}
function m2Part(i){return build.m2[i]?build.m2[i].part:null;}
function sataPart(i){return build.sata[i]?build.sata[i].part:null;}
function totalCost(){let c=state?.diag?.[state.activeId]?.dust?20:0;['case','psu','mb','cpu','cooler','gpu1','gpu2'].forEach(k=>c+=build[k]?build[k].paid:0);
  [...build.rams,...build.m2,...build.sata].forEach(s=>{if(s)c+=s.paid;});return yuan(c);}
/* 同一套内存可以分插在空闲槽。按套计价和退库，旧档里两套同号也只合并一套的根数。 */
function ramKits(slots){
  const kits=[],used=new Set();
  slots.forEach((first,i)=>{
    if(!first||used.has(i))return;
    const indices=[i];
    if(first.kitId)for(let j=i+1;j<slots.length&&indices.length<first.part.mult;j++){
      const other=slots[j];
      if(other?.kitId===first.kitId&&other.uid===first.uid&&!used.has(j)){
        indices.push(j);used.add(j);
      }
    }
    kits.push({first,indices});
  });
  return kits;
}
function ramCapacity(slots){
  return ramKits(slots).reduce((sum,{first})=>sum+first.part.cap*(first.part.mult||1),0);
}
function ramTotal(){return ramCapacity(build.rams);}
/* 功耗按「实际装了哪些件」加出来，不再拍一个 100W 的固定底数。
   以前是 100 + CPU 的 TDP + 显卡的 TBP，于是只有核显的办公机也报 195W（100+95），
   看着像装了两块卡。现在：主板/风扇/外设 30W 打底，内存按条、硬盘按类型、散热按风冷水冷各算一份。 */
function powerParts(machine=build){
  const out=[];
  const cpu=machine.cpu?.part;
  if(cpu)out.push(['CPU',cpu.t]);
  [machine.gpu1?.part,machine.gpu2?.part].forEach(g=>{if(g)out.push(['显卡',g.tbp]);});
  const rams=machine.rams.filter(Boolean);
  if(rams.length){
    const w=rams.reduce((s,r)=>s+(r.part.m==='DDR5'?5:3),0);
    out.push(['内存 x'+rams.length,w]);
  }
  let disk=0;
  machine.m2.filter(Boolean).forEach(()=>{disk+=5;});
  machine.sata.filter(Boolean).forEach(s=>{disk+=(s.part.kind==='hdd'?9:4);});
  if(disk)out.push(['硬盘',disk]);
  const cool=machine.cooler?.part;
  if(cool)out.push([cool.rad?'水冷':'散热',cool.rad?15:4]);
  if(machine.mb)out.push(['主板/风扇',30]);   /* 没装主板就别报 30W 底噪 */
  return out;
}
// SP5 机架板的管理口只有基本画面，不参与核显、硬解、独显或 3D 分数判定。
function managementDisplay(mb){return mb?.n==='华硕 K14PA-U12'&&mb.pcie===0;}
function meterAvailable(){return !repUnlocked()||state.diff!=='486';}
function powerNeed(machine=build){return powerParts(machine).reduce((s,p)=>s+p[1],0);}
function cpuBonusTS(cpu){return Math.round((cpu?.cs||0)*0.03);}
// 报价、旧机选卡、工作台和交付共用整机 TS 算法。普通游戏不能叠加第二张卡。
function graphicsScore(cpu,primary,second=null,dual=false){
  if(!primary)return igScore(cpu);
  const bonus=dual&&second&&primary.n===second.n?Math.round(second.ts*.85):0;
  return primary.ts+cpuBonusTS(cpu)+bonus;
}
function totalScore(){
  const cpu=part('cpu');
  return {ts:graphicsScore(cpu,part('gpu1'),part('gpu2'),job()?.dualGpu),cs:cpu?cpu.cs:0,ram:ramTotal()};
}
function job(){return state.jobs.find(j=>j.id===state.activeId);}
function saveBench(){if(!state.activeId)return;state.benches=state.benches||{};state.benches[state.activeId]=build;}
function takenJobs(){return state.jobs.filter(j=>j.status==='taken'&&!j.bulkQty);}
function switchJob(dir){
  const list=takenJobs();if(list.length<2)return;
  saveBench();
  const i=list.findIndex(j=>j.id===state.activeId);
  const next=list[((i<0?0:i)+dir+list.length)%list.length];
  if(!next)return;
  state.activeId=next.id;
  build=state.benches[next.id]||newBuild();
  state.panel='shop';save();renderAll();
  if(next.repair&&(!isMobile()||mView==='checks'))showRepairCheck();
  toast('切换到：'+next.name);
}
function laborMul(){return 1;}

function jobLabor(j){
  const m=(j&&j.repair)?(repState(j.id).mistakes||0):0;
  return Math.round(j.labor*Math.pow(0.75,m)*laborMul());
}
function partsLabel(j){return j.atCost?'配件预算':'部件费';}
function workLabel(j){return j.atCost?'手工费':'人工费';}
function settlementTip(j,bill){
  if(j.visitMode==='coupon')return '免费清灰，店里承担耗材费。';
  if(bill.over)return '超出预算，自付 '+money(bill.over)+'。';
  return j.atCost?'配件按成本收，只赚手工费。':'';
}
function closedCount(){const total=state.dayTotal||state.jobs.length;
  const pending=state.jobs.filter(j=>j.status==='open'||j.status==='taken').length;
  return Math.max(0,total-pending);}
function carryToInv(bd,ownerId){
  if(!bd)return 0;
  let n=0;
  ['case','psu','mb','cpu','cooler','gpu1','gpu2'].forEach(k=>{
    if(bd[k]){addInv({cat:(k==='gpu1'||k==='gpu2')?'gpu':k,part:bd[k].part,paid:0,shop:ownerId?'own':'xianyu',owner:ownerId});n++;}
  });
  ramKits(bd.rams||[]).forEach(({first})=>{
    addInv({cat:'ram',part:first.part,paid:0,shop:ownerId?'own':'xianyu',owner:ownerId});n++;
  });
  ['m2','sata'].forEach(arr=>{
    (bd[arr]||[]).forEach(s=>{if(s){addInv({cat:'disk',part:s.part,paid:0,shop:ownerId?'own':'xianyu',owner:ownerId});n++;}});
  });
  return n;
}

/* ================= 整机：客户送来的旧电脑是一个整体 =================
   以前 carryToInv() 把旧机拆成一堆散件塞进仓库：玩家得自己去七个分类里一件件找、
   一件件装，才看得出「这台机器长什么样」——旧机明明是抬进来的一整台机器。
   现在旧机是一个 machine 对象（state.machines）：
     · 收单时整机上到工作台（机箱/主板/CPU/散热/内存/硬盘/电源一次到位，粉色描边＝客户的件）；
     · 没上台的整机在「仓库」里单独一张卡，可以「整机上台」或「拆成散件」；
     · 清空工作台时，客户的件不会被抖散到货架上，而是整机收回仓库。 */
function newMid(){return 'm'+Date.now().toString(36)+Math.floor(Math.random()*1e3);}
function machineNameOf(ownerKey,j){
  const c=(ownerKey&&state.customers&&state.customers[ownerKey])||null;
  const who=(c&&c.name)||ownerKey||(j&&j.client)||'客户';
  return who+'的旧机';
}
function addMachine(jobId,ownerKey,snapshot,opts){
  state.machines=state.machines||[];
  const md={mid:newMid(),jobId:jobId||null,owner:ownerKey||null,
    name:(opts&&opts.name)||machineNameOf(ownerKey),
    note:(opts&&opts.note)||'',
    onBench:false,
    build:JSON.parse(JSON.stringify(snapshot||{}))};
  state.machines.push(md);
  return md;
}
function getMachine(mid){return (state.machines||[]).find(m=>m.mid===mid)||null;}
function machinesInInv(){return (state.machines||[]).filter(m=>!m.onBench);}
/* 整机 → 一行摘要 */
function machineSpec(md){
  const b=(md&&md.build)||{},bits=[];
  if(b.cpu)bits.push(String(b.cpu.part.n).replace(/^Intel Core /,'').replace(/^Intel /,'').replace(/^AMD /,''));
  if(b.mb)bits.push(b.mb.part.s);
  const ram=ramCapacity(b.rams||[]);if(ram)bits.push(ram+'G');
  const dk=(b.m2||[]).concat(b.sata||[]).filter(Boolean);
  for(const kind of ['SSD','HDD']){
    const list=dk.filter(x=>(x.part.kind==='hdd'?'HDD':'SSD')===kind);
    if(list.length)bits.push(list.map(({part:p})=>p.cap%1000===0?p.cap/1000+'T':p.cap+'G').join('+')+' '+kind);
  }
  if(b.gpu1)bits.push(String(b.gpu1.part.n).replace('NVIDIA GeForce ','').replace('AMD Radeon ','')+(b.gpu2?' ×2':''));
  return bits.join(' · ')||'空机箱';
}
/* 整机 → 工作台（按装机顺序放；实在塞不进去的件退回仓库当散件，绝不凭空消失） */
function machineToBench(md){
  if(!md||md.onBench||getMachine(md.mid)!==md||!benchIsEmpty()||(md.jobId&&md.jobId!==state.activeId))return {ok:0,fail:0};
  const b=md.build||{},members=[];let ok=0,fail=0;
  const put=(cat,slotData)=>{
    if(!slotData)return;
    const uid='i'+uidSeq++;
    const shop=md.jobId?'own':'xianyu';
    const r=placePart(cat,slotData.part,0,shop,md.jobId,uid);
    if(r==='ok'){members.push(uid);ok++;}
    else{addInv({uid,cat,part:slotData.part,paid:0,shop,owner:md.jobId,faulty:!!slotData.faulty});fail++;}
  };
  /* 旧机先还原主板和处理器，散热器沿用原有硅脂。 */
  put('mb',b.mb);
  put('cpu',b.cpu);
  if(b.cpu&&build.cpu)build.paste=true;   /* 别人装好的整机，硅脂早涂过了 */
  put('cooler',b.cooler);
  put('psu',b.psu);
  put('case',b.case);
  put('gpu',b.gpu1);put('gpu',b.gpu2);
  ramKits(b.rams||[]).forEach(({first})=>put('ram',first));
  (b.m2||[]).forEach(s=>put('disk',s));
  (b.sata||[]).forEach(s=>put('disk',s));
  md.onBench=(ok>0);
  if(ok>0){
    // 台上保存唯一实物。移回整机时只收原机零件，玩家后加的配件按原价回货架。
    md.members=members;delete md.build;
    state.benchMachines=state.benchMachines||{};
    if(state.activeId)state.benchMachines[state.activeId]=md.mid;
  }else if(fail){
    /* 所有零件都已退回仓库，不能再从同一整机反复拆出。 */
    state.machines=state.machines.filter(m=>m.mid!==md.mid);
  }
  return {ok,fail};
}
/* 工作台上的整机 → 收回仓库（只收客户自带的件，玩家自己加的件还是回货架） */
function machineBackToInv(md){
  if(!md?.onBench||getMachine(md.mid)!==md||md.jobId&&md.jobId!==state.activeId)return 0;
  const b=newBuild();
  let n=0;
  const take=(from,to,k)=>{
    const item=from[k];
    if(!item)return;
    const original=md.jobId?item.owner===md.jobId:md.members?
      md.members.includes(item.uid):!item.owner&&item.shop==='own'&&!item.paid;
    if(!original)return;
    to[k]=item;from[k]=null;n++;
  };
  for(const k of ['case','psu','mb','cpu','cooler','gpu1','gpu2'])take(build,b,k);
  for(const k of ['rams','m2','sata'])build[k].forEach((s,i)=>take(build[k],b[k],i));
  b.paste=!!(b.cpu&&build.paste);
  delete md.members;
  md.build=b;md.onBench=false;
  if(!n)state.machines=state.machines.filter(m=>m!==md);
  if(state.benchMachines?.[state.activeId]===md.mid)delete state.benchMachines[state.activeId];
  return n;
}
/* 整机 → 散件（玩家主动拆机时才这么干） */
function machineToParts(md){
  if(!md||md.onBench||getMachine(md.mid)!==md)return 0;
  const n=carryToInv(md.build,md.jobId);
  state.machines=(state.machines||[]).filter(m=>m.mid!==md.mid);
  return n;
}
function dropMachinesOfJob(jobId){
  const mounted=state.benchMachines&&state.benchMachines[jobId];
  state.machines=(state.machines||[]).filter(m=>m.jobId!==jobId&&m.mid!==mounted);
  if(state.benchMachines)delete state.benchMachines[jobId];
}
function benchIsEmpty(){
  return !build.case&&!build.psu&&!build.mb&&!build.cpu&&!build.cooler&&!build.gpu1&&!build.gpu2
    &&!build.rams.some(Boolean)&&!build.m2.some(Boolean)&&!build.sata.some(Boolean);
}
/* 一堆散件 → 一份整机构造（淘宝打包整机、客户旧机都用得上） */
function partsToBuild(parts){
  const b=newBuild();let ri=0,mi=0,si=0;
  (parts||[]).forEach(({cat,part})=>{
    if(!part)return;
    const cell={part,paid:0,shop:'own',owner:null};
    if(cat==='case'){if(!b.case)b.case=cell;}
    else if(cat==='psu'){if(!b.psu)b.psu=cell;}
    else if(cat==='mb'){if(!b.mb)b.mb=cell;}
    else if(cat==='cpu'){if(!b.cpu)b.cpu=cell;}
    else if(cat==='cooler'){if(!b.cooler)b.cooler=cell;}
    else if(cat==='gpu'){if(!b.gpu1)b.gpu1=cell;else if(!b.gpu2)b.gpu2=cell;}
    else if(cat==='ram'){
      const count=part.mult||1;
      if(count>1)cell.kitId='pair'+ri;
      for(let i=0;i<count;i++)b.rams[ri++]={...cell};
    }
    else if(cat==='disk'){
      if(part.kind==='m2')b.m2[mi++]=cell;else b.sata[si++]=cell;
    }
  });
  return b;
}


/* ================= 淘宝来信 ================= */
const tbVal=p=>p.u??Math.round((p.p||0)*0.5);
function tbDate(){return new Date(state.date+'T12:00:00');}
function tbWeekday(){return tbDate().getDay();}
function tbWeekKey(){
  const d=tbDate();const wd=(d.getDay()+6)%7;d.setDate(d.getDate()-wd);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function tbPool(){
  const cap=400+state.day*450,out=[];
  Object.entries(MAP).forEach(([cat,arr])=>{
    const a=arr.filter(x=>!x.kit&&tbVal(x)>0&&tbVal(x)<=cap);
    if(a.length)out.push([cat,a]);
  });
  return out;
}
function tbUsedPC(rand,pool){
  const pick=(cat,f)=>{
    const g=pool.find(o=>o[0]===cat);if(!g)return null;
    const l=g[1].filter(f);
    return l.length?l[Math.floor(rand()*l.length)]:null;
  };
  const cpu=pick('cpu',()=>true);if(!cpu)return [];
  const mb=pick('mb',b=>b.s===cpu.s&&cpuMemoryFits(cpu,b));
  const ram=pick('ram',r=>mb?r.m===mb.m:true);
  const cool=pick('cooler',h=>h.s.includes(cpu.s));
  const psu=pick('psu',p=>p.w>=Math.max(300,(cpu.t||0)+150));
  const kase=pick('case',k=>mb?k.ff.includes(mb.ff):true);
  const disk=pick('disk',()=>true);
  const gpu=rand()<0.55?pick('gpu',()=>true):null;
  const out=[],add=(cat,p)=>{if(p)out.push({cat,part:p});};
  add('cpu',cpu);add('mb',mb);add('ram',ram);add('cooler',cool);
  add('psu',psu);add('case',kase);add('disk',disk);add('gpu',gpu);
  return out;
}
const BROKEN_CATS=['gpu','mb','cpu','ram','disk','psu'];
function makeBroken(rand,pool){
  const cats=pool.filter(o=>BROKEN_CATS.indexOf(o[0])>=0);
  if(!cats.length)return null;
  const g=cats[Math.floor(rand()*cats.length)];
  const p=g[1][Math.floor(rand()*g[1].length)];
  const base=p.u??Math.round((p.p||0)*0.5);
  const sell=Math.max(6,R2(base*(0.12+rand()*0.16),1));
  return {cat:g[0],part:{n:'坏的 '+p.n,broken:true,from:p.n,sell}};
}
function makeTbOffer(){
  const rand=rngFrom(hash('tb'+tbWeekKey()+'#'+state.day));
  const pool=tbPool(),boxPool=pool.filter(o=>o[0]!=='case');
  const mult=0.8+rand()*2.2;
  const items=[];
  for(let i=0;i<2;i++)items.push({kind:'pc',items:tbUsedPC(rand,pool)});
  for(let i=0;i<3;i++){
    const n=10+Math.floor(rand()*21),parts=[];
    for(let j=0;j<n;j++){
      const g=boxPool[Math.floor(rand()*boxPool.length)];
      parts.push({cat:g[0],part:g[1][Math.floor(rand()*g[1].length)]});
    }
    /* 坏件数量：正态分布，均值 7，标准差 2.2，截断在 4~14 件 */
    let badN=7;
    try{
      const u1=Math.max(1e-6,rand()), u2=rand();
      const z=Math.sqrt(-2*Math.log(u1))*Math.cos(2*Math.PI*u2);   /* 标准正态 */
      badN=Math.max(4,Math.min(14,Math.round(7+z*2.2)));
    }catch(e){ badN=7; }
    for(let j=0;j<badN;j++){
      const x=makeBroken(rand,boxPool);
      if(x)parts.push(x);
    }
    items.push({kind:'box',items:parts});
  }
  const flat=[];items.forEach(g=>g.items.forEach(x=>flat.push(x)));
  const val=flat.reduce((s,x)=>s+(x.part.broken?0:tbVal(x.part)),0);
  return {week:tbWeekKey(),price:R2(val/mult,100),mult,items,bought:false,closed:true};
}
// 停业的半个月不计入营业周数。前三周不发来信，第四周起每周一批。
function tbTradingDay(){
  const f=state.story?.flags,wd=tbWeekday();
  return gday()>=22&&(!f?.robbery||f.reopen)&&wd>=1&&wd<=5;
}
function tbCurrent(o){
  return !!o&&o===state.tb&&!o.bought&&tbTradingDay()&&o.week===tbWeekKey();
}
function tbOffer(){
  if(!tbTradingDay()){
    // 旧存档只撤回提前发出的报价，保留同周已购买标记和已入库的货。
    if(state.tb&&(!state.tb.bought||state.tb.week!==tbWeekKey())){state.tb=null;save();}
    return null;
  }
  if(!state.tb||state.tb.week!==tbWeekKey()||!state.tb.items){state.tb=makeTbOffer();save();}
  return state.tb;
}
function tbCardHTML(o){
  return `<div class="lh"><div class="stamp">淘</div>
    <div><div class="who">淘宝 · 仓库清货专场</div><div class="sub">周一至周五受理 · 周六自动失效</div></div></div>
    <div class="para">老板，仓库清货，打包出。不拆卖，也不告诉你是啥。</div>
    <div class="lot">
      <div class="row"><span>二手主机 × 2</span><b>整机 · 含机箱</b></div>
      <div class="row"><span>配件箱 × 3</span><b>每箱 10–30 件 · 不含机箱</b></div>
    </div>
    <div class="price"><span style="font-size:11.5px;color:#794764">打包价</span><span class="v">${money(o.price)}</span></div>
    <div class="hint">现有现金 ${money(state.cash)}　·　买完直接入库，拆出来是什么全看运气</div>`;
}
function tbRender(){
  const mask=document.getElementById('tbMask'),mini=document.getElementById('tbMini');
  if(!mask||!mini)return;
  if(!window.__inGame||restoringSave||_storyChain||isReopeningDay()||state.story?.flags?.arcStep){
    mask.classList.remove('on');mini.classList.remove('on');return;
  }
  const o=tbOffer();
  if(!o||o.bought){mask.classList.remove('on');mini.classList.remove('on');return;}
  if(o.closed){
    mask.classList.remove('on');mini.classList.add('on');
    document.getElementById('tbMiniTxt').textContent='淘宝来信 · '+money(o.price);
    mini.setAttribute('aria-label','淘宝清仓来信，打包价 '+money(o.price));
    return;
  }
  mini.classList.remove('on');
  document.getElementById('tbCard').innerHTML=tbCardHTML(o)+
    `<div class="acts"><button id="tbLater">稍后再说</button><button class="primary" id="tbBuy">买下</button></div>`;
  const buy=document.getElementById('tbBuy');
  buy.disabled=state.cash<o.price;
  buy.onclick=()=>tbBuyNow(o);
  document.getElementById('tbLater').onclick=()=>{o.closed=true;save();tbRender();};
  mask.classList.add('on');
}
function tbBuyNow(o=state.tb){
  if(!tbCurrent(o))return;
  if(state.cash<o.price){toast('现金不够');return;}
  const flat=[],pcGroups=[];
  o.items.forEach(g=>{
    if(g.kind==='pc'&&g.items&&g.items.length)pcGroups.push(g.items);
    else (g.items||[]).forEach(x=>flat.push(x));
  });
  WCEconomy.post(state,-o.price);o.bought=true;o.closed=true;
  flat.forEach(x=>addInv({cat:x.cat,part:x.part,paid:0,shop:'xianyu'}));
  /* 打包里写的「主机」是一整台机器，不该摊成七零八落的散件 —— 进仓库的「整机」区 */
  let pcCount=0;
  pcGroups.forEach(parts=>{
    const b=partsToBuild(parts);
    const any=b.case||b.mb||b.cpu||b.psu||b.cooler||b.gpu1;
    if(any){addMachine(null,null,b,{name:'淘宝二手整机',note:'打包收来的整机，配置看运气'});pcCount++;}
    else parts.forEach(x=>flat.push(x));
  });
  const val=flat.reduce((s,x)=>s+(x.part.broken?(x.part.sell||0):tbVal(x.part)),0);
  save();renderAll();
  const diff=val-o.price;
  modal('到货',`<b>${flat.length} 件散件</b>${pcCount?`　+　<b>${pcCount} 台整机</b>`:''}已经进仓库了。<br>
    花费 ${money(o.price)}　散件估值 ${money(val)}<br>
    <b style="color:${diff>=0?'#7ee0a1':'#9c2358'}">${diff>=0?'赚了':'亏了'} ${money(Math.abs(diff))}</b><br>
    <span style="font-size:11px;color:#794764">${pcCount?'整机在「仓库 · 整机」里，可以整机装到工作台，也可以拆成散件再挑。':'散件要自己拼'}</span>`,()=>{});
  const noEl=document.getElementById('mNo');if(noEl)noEl.style.display='none';
  const yesEl=document.getElementById('mYes');if(yesEl)yesEl.textContent='收下';
}
/* ================= 存档系统 ================= */
/* 从标题页进来只能「读」：那时候还没开局，存档按钮等于凭空覆盖进度。
   mode='title' 隐藏所有写入入口，只留读取。 */
let _saveMode='game';
function autoSaveData(){return readSave(SAVE);}
function slotData(i){return readSave(SLOT_KEY(i));}
function restoreSave(d){
  StoryReader.stop();
  const prevState=state,prevBuild=build;
  restoringSave=true;
  try{
    clearBenchDemo();
    clearTimeout(_coachRetry);_coachRetry=null;
    clearTimeout(_storyRetry);_storyRetry=0;
    _tutSynced=false;_tutEnterKey='';
    coachHide();
    applyState(d.state,d.build);
    if(isMobile())mViewSet('docs',true);
    // 特写刚开始就退游戏时，存档里还可能是上一页。读档框淡出前先切到当前步骤。
    const guide=state.activeId&&tutOn()?coachStep():null;
    setGuideLayout(guide);
    if(guide)tutEnter(guide,true);
    else renderAll();
  }catch(e){
    applyState(prevState,prevBuild);
    renderAll();
    toast('存档数据异常，已保留原进度');
    return false;
  }finally{restoringSave=false;}
  save();closeSave();hideTitle();
  if(state.day===1&&state.story.flags.introPending&&!state.activeId&&state.jobs.some(j=>j.story&&j.status==='open')){
    runBootIntro();
  }else if(!window.__ARC.resume()){
    if(state.tb)state.tb.closed=true;
    tbRender();
    clearTimeout(renderAll.storyTimer);
    renderAll.storyTimer=setTimeout(maybeStoryPopup,320);
  }
  return true;
}
function slotMeta(d){
  const st=d.state;
  const done=(st.dayTotal||st.jobs.length)-st.jobs.filter(j=>j.status==='open'||j.status==='taken').length;
  const d2=new Date(d.ts||Date.now());
  const ts=`${d2.getMonth()+1}/${d2.getDate()} ${String(d2.getHours()).padStart(2,'0')}:${String(d2.getMinutes()).padStart(2,'0')}`;
  return {done,total:st.dayTotal||st.jobs.length,ts,date:st.date,day:st.day,label:dayLabel(st).full,cash:st.cash};
}
function renderSlots(){
  const box=document.getElementById('slotList');if(!box)return;
  const readonly=_saveMode==='title';
  let html='';
  /* 第一格永远是「自动存档」：每次操作、关页面、切后台都会写到这里 */
  const a=autoSaveData();
  if(a){
    const m=slotMeta(a);
    html+=`<div class="slotrow auto"><div class="h"><div class="nm">自动存档<span class="autotag">切到后台也会保存</span></div>
      <div style="font-size:10.5px;color:var(--dim)">${m.ts}</div></div>
      <div class="meta">日期 ${m.date}（${m.label}）　现金 ${money(m.cash)}<br>
        当日进度 ${m.done}/${m.total}</div>
      <div class="btns"><button class="primary" data-load-auto="1">读取自动存档</button></div></div>`;
  }else{
    html+=`<div class="slotrow auto"><div class="h"><div class="nm">自动存档</div>
      <div style="font-size:10.5px;color:var(--dim)">空</div></div>
      <div class="meta">还没有自动存档（开一局就会开始写）</div></div>`;
  }
  for(let i=1;i<=3;i++){
    const d=slotData(i);
    if(d){
      const m=slotMeta(d);
      html+=`<div class="slotrow"><div class="h"><div class="nm">存档位 ${i}</div>
        <div style="font-size:10.5px;color:var(--dim)">${m.ts}</div></div>
      <div class="meta">日期 ${m.date}（${m.label}）　现金 ${money(m.cash)}<br>
          当日进度 ${m.done}/${m.total}</div>
        <div class="btns">${readonly?'':`<button data-save="${i}">覆盖存档</button>`}
          <button class="primary" data-load="${i}">读取</button>
          ${readonly?'':`<button class="bad" data-del="${i}">删除</button>`}</div></div>`;
    }else{
      html+=`<div class="slotrow empty"><div class="h"><div class="nm">存档位 ${i}</div>
        <div class="meta">空 · 还没有存档</div></div>
        ${readonly?'':`<div class="btns"><button data-save="${i}">存到此处</button></div>`}</div>`;
    }
  }
  box.innerHTML=html;

  const loadData=(d,label)=>{
    if(!d)return;
    modal('读取存档',readonly?`读取${label}并开始游戏？`:`读取${label}会覆盖当前进度，确定？`,()=>{
      if(restoreSave(d))toast('已读取'+label);
    });
  };

  box.querySelectorAll('[data-load-auto]').forEach(b=>b.onclick=()=>loadData(autoSaveData(),'自动存档'));
  box.querySelectorAll('[data-save]').forEach(b=>b.onclick=()=>{
    if(readonly){toast('标题页只能读档');return;}
    const i=b.dataset.save;
    try{localStorage.setItem(SLOT_KEY(i),JSON.stringify({v:3,ts:Date.now(),state,build}));}catch(e){toast('存档失败，请检查本机剩余空间');return;}
    renderSlots();toast('已存到存档位 '+i);
  });
  box.querySelectorAll('[data-load]').forEach(b=>b.onclick=()=>loadData(slotData(b.dataset.load),'存档位 '+b.dataset.load));
  box.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{
    if(readonly){toast('标题页不能删存档');return;}
    const i=b.dataset.del;
    modal('删除存档','删除存档位 '+i+'？不可恢复。',()=>{localStorage.removeItem(SLOT_KEY(i));renderSlots();toast('已删除');});
  });
}
function openSave(mode){
  _saveMode=(mode||'game');
  const ro=_saveMode==='title';
  const t=document.getElementById('smaskTitle'),h=document.getElementById('smaskHint');
  if(t)t.textContent=ro?'读档':'存档 / 读档';
  if(h)h.textContent=ro
    ? '选一份存档继续开店。想从头玩，回到标题页点「开始新游戏」。'
    : '想留住现在的进度，选一个位置手动存档。换手机前，记得导出存档。';
  const ex=document.getElementById('btnExport'),ng=document.getElementById('btnNewGame'),
        tr=document.getElementById('btnTutReset');
  [ex,ng,tr].forEach(el=>{if(el)el.style.display=ro?'none':'';});
  renderSlots();
  openMask(document.getElementById('smask'));
}
function closeSave(){closeMask(document.getElementById('smask'));}
function exportSave(){
  const data={v:3,ts:Date.now(),state,build};
  const blob=new Blob([JSON.stringify(data)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=`旺财装机店-${state.date}-${dayLabel().full.replace(/ /g,'')}.json`;
  document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},800);
  toast('已导出存档文件');
}
function importSave(file){
  const fr=new FileReader();
  fr.onload=()=>{
    try{
      const d=parseSave(fr.result);
      if(!d)throw new Error('bad');
      if(restoreSave(d))toast('存档已导入');
    }catch(e){toast('文件读不出来，可能不是存档');}
  };
  fr.readAsText(file);
}
document.getElementById('btnSave').onclick=()=>openSave('game');
document.getElementById('smaskNo').onclick=closeSave;
document.getElementById('smask').onclick=e=>{if(e.target.id==='smask')closeSave();};
document.getElementById('btnExport').onclick=exportSave;
document.getElementById('btnImport').onclick=()=>document.getElementById('fileInput').click();
document.getElementById('fileInput').onchange=e=>{
  const f=e.target.files&&e.target.files[0];
  if(f)modal('导入存档','导入会覆盖当前进度，确定？',()=>importSave(f));
  e.target.value='';
};
document.getElementById('btnHelp').onclick=openHelp;
document.getElementById('btnTutReset').onclick=()=>{
  state.tut=state.tut||{done:{},hidden:false};
  state.tut.hidden=false;save();closeSave();state.panel='jobs';renderAll();
  toast('新手任务已显示在左侧顶部');
};
document.getElementById('btnNewGame').onclick=()=>{
  modal('新游戏','当前进度会被清空（自动存档也一起重置），确定重开？',()=>{
    newGame();renderAll();closeSave();
    if(typeof hideTitle==='function')hideTitle();
    toast('已开新局');
  });
};

/* ================= 筛选 ================= */
const PRICE_OPTS=[['all','全部'],['a','≤300'],['b','300–800'],['c','800–2000'],['d','2000–5000'],['e','5000–15000'],['f','>15000']];
function inPrice(v,keys){
  /* 多选：数组里任意一个区间命中就算过；空数组 / 'all' = 不限 */
  if(!keys||keys==='all'||!keys.length)return true;
  const arr=Array.isArray(keys)?keys:[keys];
  return arr.some(k=>{
    if(k==='a')return v<=300;if(k==='b')return v>300&&v<=800;if(k==='c')return v>800&&v<=2000;
    if(k==='d')return v>2000&&v<=5000;if(k==='e')return v>5000&&v<=15000;if(k==='f')return v>15000;
    return true;});
}
// 与在售平台同步。保留存档里的 TRX40 代号，向玩家同时显示实际插槽 sTRX4。
const SOCKETS=[...new Set([...C,...B].map(p=>p.s).filter(Boolean))];
const socketLabels={'LGA2011-3':'LGA2011-3 · X99','LGA2066':'LGA2066 · X299',TR4:'TR4 · X399',TRX40:'sTRX4 · TRX40',sTR5:'sTR5 · TRX50'};
function socketFilters(cooler=false){
  return SOCKETS.map(s=>[s,socketLabels[s]||s,cooler?x=>x.s.includes(s):x=>x.s===s,'sock']);
}
function sizeFilters(isCase=false){
  return ['ITX','MATX','ATX','EATX'].map(ff=>[ff.toLowerCase(),ff,isCase?x=>x.ff.includes(ff):x=>x.ff===ff,'ff']);
}
const EXTRA_FILTERS={
 cpu:[...socketFilters(),
      ['hevc','核显 4K 硬解',x=>WCOrders.decode4k(x),'decode']],
 mb:[...socketFilters(),...sizeFilters(),
     ['d4','≥4 内存槽',x=>x.dimm>=4,'dimm'],['m2','有 M.2',x=>x.m2>=1,'m2'],['pcie','双显卡位',x=>x.pcie>=2,'pci'],
     ['DDR3','DDR3',x=>x.m==='DDR3','mem'],['DDR4','DDR4',x=>x.m==='DDR4','mem'],['DDR5','DDR5',x=>x.m==='DDR5','mem']],
 ram:[],
 gpu:[['n','NVIDIA',x=>isNVIDIA(x),'brand'],['a','AMD',x=>isAMD(x),'brand'],['intel','Intel Arc',x=>x.n.startsWith('Intel Arc'),'brand'],
      ['s10','10系',x=>x.series==='10系','series'],['s16','16系',x=>x.series==='16系','series'],
      ['s20','20系',x=>x.series==='20系','series'],['s30','30系',x=>x.series==='30系','series'],
      ['s40','40系',x=>x.series==='40系','series'],['s50','50系',x=>x.series==='50系','series'],
      ...[2,4,6,8,12,16,24,32].map(gb=>['v'+gb,'显存 ≥ '+gb+'G',x=>WCEconomy.vram(x)>=gb,'vram']),
      ['hevc','4K 硬解',x=>WCOrders.decode4k(x),'decode']],
 cooler:[['w','水冷',x=>x.rad>0,'type'],['a','风冷',x=>x.rad===0,'type'],
         ['low','风冷 ≤70mm',x=>!x.rad&&x.h<=70,'type'],['c','≤70元',null,'price',70],
         ...socketFilters(true)],
 psu:[['a','200–400W',x=>x.w<=400,'watt'],['b','450–650W',x=>x.w>=450&&x.w<=650,'watt'],
      ['c','750–850W',x=>x.w>=750&&x.w<=850,'watt'],['d','≥1000W',x=>x.w>=1000,'watt']],
 case:[...sizeFilters(true),
       ['rad240','支持 240 冷排',x=>x.rad>=240,'rad'],['rad360','支持 360 冷排',x=>x.rad>=360,'rad'],
       ['tower','限高 ≥165mm',x=>x.mc>=165,'height'],['gpu','显卡 ≥380mm',x=>x.mg>=380,'gpu'],
       ['bay','盘位 ≥6',x=>x.bay>=6,'bay'],['cheap','≤150元',null,'price',150]],
 disk:[['m2','NVMe',x=>x.kind==='m2','kind'],['sata','SATA SSD',x=>x.kind==='sata','kind'],['hdd','机械',x=>x.kind==='hdd','kind'],
       ['a','≥1T',x=>x.cap>=1000,'cap'],['b','≥4T',x=>x.cap>=4000,'cap']]
};
const IG_OPTS=[['all','全部'],['ig','带核显'],['no','无核显']];
/* 内存筛选拆成两组：代际 / 容量（频率有单独一行，按实际在售频率生成） */
const MEM_OPTS=[['all','全部'],['DDR3','DDR3'],['DDR4','DDR4'],['DDR5','DDR5']];
const CAP_OPTS=[['all','全部'],...[...new Set(M.map(r=>r.cap))].sort((a,b)=>a-b).map(n=>[String(n),n+'G'])];
// 双代平台以主板布线为准。店内 X99 的 DDR3 版需要带 DDR3 控制器的特殊款。
const X99_D3=new Set(['Intel Xeon E5-2666 v3','Intel Xeon E5-2696 v3']);
function cpuMemory(c){
  if(c.s==='LGA1700')return 'DDR4 / DDR5';
  if(c.s==='LGA1151V2'||X99_D3.has(c.n))return 'DDR3 / DDR4';
  return c.m;
}
function cpuMemoryFits(c,mb){
  return c.s!=='LGA2011-3'||mb.m!=='DDR3'||c.m==='DDR3'||X99_D3.has(c.n);
}
function igPred(){
  if(curCat!=='cpu'||filt.ig==='all')return ()=>true;
  return filt.ig==='ig'?x=>x.ig===1:x=>x.ig!==1;
}
function qPred(){
  const q=(filt.q||'').trim().toLowerCase();
  if(!q)return ()=>true;
  const norm=t=>String(t||'').toLowerCase().replace(/[\s\-_/\\()（）\[\]【】]+/g,'');
  const qn=norm(q);
  const toks=q.split(/\s+/).filter(Boolean).map(norm).filter(Boolean);
  /* 注意：机箱的 ff 是数组，主板的 ff 是字符串（'MATX'）——以前这里直接 x.ff.join()，
     在「主板」分类里一搜索就抛 TypeError，整个列表渲染中断，看起来就是「搜完什么都没了」。 */
  const ffOf=x=>{const v=x&&x.ff;if(!v)return '';return Array.isArray(v)?v.join(' '):String(v);};
  return x=>{
    const raw=(((x&&x.n)||'')+' '+(x&&x.s||'')+' '+(x&&x.m||'')+' '+(x&&x.kind||'')+' '+ffOf(x)+' '+(x&&x.series||''));
    const sockets=Array.isArray(x?.s)?x.s:[x?.s];
    const aliases=sockets.map(s=>socketLabels[s]||'').join(' ')+(sockets.includes('LGA2011-3')?' 2011v3 LGA2011v3':'');
    const hay=norm(raw+' '+aliases+(curCat==='cpu'?' '+cpuMemory(x):''));
    if(qn&&hay.indexOf(qn)>=0)return true;          /* 去空格后的整体匹配：650ti → 650 Ti */
    return toks.every(t=>hay.indexOf(t)>=0);        /* 多关键词仍然按"都出现" */
  };
}
/* 货况筛选：全新 / 二手，多选取「或」——选全新只看有全新货的，选二手只看有二手货的 */
const PERF_META={
 cpu:{max:40000,step:1000,label:'Cinebench 多核 ≥',fmt:v=>v.toLocaleString()},
 gpu:{max:50000,step:500,label:'3DMark TS ≥',fmt:v=>v.toLocaleString()},
 ram:{max:64,step:4,label:'容量 ≥',fmt:v=>v+'G'},
 disk:{max:20000,step:250,label:'容量 ≥',fmt:v=>v>=1000?(v/1000)+'T':v+'G'},
 mb:{max:1536,step:64,label:'内存上限 ≥',fmt:v=>v+'G'},
 psu:{max:1500,step:50,label:'功率 ≥',fmt:v=>v+'W'},
 cooler:{max:450,step:25,label:'解热 ≥',fmt:v=>v+'W'},
 case:{max:435,step:5,label:'显卡限长 ≥',fmt:v=>v+'mm'}
};
const PERFVAL={cpu:x=>x.cs,gpu:x=>x.ts,ram:x=>x.cap,disk:x=>x.cap,mb:x=>x.max,psu:x=>x.w,cooler:x=>x.cap,case:x=>x.mg};
/* 散热需求：TDP 标称 ≠ 实际发热。
   原装下压压 65W 的 i3/i5 完全够用，E3/锁频 i7 也没那么烫；
   只有高 TDP 和 K 系才需要按标称甚至更高来配。 */
function coolNeed(cpu){
  const t=(cpu&&cpu.t)||65;
  if(t<=65)return Math.max(35,Math.round(t*0.75));
  if(t<=95)return Math.round(t*0.85);
  if(t<=125)return Math.round(t*0.95);
  return t;
}
/* 性能滑块按「商品数量分位」映射：
   位置 0 = 全部显示，位置 1000 = 品类里最高的那一档。
   以前用对数刻度（min→max 对数插值），分数分布一挤，滑块前 1/3 行程就把商品筛光了，
   后面怎么拖都只有一两件。现在每一格筛掉的条数差不多，拖起来手感是均匀的。
   每个品类的上限仍然取 PERF_META[cat].max（比如 Cinebench 封到 40,000）：
   超过上限的件按上限算，所以拖到最右端仍然是「≥40,000」，它们照样在列表里。 */
const _perfVals={};
function perfValues(cat){
  if(_perfVals[cat])return _perfVals[cat];
  const meta=PERF_META[cat],cap=(meta&&meta.max)||Infinity;
  const list=MAP[cat];
  if(!Array.isArray(list)||typeof PERFVAL[cat]!=='function'){_perfVals[cat]=[];return _perfVals[cat];}
  const arr=list.map(x=>PERFVAL[cat](x))
    .filter(v=>typeof v==='number'&&isFinite(v)&&v>0)
    .map(v=>Math.min(v,cap)).sort((a,b)=>a-b);
  _perfVals[cat]=arr;
  return arr;
}
function posToPerf(p,cat){
  const arr=perfValues(cat),meta=PERF_META[cat],step=meta?meta.step:1;
  const t=Math.max(0,Math.min(1,(+p||0)/1000));
  if(t<=0||!arr.length)return 0;
  const i=Math.min(arr.length-1,Math.round(t*(arr.length-1)));
  return Math.max(0,Math.floor(arr[i]/step)*step);
}
function perfToPos(v,cat){
  if(!v||v<=0)return 0;
  const arr=perfValues(cat);
  if(!arr.length)return 0;
  let lo=0,hi=arr.length-1,ans=arr.length;
  while(lo<=hi){const m=(lo+hi)>>1;if(arr[m]<v)lo=m+1;else{ans=m;hi=m-1;}}
  const i=Math.min(ans,arr.length-1);
  return Math.round(i/Math.max(1,arr.length-1)*1000);
}

/* ================= 机箱示意图 ================= */
/* ================= 3D 机箱（Three.js） ================= */
const C3={ready:false,renderer:null,scene:null,camera:null,root:null,parts:{},fans:[],raf:0,drag:false,px:0,py:0,rotY:0.98,rotX:-0.10,spin:false};
function c3mat(color,metal,rough){return new THREE.MeshStandardMaterial({color:color,metalness:metal==null?.55:metal,roughness:rough==null?.5:rough,envMapIntensity:1.25});}
function c3box(w,h,d,x,y,z,color,edgeColor,metal,rough){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),c3mat(color,metal,rough));
  m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;
  const eg=new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry),
    new THREE.LineBasicMaterial({color:edgeColor||0xffa54d,transparent:true,opacity:0.9}));
  eg.position.copy(m.position);eg.visible=false;
  C3.root.add(m);C3.root.add(eg);
  return {m:m,e:eg};
}

function c3set(o,on,glow){
  if(!o)return;
  o.m.material.emissive.set(on?(glow===false?0x000000:0xff8a20):0x000000);
  o.m.material.emissiveIntensity=0;
  o.e.visible=!!on;if(o.e.material)o.e.material.opacity=on?0.22:0;
}

/* 工作台画面：true = 平面示意图（SVG），false = 3D 机箱。
   3D 还在，只是暂时不用；想切回来把这里改成 false 就行。 */
const BENCH_FLAT=true;
let _case3d=null,_case3dTried=false;
/* 3D 机箱暂时停用：工作台继续用原来的 2D 机箱图，等 3D 模型结构改对再打开 */
const CASE3D_ENABLED=false;
/* ---------- 实拍台面图：按「年代/档位」+ 已装件切图 ---------- */
function benchFam(mb){
  if(!mb)return null;
  if(mb.ff==='ITX'){
    /* ITX 按接口选套图。LGA1851 复用 Z790 图，仅把丝印换成 LGA1851。 */
    const so=mb.s||'';
    if(so==='AM4')return 'itx_am4';
    if(so==='AM5')return 'itx_am5';
    if(so==='LGA1200')return 'itx_b560';
    if(so==='LGA1700')return 'itx_z790';
    if(so==='LGA1851')return 'itx_z890';
    if(['LGA1155','LGA1150','LGA1151','LGA1151V2','LGA1156','LGA1366'].indexOf(so)>=0)return 'itx_115x';
    if(['LGA2011-3','LGA2066','LGA3647','LGA4677'].indexOf(so)>=0)return 'itx_x99';
    return 'itx';
  }
  const so=mb.s||'';
  if(so==='AM3+'||so==='AM3')return (mb.dimm&&mb.dimm<=2)?'am3_2':'am3';
  if(['LGA1155','LGA1150','LGA1151','LGA1151V2','LGA1156','LGA1366'].indexOf(so)>=0)return (mb.dimm&&mb.dimm<=2)?'115x_2':'115x';
  if(so==='AM4')return 'b550m';
  if(so==='AM5')return 'x870';
  if(['LGA2011-3','LGA2066','LGA3647','LGA4677'].indexOf(so)>=0)return 'x99';
  if(['TR4','TRX40','sTRX4','sTR5','SP3','SP5'].indexOf(so)>=0)return 'trx40';
  if(so==='LGA1200')return 'b760';
  if(so==='LGA1700'||so==='LGA1851')return (mb.p!=null&&mb.p>=1200)?'z790':'b760';
  return 'b760';
}
window.PASTE_IMG={"115x": __IMG24, "am3": __IMG25, "b760": __IMG26, "b550m": __IMG27, "z790": __IMG28, "x870": __IMG29, "x99": __IMG30, "trx40": __IMG31};
/* ===== ITX 套图（2026-11-04 生成）：mini-ITX 主板俯视 + ITX 机箱正面 ===== */
window.BENCH_IMG["itx"]={empty:__IMG32,cpu:__IMG33,ram1:__IMG34,ram2:__IMG35};
window.PASTE_IMG["itx"]=__IMG36;
window.CASE_ITX=__IMG37;
/* 带独显的 ITX 整机图（用户给的宣传图去字版）：装了显卡时用这张 */
window.CASE_ITX_GPU=__IMG85;
/* ===== 2026-11-04 四套 ITX 主板实拍（900×900，构图已统一） ===== */
(function(){
  const S={"itx_am4":{"empty":__IMG38,"cpu":__IMG39,"air":__IMG40,"ram1":__IMG41,"ram2":__IMG42},"itx_115x":{"empty":__IMG43,"cpu":__IMG44,"air":__IMG45,"ram1":__IMG46,"ram2":__IMG47},"itx_am5":{"empty":__IMG48,"cpu":__IMG49,"air":__IMG50,"ram1":__IMG51,"ram2":__IMG52},"itx_x99":{"empty":__IMG53,"cpu":__IMG54,"air":__IMG55,"ram1":__IMG56,"ram2":__IMG57}};
  for(const k in S){window.BENCH_IMG[k]=S[k];}
  const P={"itx_am4":__IMG58,"itx_115x":__IMG59,"itx_am5":__IMG60,"itx_x99":__IMG61};
  for(const k in P){window.PASTE_IMG[k]=P[k];}
})();
/* ===== 2026-11-04 ITX 新增：B560 / Z790 / Z890(1851) ===== */
(function(){
  const B560={"empty":__IMG62,"cpu":__IMG63,"air":__IMG64,"ram1":__IMG65,"ram2":__IMG66};
  const Z790={"empty":__IMG67,"cpu":__IMG68,"air":__IMG69,"ram1":__IMG70,"ram2":__IMG71};
  const Z890=Object.assign({},Z790,{cpu:__IMG72,paste:__IMG73});
  window.BENCH_IMG.itx_b560=B560; window.BENCH_IMG.itx_z790=Z790; window.BENCH_IMG.itx_z890=Z890;
  window.PASTE_IMG.itx_b560=__IMG74;
  window.PASTE_IMG.itx_z790=__IMG75;
  window.PASTE_IMG.itx_z890=__IMG73;
})();
function assembled(){
  return !!(build.case&&build.cpu&&build.mb&&build.cooler&&build.psu&&build.rams.some(Boolean)&&
    (build.sata.some(Boolean)||build.m2.some(Boolean))&&(part('cpu').ig||build.gpu1||managementDisplay(part('mb'))));
}
function benchPhoto(placed){
  const marks=[];
  if(build.cpu)marks.push(build.paste?'已涂硅脂':'待涂硅脂');
  if(build.cooler)marks.push('已装散热器');
  if(ramTotal())marks.push('内存 '+ramTotal()+'G');
  if(build.gpu1)marks.push(build.gpu2?'双显卡':'已装显卡');
  const disks=build.m2.filter(Boolean).length+build.sata.filter(Boolean).length;
  if(disks)marks.push('硬盘 ×'+disks);
  if(!marks.length&&build.psu)marks.push('已装电源');
  return WCAssembly.scene(build,benchFam(part('mb')),marks.join(' · ')||(build.mb?'主板工作区':'空机箱'),placed);
}
function renderBenchPhoto(host){
  const ph=benchPhoto();
  if(!ph)return false;
  if(_case3d){try{_case3d.destroy();}catch(e){}_case3d=null;}
  host.classList.remove('flat');host.classList.add('photo');
  // 图层只在硬件变动时替换，保留点击入口和已解码的底图。
  if(host._benchMarkup!==ph.markup||!host.querySelector('.benchPhotoBox img')){
    host.innerHTML=`<div class="benchPhotoBox"><img src="${ph.src}" alt="">${ph.markup}<span class="bpTag"></span></div>`;
    host._benchMarkup=ph.markup;
  }
  const img=host.querySelector('.benchPhotoBox img');
  const tag=host.querySelector('.bpTag');
  if(tag.textContent!==ph.tag)tag.textContent=ph.tag;
  const apply=build.cpu&&!build.paste&&!build.cooler;
  img.title=apply?'点这里涂硅脂':'';
  img.style.cursor=apply?'pointer':'';
  img.onclick=apply?applyPaste:null;
  return true;
}
function renderCaseArt(){
  const host=document.getElementById('art2d');
  if(!host)return;
  if(renderBenchPhoto(host))return;
  delete host._benchMarkup;
  if(!build.case){
    if(_case3d){try{_case3d.destroy();}catch(e){}_case3d=null;_case3dTried=false;}
    renderCaseArtSVG();return;
  }
  host.classList.remove('flat');
  if(CASE3D_ENABLED&&!_case3d&&!_case3dTried&&window.Case3D){
    try{_case3d=window.Case3D.mount(host,{maxDpr:window.innerWidth<=1040?1.5:2,recenterMs:800,accent:0xffa54d});}
    catch(e){_case3d=null;try{console.warn('Case3D mount failed',e);}catch(_){}}
    _case3dTried=!_case3d;
  }
  if(_case3d){try{_case3d.sync(build);_case3d.setPowered(poweredOn());return;}catch(e){try{_case3d.destroy();}catch(_){}_case3d=null;_case3dTried=true;}}
  renderCaseArtSVG();
}
/* 一台机器算不算「点亮」：机箱、主板、CPU、散热、电源都在，且没有坏件 */
function poweredOn(){
  try{
    return !!(part('case')&&part('mb')&&part('cpu')&&part('cooler')&&part('psu'));
  }catch(e){return false;}
}
function renderCaseArtSVG(){
  {const a=document.getElementById('art2d');
   if(a){a.classList.remove('photo');a.classList.add('flat');
     const on=poweredOn();
     a.classList.toggle('spin',on);
   }}
  const mb=part('mb'),cpu=part('cpu'),gp=part('gpu1'),gp2=part('gpu2'),ps=part('psu'),cl=part('cooler'),cs=part('case');
  const ramN=build.rams.filter(Boolean).length,m2N=build.m2.filter(Boolean).length,sataN=build.sata.filter(Boolean).length;
  const lit='rgba(255,146,193,.92)',litFill='rgba(255,122,176,.18)',litLine='rgba(255,146,193,.55)';
  const dim='rgba(255,233,244,.26)',dimFill='rgba(255,233,244,.06)';
  const rect=(x,y,w,h,r,f,s,cls)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="${s}" stroke-width="1"${cls?` class="${cls}"`:''}/>`;
  if(!cs){
    document.getElementById('art2d').innerHTML=`<svg viewBox="0 0 380 260" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="26" width="320" height="208" rx="18" fill="var(--rose-blush)"
        stroke="var(--rose-petal)" stroke-width="1.4" stroke-dasharray="7 7"/>
      <text x="190" y="122" fill="var(--rose-ink)" font-size="13" text-anchor="middle">还没有机箱</text>
      <text x="190" y="144" fill="var(--rose-muted)" font-size="9.5" text-anchor="middle">先选机箱，或在台面上装主板</text>
    </svg>`;
    return;
  }
  let s=`<svg viewBox="0 0 380 260" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="caseG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#50213f"/><stop offset="1" stop-color="#291529"/></linearGradient>
    <linearGradient id="glassG" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="rgba(255,240,247,.09)"/><stop offset=".5" stop-color="rgba(255,240,247,.015)"/>
      <stop offset="1" stop-color="rgba(255,240,247,.05)"/></linearGradient>
    <linearGradient id="mbG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#47243c"/><stop offset="1" stop-color="#33182c"/></linearGradient>
  </defs>
  <rect x="8" y="8" width="364" height="244" rx="18" fill="url(#caseG)" stroke="rgba(255,201,224,.30)" stroke-width="1.3"/>
  <rect x="16" y="16" width="348" height="228" rx="13" fill="url(#glassG)" stroke="rgba(255,201,224,.06)"/>
  <path d="M24 26 L150 26 L60 232 L24 232 Z" fill="rgba(255,240,247,.03)"/>`;
  // 前面板风扇
  for(let i=0;i<3;i++){
    const cy=70+i*62, on=!!cs;
    s+=`<circle cx="46" cy="${cy}" r="21" fill="${on?litFill:dimFill}" stroke="${on?litLine:dim}" stroke-width="1.3"/>
        <g class="${on?'fan':''}"><circle cx="46" cy="${cy}" r="15" fill="none" stroke="${on?'rgba(255,176,210,.5)':dim}" stroke-width="1" stroke-dasharray="3 5"/></g>
        <circle cx="46" cy="${cy}" r="3.4" fill="${on?lit:dim}"/>`;
  }
  // 主板
  s+=`<g class="${mb?'lit':''}">${rect(96,32,196,142,7, mb?'url(#mbG)':dimFill, mb?litLine:dim)}
    <text x="188" y="170" fill="${mb?'rgba(255,185,213,.85)':'rgba(255,233,244,.30)'}" font-size="8" text-anchor="middle">${mb?(mb.s||'主板')+(mb.dimm?' · '+mb.dimm+' 槽':''):'主板'}</text></g>`;
  // CPU + 散热
  const cx=118,cy=54,cw=46,ch=44;
  s+=`<g class="${cpu?'lit':''}">${rect(cx,cy,cw,ch,5, cpu?litFill:dimFill, cpu?litLine:dim)}</g>`;
  if(cl){
    if(cl.rad>0){
      s+=`<g class="lit">${rect(104,26,180,13,4,'rgba(255,122,176,.16)',litLine)}
        <text x="194" y="36" fill="#ffb9d5" font-size="8" text-anchor="middle">${cl.rad}mm 冷排</text></g>`;
    }else{
      s+=`<g class="lit">${rect(cx-8,cy-8,cw+16,ch+16,5,'rgba(255,122,176,.14)',litLine)}
        <g class="fan"><circle cx="${cx+cw/2}" cy="${cy+ch/2-5}" r="9" fill="none"
          stroke="rgba(255,185,213,.55)" stroke-width="1.4" stroke-dasharray="3 4"/></g>
        <circle cx="${cx+cw/2}" cy="${cy+ch/2-5}" r="2.2" fill="rgba(255,185,213,.6)"/>
        <text x="${cx+cw/2}" y="${cy+ch/2+13}" fill="#ffb9d5" font-size="7.5" text-anchor="middle">风冷</text></g>`;
    }
  }
  // 内存槽：按主板实际槽位数画（没主板时默认 4 条）
  const dimmN=Math.max(2,Math.min(8,(mb&&mb.dimm)||4));
  for(let i=0;i<dimmN;i++){
    const on=i<ramN;
    s+=`<g class="${on?'lit':''}">${rect(178+i*13,46,8,58,2, on?litFill:dimFill, on?litLine:dim)}</g>`;
  }
  // 显卡
  const glen=gp?Math.max(96,Math.min(180,(gp.len||240)*0.55)):150;
  const shortName=n=>n.replace(/^(NVIDIA GeForce |NVIDIA |AMD Radeon |AMD |Intel )/,'');
  if(gp){
    s+=`<g class="lit">${rect(110,120,glen,26,5,'rgba(255,122,176,.16)',litLine)}
      <g class="fan slow"><circle cx="${110+glen-16}" cy="133" r="7" fill="none"
        stroke="${lit}" stroke-width="1.5" stroke-dasharray="2.5 3.5"/></g>
      <circle cx="${110+glen-16}" cy="133" r="1.8" fill="${lit}"/>
      <text x="${110+glen/2-8}" y="140" fill="#ffb9d5" font-size="8" text-anchor="middle">${shortName(gp.n).length>13?shortName(gp.n).slice(0,13)+'…':shortName(gp.n)}</text></g>`;
    if(gp2)s+=`<g class="lit">${rect(110,150,glen,20,5,'rgba(255,122,176,.12)',litLine)}</g>`;
  }else{
    s+=rect(110,120,150,26,5,dimFill,dim);
  }
  // 电源仓
  s+=`<g class="${ps?'lit':''}">${rect(104,192,150,40,6, ps?'rgba(255,122,176,.14)':dimFill, ps?litLine:dim)}
    ${ps?`<text x="179" y="216" fill="#ffb9d5" font-size="8" text-anchor="middle">${ps.w}W</text>`:''}</g>`;
  // 硬盘位
  for(let i=0;i<3;i++){
    const on=i<sataN;
    s+=`<g class="${on?'lit':''}">${rect(268,190+i*14,80,11,3, on?litFill:dimFill, on?litLine:dim)}</g>`;
  }
  // M.2
  for(let i=0;i<Math.min(2,m2N);i++){
    s+=`<g class="lit">${rect(178,112,72,5,2,litFill,litLine)}</g>`;
  }
  s+=`<text x="196" y="249" fill="rgba(255,233,244,.34)" font-size="7.5" text-anchor="middle">${cs?cs.n+' · '+cs.ff.join('/'):'还没有机箱'}</text>`;
  s+='</svg>';
  document.getElementById('art2d').innerHTML=s;
}


/* ================= 渲染 ================= */
const CATS=[['cpu','CPU'],['mb','主板'],['ram','内存'],['gpu','显卡'],['cooler','散热'],['psu','电源'],['case','机箱'],['disk','存储']];
const CNAME={cpu:'CPU',mb:'主板',ram:'内存',gpu:'显卡',cooler:'散热',psu:'电源',case:'机箱',disk:'存储'};
function slotCat(k){
  if(k==='gpu1'||k==='gpu2')return 'gpu';
  if(k.startsWith('ram'))return 'ram';
  if(k.startsWith('m2')||k.startsWith('sata'))return 'disk';
  return CNAME[k]?k:null;
}
/* 读档和确认框共用淡出计时器。快速重开时撤销上一次尚未完成的关闭。 */
function openMask(el){
  delete el.__afterClose;
  clearTimeout(el.__closeTimer);
  el.removeEventListener('animationend',onGuideMaskOut);
  el.__closing=false;
  el.classList.remove('off');
  el.classList.add('on');
  const card=el.querySelector('.modal');
  if(card)card.scrollTop=0;
}

function finishMaskClose(el){
  clearTimeout(el.__closeTimer);
  el.removeEventListener('animationend',onGuideMaskOut);
  el.classList.remove('on','off','guide-confirm');
  el.__closing=false;
  syncModalLock();
  const next=el.__afterClose;
  delete el.__afterClose;
  next?.();
}
function onGuideMaskOut(e){
  if(e.target===e.currentTarget&&e.animationName==='maskOut')finishMaskClose(e.currentTarget);
}
function closeMask(el){
  if(!el||el.__closing)return;
  if(el.classList.contains('receipt-open'))WCAudio.stopVoice('after');
  const guided=el.classList.contains('guide-confirm');
  el.__closing=true;
  el.classList.add('off');
  // 旧手机重绘仓库可能花去几帧。按实际淡出结束的时刻收起，另留超时兜底。
  if(guided)el.addEventListener('animationend',onGuideMaskOut);
  el.__closeTimer=setTimeout(()=>finishMaskClose(el),reducedMotion()?0:guided?360:240);
}
function modal(t,b,ok){
  WCAudio.stopVoice('after');
  const _m=document.getElementById('mask');
  const guided=tutOn()&&((t==='确认购买'&&_coachKey?.startsWith('buy:'))||
    (t==='确认交付？'&&_coachKey==='deliver'));
  _m.classList.toggle('guide-confirm',guided);
  coachHide(guided);
  const yesEl=document.getElementById('mYes'),noEl=document.getElementById('mNo');
  if(yesEl){yesEl.textContent='确认';yesEl.disabled=false;}
  if(noEl){noEl.style.display='';noEl.textContent='取消';}
  document.getElementById('mTitle').textContent=t;
  document.getElementById('mBody').innerHTML=b;
  _m.classList.toggle('receipt-open',t==='交付完成');
  _m.classList.toggle('life-open',t==='生活');
  _m.classList.toggle('book-open',t==='小店手账');
  _m.classList.toggle('welcome-open',t==='欢迎来到旺财装机店');
  _m.classList.toggle('notes-open',t==='内容更新');
  _m.classList.toggle('buyConfirm',t==='确认购买');
  openMask(_m);
  document.getElementById('mBody').scrollTop=0;
  const _yes=document.getElementById('mYes');
  let _yesDone=false;
  _yes.onclick=()=>{
    if(_yesDone||_m.__closing||!_m.classList.contains('on'))return;
    _yesDone=true;_yes.disabled=true;   /* 防连点：一次确认只执行一次回调 */
    try{closeMask(document.getElementById('mask'));}catch(e){}
    if(ok){try{ok();}catch(e){console.error(e);}}
  };
  document.getElementById('mNo').onclick=()=>closeMask(document.getElementById('mask'));
}
function toast(m){const t=document.getElementById('toast');t.textContent=m;t.classList.add('on');clearTimeout(t._x);t._x=setTimeout(()=>t.classList.remove('on'),1800);}
let _benchPrev=null,_benchNew={};
/* 客户写用途和明确的约定。店内的性能换算放在检查页、软件库里。 */
function targetBits(j){
  const t=(j&&j.target)||{},out=[];
  if(!j)return out;
  if(j.repair){
    out.push(j.visitMode==='coupon'?'免费保养':'排除故障');
    if(j.storyId==='g5')out.push('保留原硬盘');
    if(j.carry)out.push('保留原机配件');
    return out;
  }
  if(j.bulkQty)return [j.bulkQty+' 台','分批交付'];
  if(j.sampleQty)out.push('先做一台样机');
  if(j.grade==='high')out.push('旗舰单');
  if(j.linePlan==='value')out.push('性价比单');
  const level=WCOrders.softwareLevel(j);
  if(level)out.push(level);
  if(t.igpText&&!j.igOnly)out.push(t.igpText);
  if(t.ram)out.push('内存 '+t.ram+'G');
  if(j.minMhz)out.push('频率 '+j.minMhz+'MHz');
  if(j.newOnly)out.push('只要全新件');
  else if(j.newFor?.length)out.push(j.newFor.map(key=>CNAME[key]).join('、')+'全新');
  else if(j.tight&&!j.carry)out.push('可用二手');
  if(j.igOnly)out.push('只用核显');
  if(j.gpuPref)out.push(j.gpuPref==='amd'?'A 卡':'N 卡');
  if(j.ultra)out.push('5090 级');
  if(j.dualGpu)out.push('同型号双卡');
  if(j.hddCount)out.push('机械硬盘 ×'+j.hddCount);
  if(WCOrders.water(j))out.push('水冷');
  if(j.smallCase)out.push('小机箱');
  if(j.diskMin)out.push('硬盘 ≥ '+j.diskMin+'G');
  if(j.decode4k)out.push('4K 硬解');
  if(j.solidMin)out.push((j.carry?'加装 ':'')+'SSD ≥ '+j.solidMin+'G'+(j.diskCount?' ×'+j.diskCount:''));
  if(j.cpuLimit)out.push('CPU ≤ '+j.cpuLimit+'W');
  if(j.ssdOnly)out.push('全固态');
  if(j.spareDisk)out.push('留一个盘位');
  if(j.ramRoom)out.push('主板上限 ≥ '+j.ramRoom+'G');
  if(j.minVram)out.push('单卡显存 ≥ '+j.minVram+'G');
  else if(j.dedicated)out.push('独立显卡');
  if(j.minPsu)out.push('电源 ≥ '+j.minPsu+'W');
  if(j.supplied)out.push('自带'+CNAME[j.supplied.cat]);
  if(j.quiet)out.push('风冷 ≥ 150W');
  if(j.carry)out.push('客户旧机');
  return out;
}
function fmtTarget(t){
  const bits=[];
  if(t&&t.ts>0)bits.push('3DMark ≥ '+t.ts.toLocaleString());
  if(t&&t.cs>0)bits.push('Cinebench ≥ '+t.cs.toLocaleString());
  if(t&&t.ram)bits.push('内存 ≥ '+t.ram+'G');
  return bits.join('　');
}/* 槽位里只写型号太干了：装上去之后顺手把关键参数带出来（插槽/功耗/限长这些） */
function vramText(gpu){
  const gb=WCEconomy.vram(gpu);
  return gb?' · 显存 '+gb+'G':'';
}
function slotSpec(cat,p){
  if(!p)return '';
  if(cat==='cpu')return [p.s, p.t+'W', '多核 '+p.cs, p.ig?'核显':'无核显',build.paste?'已涂硅脂':'待涂硅脂'].join(' · ');
  if(cat==='mb')return [p.s, p.m+'×'+p.dimm, p.ff, 'SATA '+p.sata].join(' · ');
  if(cat==='ram')return [p.m+(p.mhz?'-'+p.mhz:''), p.cap+'G'].join(' · ');
  if(cat==='gpu')return [p.len+'mm', p.tbp+'W', 'TS '+p.ts].join(' · ')+vramText(p);
  if(cat==='cooler')return [p.cap+'W', p.rad?('冷排 '+p.rad):('高 '+p.h+'mm')].join(' · ');
  if(cat==='psu')return '额定 '+p.w+'W';
  if(cat==='case'){
    const ff=Array.isArray(p.ff)?p.ff.join('/'):String(p.ff||'');
    return [ff, '卡≤'+p.mg, '盘位 '+p.bay].join(' · ');
  }
  if(cat==='disk')return [(p.kind==='m2'?'NVMe':(p.kind==='hdd'?'机械':'SATA')), (p.cap>=1000?(p.cap/1000)+'T':p.cap+'G')].join(' · ');
  return '';
}
function slotHTML(k,label,p,opt={}){
  const filled=!!p,dis=!filled&&opt.dis?'dis':'';
  const reason=filled?removeReason(k):dis?'':slotRequirement(k);
  const locked=!filled&&reason?'locked':'';
  const own=opt.own?'own':'';
  const just=_benchNew[k]&&(Date.now()-_benchNew[k]<900)?' just':'';
  const cat=slotCat(k);
  /* 空槽位直接给入口：去仓库翻 / 去商店买。
     锁住的槽位（前置件还没装）只给「商店」——买件随时可以，装才讲顺序，
     免得点「仓库」进去又是一个装不上的死胡同。 */
  const canBuy=!filled&&!dis&&!!cat;
  const canGoInv=canBuy&&!locked;
  const picks=canBuy?`<span class="picks">
      ${canGoInv?`<button type="button" class="pick" data-go="inv" data-cat="${cat}">仓库</button>`:''}
      <button type="button" class="pick" data-go="shop" data-cat="${cat}">商店</button></span>`:'';
  const _pic=filled?pict(p):'';
  const inner=filled?`${_pic?`<img class="slotPic" alt="" src="${_pic}">`:''}<span class="nm">${p.n}</span><button type="button" class="rm" aria-label="拆下${label}" data-rm="${k}">拆下</button>`
    :(canBuy?picks:(opt.plus&&!opt.locked?`<span class="plus">＋</span>`:`<span class="ico">${opt.icon||''}</span>`));
  let spec=filled?slotSpec(cat,p):'';
  if(filled&&cat==='ram'&&p.mult>1){
    const at=+k.slice(3),kit=ramKits(build.rams).find(r=>r.indices.includes(at));
    if(kit)spec+=' · 套条 '+(kit.indices.indexOf(at)+1)+'/'+p.mult+'（整套拆下）';
  }
  return `<div class="slot ${filled?'filled':''} ${own} ${dis} ${locked}${just}" data-k="${k}">
    <div class="k">${label}</div><div class="v">${inner}</div>${reason?`<div class="slot-why">${reason}</div>`:''}${spec?`<div class="s">${spec}</div>`:''}</div>`;
}
function renderBenchDOM(){
  const mb=part('mb'),cs=part('case');
  /* 记住哪些槽位是从空变成有件，给它们一次短暂高亮 */
  noteBenchChanges();
  const now=Date.now();
  Object.keys(_benchNew).forEach(k=>{if(now-_benchNew[k]>1200)delete _benchNew[k];});
  const ownOf=k=>build[k]&&build[k].shop==='own';
  const cpu=part('cpu'),order=job();
  const integrated=cpu?.ig&&!build.gpu1&&order&&!isChenmoUpgrade(order)&&!order.dedicated&&!order.minVram
    &&!order.dualGpu&&order.grade!=='high'&&!order.ultra&&!order.gpuPref
    &&(!order.decode4k||WCOrders.decode4k(cpu))&&igScore(cpu)>=(order.target?.ts||0);
  document.getElementById('rowTop').innerHTML=
    slotHTML('case','机箱',part('case'),{icon:icon('case'),own:ownOf('case')})+
    slotHTML('psu','电源',part('psu'),{icon:icon('psu'),own:ownOf('psu')});
  document.getElementById('caseInfo').innerHTML=cs
    ?`机箱：<b>${cs.n}</b><br>支持主板 <b>${cs.ff.join(' / ')}</b>　显卡限长 <b>${cs.mg}mm</b>　散热限高 <b>${cs.mc}mm</b><br>
      冷排支持 <b>${cs.rad?cs.rad+'mm':'无'}</b>　硬盘位 <b>${cs.bay}</b> 个`
    :mb?`台面上是 <b>${mb.ff}</b> 主板，选机箱时留意板型和配件尺寸。`:
      '可以先选机箱，也可以先在台面上装主板。';
  try{
    const gItems=[];
    const addG=(label,p)=>{if(p)gItems.push({label,p});};
    addG('机箱',part('case'));addG('主板',part('mb'));addG('CPU',part('cpu'));addG('散热',part('cooler'));
    addG('显卡',part('gpu1'));addG('显卡 2',part('gpu2'));addG('电源',part('psu'));
    build.rams.forEach((r,i)=>{if(r)addG('内存 '+(i+1),r.part);});
    build.m2.forEach((r,i)=>{if(r)addG('M.2 '+(i+1),r.part);});
    build.sata.forEach((r,i)=>{if(r)addG('SATA '+(i+1),r.part);});
    const box=document.getElementById('partGallery');
    if(box){
      box.innerHTML=gItems.length?gItems.map(it=>{
        const ph=pict(it.p);
        const catMap={'机箱':'case','主板':'mb','CPU':'cpu','散热':'cooler','显卡':'gpu','显卡 2':'gpu','电源':'psu','内存':'ram','M.2':'disk','SATA':'disk'};
        const catKey=Object.keys(catMap).find(k=>it.label.startsWith(k))||'case';
        const isCpu=it.label==='CPU';
        const tagTxt=isCpu&&it.p.s?it.p.s:it.label;
        return `<div class="pgCard">${ph?`<img alt="" src="${ph}">`:`<span class="pgIcon">${icon(catMap[catKey])}</span>`}
          <div class="pgName">${it.p.n}</div><div class="pgTag${isCpu?' cpuPlate':''}">${tagTxt}</div></div>`;
      }).join(''):`<div class="pgEmpty">装进去的部件会在这里以实拍图展示</div>`;
    }
  }catch(e){}
  try{
    const pr=document.getElementById('pasteRow');
    if(pr){
      const need=mb&&part('cpu')&&!build.paste&&!build.cooler;
      pr.innerHTML=need?`<div class="pasteHint">先给 CPU 涂硅脂，再装散热器。</div>
        <button type="button" class="pasteBtn" id="btnPaste">涂硅脂</button>`:'';
      const pb=document.getElementById('btnPaste');
      if(pb)pb.onclick=applyPaste;
    }
  }catch(e){}
  document.getElementById('mbInfo').innerHTML=mb
    ?`插槽 <b>${mb.s}</b>　内存 <b>${mb.dimm}×${mb.m}</b>（上限 ${mb.max}G）<br>
      M.2 <b>${mb.m2}</b> 个${mb.m2?`（${m2Label(mb)}）`:'<span class="warn">（无 M.2 插槽）</span>'}　SATA <b>${mb.sata}</b> 个　显卡位 <b>${mb.pcie}</b> 个`
    :`<span class="warn">装好主板后，这里会显示 CPU 插槽、内存插槽、M.2 与 SATA 数量。</span>`;
  document.getElementById('rowMb').innerHTML=
    slotHTML('mb','主板',part('mb'),{icon:icon('mb'),own:ownOf('mb')})+
    slotHTML('cpu','CPU',part('cpu'),{icon:icon('cpu'),own:ownOf('cpu')})+
    slotHTML('cooler','散热器',part('cooler'),{icon:icon('cooler'),own:ownOf('cooler')})+
    (mb?.pcie===0&&!build.gpu1?'<div class="slot ig-only"><b>无独显插槽</b><span>管理口仅基础显示</span></div>':
     order?.igOnly&&!build.gpu1?'<div class="slot ig-only"><b>客户只用核显</b><span>选带核显的 CPU</span></div>':
      slotHTML('gpu1',integrated?'独显选装 · 核显够用':'显卡 1',part('gpu1'),{icon:icon('gpu'),own:ownOf('gpu1')}))+
    (build.gpu2||build.gpu1&&mb?.pcie>1?slotHTML('gpu2','显卡 2',part('gpu2'),{icon:icon('gpu'),own:ownOf('gpu2')}):'');
  // 只有真实存在的插槽才给入口。旧档里超出新规格的已装件仍可拆回。
  const occupied=row=>row.reduce((last,item,i)=>item?i+1:last,0);
  const dimm=mb?.dimm||0,ramSlots=Math.max(dimm,occupied(build.rams));let ramHTML='';
  for(let i=0;i<ramSlots;i++){const use=i<dimm;
    ramHTML+=slotHTML('ram'+i,`内存槽 ${i+1}`,ramPart(i),{plus:use&&!!mb,dis:!use,icon:icon('ram'),own:build.rams[i]&&build.rams[i].shop==='own'});}
  document.getElementById('rowRam').innerHTML=ramHTML;
  const m2n=mb?.m2||0,m2Slots=Math.max(m2n,occupied(build.m2));let m2HTML='';
  for(let i=0;i<m2Slots;i++){const use=i<m2n;
    m2HTML+=slotHTML('m2'+i,`M.2 槽 ${i+1}`,m2Part(i),{plus:use,dis:!use,icon:icon('m2'),own:build.m2[i]&&build.m2[i].shop==='own'});}
  document.getElementById('rowM2').innerHTML=m2HTML;
  const satan=sataLimit();let sHTML='';
  for(let i=0;i<Math.max(satan,occupied(build.sata));i++){const use=i<satan;
    sHTML+=slotHTML('sata'+i,`SATA 位 ${i+1}`,sataPart(i),{plus:use,dis:!use,icon:icon('disk'),own:build.sata[i]&&build.sata[i].shop==='own'});}
  document.getElementById('rowSata').innerHTML=sHTML;
  document.querySelectorAll('.slot').forEach(s=>{
    s.onclick=e=>{
      /* 空槽位上的「仓库 / 商店」小按钮 */
      const go=e.target.closest&&e.target.closest('[data-go]');
      if(go){
        e.stopPropagation();
        if(!state.activeId){toast('先接受一个工单');return;}
        const cat=go.dataset.cat||slotCat(s.dataset.k)||curCat;
        const toShop=go.dataset.go==='shop';
        state.panel=toShop?'shop':'inv';curCat=cat;
        filt=defaultFilt();
        forceDocsView();save();renderAll();scrollLeftTop();
        toast((toShop?'商店':'仓库')+' · '+(CNAME[cat]||cat));
        return;
      }
      const k=s.dataset.k;
      if(slotHas(k)){
        e.stopPropagation();
        if(removeSlot(k,true)!==false){save();renderAll();}
        return;
      }
      if(!state.activeId){toast('先接受一个工单');return;}
      if(s.classList.contains('locked')){toast(slotRequirement(k));return;}
      if(s.classList.contains('dis')){toast('这块主板/机箱没有这个位置');return;}
      const cat=slotCat(k);
      if(!cat){toast('这个槽位暂时不能装');return;}
      state.panel='inv';curCat=cat;
      filt=defaultFilt();
      forceDocsView();save();renderAll();scrollLeftTop();toast('仓库 · '+CNAME[cat]);
    };
  });
  renderCaseArt();
}
function noteBenchChanges(){
  const keys=['case','psu','mb','cpu','cooler','gpu1','gpu2'];
  for(let i=0;i<Math.max(8,build.rams.length);i++)keys.push('ram'+i);
  for(let i=0;i<Math.max(8,build.m2.length);i++)keys.push('m2'+i);
  for(let i=0;i<Math.max(6,build.sata.length);i++)keys.push('sata'+i);
  const cur={};
  keys.forEach(k=>{cur[k]=slotHas(k);});
  if(_benchPrev){
    keys.forEach(k=>{if(cur[k]&&!_benchPrev[k])_benchNew[k]=Date.now();});
  }
  _benchPrev=cur;
}
function slotHas(k){
  if(k.startsWith('ram'))return !!build.rams[+k.slice(3)];
  if(k.startsWith('m2'))return !!build.m2[+k.slice(2)];
  if(k.startsWith('sata'))return !!build.sata[+k.slice(4)];
  return !!build[k];
}
function backToInventory(cat,st){
  if(st)addInv({cat,uid:st.uid,part:st.part,paid:st.paid,shop:st.shop,owner:st.owner,faulty:!!(st.faulty||st.part?.faulty)});
}
function returnBenchParts(b){
  for(const k of ['case','psu','mb','cpu','cooler','gpu1','gpu2']){
    if(b[k]&&!b[k].owner)backToInventory(slotCat(k),b[k]);
  }
  for(const {first} of ramKits(b.rams||[]))if(!first.owner)backToInventory('ram',first);
  for(const disk of [...(b.m2||[]),...(b.sata||[])])if(disk&&!disk.owner)backToInventory('disk',disk);
}
function removeSlot(k,manual=false){
  if(!slotHas(k))return false;
  const reason=removeReason(k);
  if(reason){if(manual)toast(reason);return false;}
  if(k.startsWith('ram')){const i=+k.slice(3),s=build.rams[i];if(!s)return;
    if(s.kitId){
      const {indices}=ramKits(build.rams).find(kit=>kit.indices.includes(i));
      let paid=0;
      for(const j of indices){paid+=build.rams[j].paid||0;build.rams[j]=null;}
      backToInventory('ram',{...s,paid});return;
    }
    backToInventory('ram',s);build.rams[i]=null;return;}
  if(k.startsWith('m2')){const i=+k.slice(2),s=build.m2[i];backToInventory('disk',s);build.m2[i]=null;return;}
  if(k.startsWith('sata')){const i=+k.slice(4),s=build.sata[i];backToInventory('disk',s);build.sata[i]=null;return;}
  const cur=build[k];
  if(manual&&cur&&(k==='gpu1'||k==='gpu2'))SFX.remove();
  if(cur)backToInventory(catOf.get(cur.part)||slotCat(k),cur);
  build[k]=null;
  if(k==='cpu'){build.paste=false;delete build.legacyMemoryPair;}
  if(k==='gpu1'&&build.gpu2){build.gpu1=build.gpu2;build.gpu2=null;}
  if(k==='gpu1'||k==='gpu2')restoreBoardSlots(part('mb'),build);
}
function clearBenchSlots(){
  for(const k of ['gpu2','gpu1','cooler','cpu','case','psu'])removeSlot(k);
  build.rams.forEach((r,i)=>{if(r)removeSlot('ram'+i);});
  build.m2.forEach((r,i)=>{if(r)removeSlot('m2'+i);});
  build.sata.forEach((r,i)=>{if(r)removeSlot('sata'+i);});
  removeSlot('mb');
  build.paste=false;
}
let _cashShown=null,_cashRAF=0;
function setCash(v){
  const el=document.getElementById('cashTxt');if(!el)return;
  if(_cashRAF){cancelAnimationFrame(_cashRAF);_cashRAF=0;}
  if(_cashShown==null||typeof requestAnimationFrame!=='function'||_cashShown===v){
    _cashShown=v;el.textContent=money(v);return;
  }
  const from=_cashShown,to=v,t0=performance.now();
  try{
    const box=el.closest('.cash')||el.parentElement;
    if(box&&Math.abs(to-from)>=1){
      box.classList.remove('cashPop','cashUp','cashDown');
      void box.offsetWidth;
      box.classList.add('cashPop');
      box.classList.add(to>from?'cashUp':'cashDown');
      setTimeout(()=>{try{box.classList.remove('cashPop','cashUp','cashDown');}catch(e){}},680);
    }
  }catch(e){}
  const step=t=>{
    const k=Math.min(1,(t-t0)/420),e=1-Math.pow(1-k,3);
    _cashShown=k<1?Math.round(from+(to-from)*e):to;
    el.textContent=money(_cashShown);
    _cashRAF=k<1?requestAnimationFrame(step):0;
  };
  _cashRAF=requestAnimationFrame(step);
}
/* 手动槽各自有重开日期。历史交付中开业当天的记录仍按原来的日期显示。 */
function dayLabel(st=state,day=st.day||1){
  const f=st.story?.flags;
  const reopened=f?.reopen&&f.reopenDay&&day>=f.reopenDay;
  const n=reopened?day-f.reopenDay+1:day;
  return {full:(reopened?'重开第 ':'第 ')+n+' 天',short:String(n)};
}
let _lastDaySeen=null;
function renderHeader(){
  const _d=document.getElementById('dateTxt'),_dd=document.getElementById('dayTxt');
  _d.textContent=state.date;
  const _dl=dayLabel();
  _dd.textContent=_dl.short;
  const label=document.getElementById('dayLabelTxt');
  if(label)label.textContent=_dl.full.startsWith('重开')?'重开第':'第';
  if(_lastDaySeen!==null&&_lastDaySeen!==state.day){
    animPulse(_d,'dateFlip',760);animPulse(_dd,'dateFlip',760);
  }
  _lastDaySeen=state.day;
  setCash(state.cash);

  document.getElementById('progTxt').textContent=closedCount()+'/'+(state.dayTotal||state.jobs.length);
  try{
    const rt=document.getElementById('repTxt');
    if(rt){
      rt.style.display=repUnlocked()?'':'none';
      const s=repStars();
      rt.innerHTML='口碑 <b style="color:'+(s>=4?'#7de0a8':(s>=3?'#ffc5db':'#fa8fb6'))+'">'+'★'.repeat(s)+'☆'.repeat(5-s)+'</b>';
    }
  }catch(e){}
  /* 允许带着没做完的单打烊：按钮不再因为有待办而禁用 */
  document.getElementById('btnClose').disabled=false;
  document.getElementById('btnToJobs').style.display=state.panel==='jobs'?'none':'';
  try{
    const lb=document.getElementById('btnLife');
    if(lb){
      const L=state.life||{};const c=LIFE_CARS.find(x=>x.id===L.car),h=LIFE_HOUSES.find(x=>x.id===L.house);
      try{
        if(L.pc&&window.__ARC&&window.__ARC.videoUI){
          var _vb=document.querySelector('[data-life-video]');
          if(!_vb && typeof openSettings!=='function'){}
        }
      }catch(e){}
      try{
        if(L.pc){
          var _lb=document.getElementById('lifeBtn')||document.querySelector('[data-panel="life"]');
          if(_lb){ _lb.title='爸爸的旧电脑：用来上网接单、跟客户聊'; }
        }
      }catch(e){}
      lb.textContent=(c&&c.id!=='bike')||(h&&h.id!=='rent')?'生活 ●':'生活';
    }
  }catch(e){}
  try{syncHd();}catch(e){}
}
function renderMobileBar(){
  const bar=document.getElementById('mobileBar');
  if(!bar)return;
  if(!isMobile()){if(bar.innerHTML)bar.innerHTML='';return;}
  const j=state.activeId?job():null;
  if(!j){bar.innerHTML='';return;}
  const cost=totalCost(),budget=j.partBudget;
  const fails=inspection(j).filter(c=>!c.ok&&!c.soft);
  const pct=Math.min(100,Math.round(cost/Math.max(budget,1)*100));
  bar.innerHTML=`<div class="mbTop${storyOrder(j)?' mbStory':''}">
      <div class="mbName">${tutOn()?j.name:j.client+' · '+j.name}</div>
      <div class="mbCost${cost>budget?' over':''}">${money(cost)} / ${money(budget)}</div>
    </div>
    <div class="mbBar"><i class="${cost>budget?'over':''}" style="width:${pct}%"></i></div>
    ${(()=>{const list=takenJobs();if(list.length<2)return '';
      const idx=list.findIndex(x=>x.id===j.id)+1;
      return `<div class="mbNav"><button type="button" data-sw="-1" aria-label="上一单">‹</button>
        <span>${idx} / ${list.length}</span>
        <button type="button" data-sw="1" aria-label="下一单">›</button></div>`;})()}
    ${j.repair?'':`<div class="mbSw">用途 · ${WCOrders.purpose(j)}</div>`}
    ${j.bulkQty?`<div class="mbSw" style="color:#9c2358">批量进度 ${j.bulkDone||0}/${j.bulkQty} 台（每天 3~5 台）</div>`:''}
    <div class="mbTgt">${(()=>{
      const bits=targetBits(j);
      if(!bits.length)return '目标 <b>能开机就行</b>';
      return '目标 '+bits.map(b=>`<i class="tchip">${b}</i>`).join('');
    })()}</div>
    <div class="mbChk${fails.length?'':' pass'}">${
      fails.length?(fails.slice(0,3).map(f=>'✕ '+f.m).join('　')+(fails.length>3?`　等 ${fails.length} 项`:'')):'✓ 装机检查全部通过'}</div>`;
  bar.querySelectorAll('[data-sw]').forEach(b=>b.onclick=e=>{e.stopPropagation();switchJob(+b.dataset.sw);});
  let _bx=null,_by=null;
  bar.ontouchstart=e=>{const t=e.touches[0];_bx=t.clientX;_by=t.clientY;};
  bar.ontouchend=e=>{
    if(_bx==null)return;
    const t=e.changedTouches[0],dx=t.clientX-_bx,dy=t.clientY-_by;
    _bx=null;
    if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.6){switchJob(dx<0?1:-1);}
  };
  bar.onclick=()=>{
    if(isMobile()){mViewSet('checks');return;}
    const r=document.getElementById('panelRight');
    if(r)r.scrollIntoView({behavior:'smooth',block:'start'});
  };
}
function renderModes(){
  const items=[['jobs','工单',state.jobs.filter(j=>j.status==='open').length],
               ['shop','商店',0],['inv','仓库',state.inv.length],['soft','软件库',0]];
  document.getElementById('modes').innerHTML=items.map(([k,n,c])=>
    `<button data-panel="${k}" class="${state.panel===k?'on':''}">${n}${c?`<span class="cnt">${c}</span>`:''}</button>`).join('');
  document.querySelectorAll('#modes button').forEach(b=>b.onclick=()=>selectLeftPanel(b.dataset.panel));
}
// 底栏商店和工单页里的商店使用同一份分类、筛选和工单。没接单也可以备货。
function selectLeftPanel(panel){
  const changed=state.panel!==panel;
  if(changed){
    state.panel=panel;
    filt=defaultFilt();
    shopLimit=40;
    if(tutOn()){
      const step=coachStep();
      if(step)_coachSyncPage(step);
    }
    save();
  }
  forceDocsView();
  renderAll();
  if(isMobile()||changed)window.scrollTo(0,0);
}
/* ===== 新手清单：跟着操作自动打勾，做完自动收起 ===== */
const TUT_STEPS=[
  {k:'accept', n:'接一单',   d:'在工单里点粉色「接受」，工作台就会亮起来'},
  {k:'buy',    n:'进一个件', d:'在商店点「新」或「二手」，货会放进仓库'},
  {k:'install',n:'装上工作台', d:'点工作台上的空槽位，跳到仓库后点「装上」'},
  {k:'checks', n:'检查变绿', d:'右侧兼容性检查的红叉要全部消掉，机器才开得了机'},
  {k:'deliver',n:'交付第一单', d:'检查通过后点「交付」，按配件成本和手工费结账'},
  {k:'close',  n:'打烊',     d:'当天单子处理完，点右上「打烊」进下一天'}
];
function tutDone(){
  const t=state.tut||(state.tut={done:{},hidden:false});
  const d=Object.assign({},t.done);
  const j=state.activeId?job():null;
  /* 交付之后工作台会清空，这时候 checks() 当然全是缺件——不能让「检查变绿」重新变红，
     否则交完单引导还会把人拽回检查页，清单也永远卡在第 4 步 */
  d.checks=!!(d.deliver||(j&&checks().every(c=>c.ok||c.soft)));
  return d;
}
function tutProgress(){
  const d=tutDone();let n=0;
  TUT_STEPS.forEach(s=>{if(d[s.k])n++;});
  return {n,total:TUT_STEPS.length,cur:TUT_STEPS.find(s=>!d[s.k])};
}
/* ===== 傻瓜式引导：按装机顺序一步步带，聚光灯打在下一步该点的地方 ===== */
const TUT_PARTS=[
  {cat:'mb',     slot:'mb',     label:'主板',  buy:'先装主板。这单要 LGA1150 的板子，别买错接口。',
   inst:'点「主板」空槽位，去仓库挑一块 LGA1150 的。'},
  {cat:'cpu',    slot:'cpu',    label:'CPU',   buy:'CPU 用 i5-4590，一百二左右，核显够剪 1080p。',
   inst:'点「CPU」槽位，把它装上。'},
  {cat:'cooler', slot:'cooler', label:'散热器',buy:'装散热前先涂硅脂……省这一步要出事。',
   inst:'点「散热器」槽位装上。'},
  {cat:'ram',    slot:'ram',    label:'内存',  buy:'内存一条 DDR3 8G 就够了，插第 2 槽。',
   inst:'点「内存槽」的空位装上。'},
  {cat:'disk',   slot:'disk',   label:'硬盘',  buy:'SATA 120G 起，装系统够用。',
   inst:'点 M.2 或 SATA 空槽位，把盘装上。'},
  {cat:'psu',    slot:'psu',    label:'电源',  buy:'300W 以上就行，线先接好。',
   inst:'点「电源」槽位装上。'},
  {cat:'case',   slot:'case',   label:'机箱',  buy:'该把主板装进机箱了，显卡最后再插。',
   inst:'点「机箱」槽位，把整机装进箱子。'},
  {cat:'gpu',    slot:'gpu',    label:'显卡',  buy:'机箱装好再插显卡。这单核显够用，不用买。',
   inst:'点「显卡」槽位插上。'}
];
const SLOT_SEL={case:'[data-k="case"]',mb:'[data-k="mb"]',cpu:'[data-k="cpu"]',cooler:'[data-k="cooler"]',
  psu:'[data-k="psu"]',ram:'#rowRam'};
/* ---------- 新手单的目标配置：不写死型号，按这个单子的硬性条件从货里挑 ----------
   以前引导只在商店里点亮「列表第一件」，于是主板永远指到最便宜的 H61（LGA1155）——
   跟 i5-4590 的 LGA1150 插槽对不上，玩家照着买，装到检查那一步才发现红叉。
   现在每一步都先算出一件真正能用的件，再把它指出来。 */
const TUT_Q={case:'MATX',mb:'LGA1150',cpu:'',cooler:'',ram:'DDR3 8G',disk:'SATA SSD 120G',psu:'300W'};
/* 关键词先按分类的常用词收窄；万一那件货不在收窄后的列表里（型号名不含该词），
   就退到整名，最后退到不筛——保证引导指的那一件始终能点到。 */
function tutBuyQuery(cat){
  const p=tutPick(cat),base=TUT_Q[cat]||'';
  if(!p)return base;
  /* 固定型号优先：搜索框直接写死型号名，货架上就只剩这一件，不会点错 */
  const pin=tutPinPick(cat);
  if(pin)return pin.n;
  const saved=filt.q;
  const has=q=>{filt.q=q;let ok=false;try{ok=currentList().some(x=>x.n===p.n);}catch(e){ok=false;}filt.q=saved;return ok;};
  if(has(base))return base;
  if(has(p.n))return p.n;
  return '';
}
/* 引导固定用这几件：按型号名钉死，价格怎么抖都不会换人。
   以前是「同一条件下最便宜的那件」，货架一改就换一颗，台词/框跟玩家买的对不上。 */
const TUT_PIN={
  cpu:   ['Intel Core i5-4590','Intel Core i5-4460','Intel Xeon E3-1226 v3'],
  mb:    ['华硕 H81M-K','华硕 B85M-G','微星 H81M-P33'],
  cooler:['原装散热 Intel 下压','超频三 青鸟四'],
  ram:   ['光威 DDR3 1600 8G 单条','协德 DDR3 1600 8G 单条'],
  disk:  ['铠侠 SATA SSD 120G','梵想 SATA SSD 120G'],
  psu:   ['爱国者 ES 300W','航嘉 MVP 300W'],
  case:  ['九尾狐 U1','积至 家悦X1']
};
/* 固定型号只是「优先」，不能盖过兼容性：以前这里一按名字就返回，
   结果把 65W 的下压散热钉给了一颗需要 71W 的 i5-4590，装完检查红叉，
   玩家还得自己回去退换。现在先验一遍这件的硬指标，不合格就顺位下一件，
   都不合格就交给下面按条件挑。 */
function tutPinOk(cat,x){
  if(!x)return false;
  try{
    if(cat==='cpu')return x.s==='LGA1150'&&x.ig===1;
    if(cat==='mb')return x.s==='LGA1150'&&x.m==='DDR3'&&x.dimm>=2;
    if(cat==='ram')return x.m==='DDR3'&&x.cap>=8;
    if(cat==='disk')return x.kind==='sata'&&x.cap>=120;
    if(cat==='psu')return x.w>=300;
    if(cat==='cooler'){
      const cpu=tutBest('cpu');
      return (!cpu||x.cap>=coolNeed(cpu))&&!x.rad;
    }
    if(cat==='case'){
      const mb=tutBest('mb'),cl=tutBest('cooler');
      const ff=mb?mb.ff:'MATX',needH=cl?cl.h:155;
      return x.ff.indexOf(ff)>=0&&x.bay>=1&&x.mc>=needH;
    }
  }catch(e){return false;}
  return true;
}
function tutPinPick(cat){
  const arr={cpu:C,mb:B,ram:M,disk:ST,psu:P,case:K,cooler:H}[cat];
  if(!arr)return null;
  const has=x=>x.u!=null||x.p!=null;
  const list=TUT_PIN[cat]||[];
  for(let i=0;i<list.length;i++){
    const it=arr.find(x=>x.n===list[i]&&has(x));
    if(it&&tutPinOk(cat,it))return it;
  }
  return null;
}
function tutBest(cat){
  const price=x=>(x.u!=null?x.u:(x.p!=null?x.p:Infinity));           /* 优先二手 */
  const has=x=>x.u!=null||x.p!=null;
  const pick=(arr,f)=>{const l=arr.filter(x=>has(x)&&f(x)).sort((a,b)=>price(a)-price(b));return l[0]||null;};
  /* CPU 这步的台词和语音都写死了「i5-4590」，所以指针必须也落在 i5-4590 上。
     以前这里是「i5-4590 或任何 LGA1150 带核显 3000 分」混在一起按价格排序，
     于是 92 块的 Xeon E3-1226 v3 排到了 105 块的 i5-4590 前面 ——
     嘴上说 i5-4590，框却框在 E3 上。 */
  if(cat==='cpu'){
    const exact=C.find(x=>x.n==='Intel Core i5-4590'&&has(x));
    if(exact)return exact;
    return pick(C,x=>x.s==='LGA1150'&&x.ig===1&&x.cs>=3000);
  }
  if(cat==='mb')return pick(B,x=>x.s==='LGA1150'&&x.m==='DDR3'&&x.dimm>=2);
  if(cat==='case'){
    const mb=tutBest('mb'),ff=mb?mb.ff:'MATX';
    /* 引导用的机箱必须装得下这一单会买的散热器，否则装到一半卡住 */
    const cl=tutBest('cooler'),needH=cl?cl.h:155;
    const fit=x=>x.ff.indexOf(ff)>=0&&x.bay>=1;
    return pick(K,x=>fit(x)&&x.mc>=needH) || pick(K,x=>fit(x));
  }
  if(cat==='cooler'){
    const cpu=tutBest('cpu'),need=coolNeed(cpu);
    return pick(H,x=>x.cap>=need&&!x.rad);
  }
  if(cat==='ram')return pick(M,x=>x.m==='DDR3'&&x.cap>=8);
  if(cat==='disk')return pick(ST,x=>x.kind==='sata'&&x.cap>=120);
  if(cat==='psu')return pick(P,x=>x.w>=300);
  return null;
}
function tutPick(cat){
  const pin=tutPinPick(cat);
  if(pin)return pin;
  return tutBest(cat);
}
/* 引导文案按「算出来的那件」写，玩家看到的就是要点的东西 */
function tutBuyText(cat){
  const p=tutPick(cat);
  const t=TUT_PARTS.find(x=>x.cat===cat);
  if(!p)return t?t.buy:'';
  const used=p.u!=null;
  const price=money(used?p.u:p.p);
  const how=used?'二手':'全新';
  const T={
    mb:'这单要 LGA1150 的板子，挑一块便宜靠谱的就行。',
    cpu:'CPU 用 i5-4590，够剪 1080p 了。',
    ram:'来一条 DDR3 8G，插第 2 槽。',
    cooler:'散热选个压得住的普通塔式就行。',
    disk:'硬盘拿个 120G 以上的 SSD。',
    psu:'电源 300W 以上就够。',
    case:'机箱要装得下板子和散热，别买太小。',
    gpu:'这单核显够用，不用买显卡。'
  };
  /* 只有 CPU 这句点了名。万一货架上没有 i5-4590 了（价格表一改就可能），
     就把型号换成实际挑中的那件，别让玩家拿「i5-4590」去照着一颗别的 CPU 点。 */
  if(cat==='cpu'&&p.n!=='Intel Core i5-4590'){
    return `CPU 用 ${p.n}（${how} ${price}），够剪 1080p 了。`;
  }
  return T[cat]||'挑一件合适的就行。';
}
/* ===== 新手引导：一张写死的线性步骤表 =====
   以前每一步都在 DOM 里现算「现在该显示什么、要不要滚、滚哪个容器」，
   目标一换、列表一滚，就会出现「框指错件 / 往反方向滚 / 不该滚也在滚」。
   现在整条引导就是下面这张表：从上往下走，做完一步指针挪一格，永不回头。
   每一步只声明四件事：在哪个视口/面板、搜什么、指哪个控件、怎么滚动。
   done() 只回答「这一步做完没有」，不参与任何页面判断。 */
function tutOn(){
  return !!(state&&state.day===1&&state.tut&&!state.tut.guideOff);
}
/* 引导点名要买的那件在不在（仓库或台面上）——按型号核对，
   不是「买过这个分类」就算，避免买错一件 4G 内存也把 8G 的步骤跳过。 */
function tutWanted(cat){
  try{const p=tutPick(cat);return p?p.n:'';}catch(e){return '';}
}
function tutInBuild(cat,want){
  try{
    if(!want)return false;
    if(cat==='ram')return build.rams.some(r=>r&&r.part&&r.part.n===want);
    if(cat==='m2')return build.m2.some(r=>r&&r.part&&r.part.n===want);
    if(cat==='sata')return build.sata.some(r=>r&&r.part&&r.part.n===want);
    if(cat==='disk')return build.m2.concat(build.sata).some(r=>r&&r.part&&r.part.n===want);
    return !!(build[cat]&&build[cat].part&&build[cat].part.n===want);
  }catch(e){return false;}
}
/* 步骤完成用「按过的记录」判断，不看台面现况：
   交付后 build 会清空，拿 build 判断会让引导从头再走一遍。
   买错/装错的拦截放在记录写入的那一刻（见购买确认与安装处理）。 */
function tutHas(cat){
  const t=state.tut||{};
  return !!((t.bought&&t.bought[cat])||(t.parts&&t.parts[cat]));
}
function tutHasPart(cat){
  const t=state.tut||{};
  return !!(t.parts&&t.parts[cat]);
}
function tutBuyEl(cat){
  const q=tutPick(cat);
  if(q){
    const kind=q.u!=null?'used':'new';
    const el=document.querySelector(`[data-buy="${q.n}"][data-kind="${kind}"]`)
      ||document.querySelector(`[data-buy="${q.n}"]`);
    if(el)return el;
  }
  return document.querySelector('[data-buy]');
}
function tutInvEl(cat){
  const t=state.tut||{};
  const all=(state.inv||[]).filter(x=>x.cat===cat&&!x.broken);
  if(!all.length)return null;
  let inv=null;
  if(t.buyUid&&t.buyUid[cat])inv=all.find(x=>String(x.uid)===String(t.buyUid[cat]))||null;
  if(!inv){
    /* 没有记录（旧存档）就按引导算出来的型号找，别指到开局存货里的另一件 */
    let want='';try{const p=tutPick(cat);want=p?p.n:'';}catch(e){}
    if(want)inv=all.find(x=>x.part&&x.part.n===want)||null;
  }
  if(!inv)inv=all[0];
  const b=document.querySelector(`[data-install="${inv.uid}"]`);
  return (b&&b.offsetParent!==null)?b:null;
}
function tutPasteDone(){
  const t=state.tut||{};
  return !!((t.done&&t.done.paste)||build.paste||(t.parts&&t.parts.cooler));
}
function tutDeliverEl(){
  const vis=x=>!!(x&&x.getBoundingClientRect&&x.getBoundingClientRect().width>0);
  const a=document.getElementById('abDeliver'),b=document.getElementById('btnDeliver');
  return vis(a)?a:(vis(b)?b:(a||b));
}
/* ===== 固定程序（2026-11-07 用户确认）=====
   这张表、每步的滚动策略和文案就此固定：以后除非用户明确要求改引导，
   不要再调步骤顺序、时长、滚动或文字。 */
const TUT_SCRIPT=[
  {k:'accept', view:'docs', panel:'jobs',
   title:'先接一单',
   text:'老同学这台剪辑机挂在「工单」里。点粉色的「接受」，工作台就归你了。',
   sel:()=>document.querySelector('[data-accept]'), scroll:'center',
   done:()=>!!(state.activeId||(state.tut&&state.tut.done&&state.tut.done.accept))},

  {k:'buy:mb', view:'docs', panel:'shop', cat:'mb', buy:1,
   title:'买主板', text:()=>tutBuyText('mb'),
   sel:()=>tutBuyEl('mb'), scroll:'center', done:()=>tutHas('mb')},
  {k:'install:mb', view:'docs', panel:'inv', cat:'mb',
   title:'装上主板', text:'点这件右边的「装上」，主板就上台面了。',
   sel:()=>tutInvEl('mb'), scroll:'center', done:()=>tutHasPart('mb')},

  {k:'buy:cpu', view:'docs', panel:'shop', cat:'cpu', buy:1,
   title:'买 CPU', text:()=>tutBuyText('cpu'),
   sel:()=>tutBuyEl('cpu'), scroll:'center', done:()=>tutHas('cpu')},
  {k:'install:cpu', view:'docs', panel:'inv', cat:'cpu',
   title:'装上 CPU', text:'点「装上」，CPU 会插到主板插槽里。',
   sel:()=>tutInvEl('cpu'), scroll:'center', done:()=>tutHasPart('cpu')},

  {k:'paste', view:'bench',
   title:'涂硅脂',
   text:'CPU 装好了，不涂硅脂等于白装。点「涂硅脂」，挤一点，薄薄抹开。',
   sel:pasteClickEl, scroll:'center', done:()=>tutPasteDone()},

  {k:'buy:cooler', view:'docs', panel:'shop', cat:'cooler', buy:1,
   title:'买散热器', text:()=>tutBuyText('cooler'),
   sel:()=>tutBuyEl('cooler'), scroll:'center', done:()=>tutHas('cooler')},
  {k:'install:cooler', view:'docs', panel:'inv', cat:'cooler',
   title:'压上散热器', text:'点「装上」，散热器压到涂好硅脂的 CPU 上。',
   sel:()=>tutInvEl('cooler'), scroll:'center', done:()=>tutHasPart('cooler')},

  {k:'buy:ram', view:'docs', panel:'shop', cat:'ram', buy:1,
   title:'买内存', text:()=>tutBuyText('ram'),
   sel:()=>tutBuyEl('ram'), scroll:'center', done:()=>tutHas('ram')},
  {k:'install:ram', view:'docs', panel:'inv', cat:'ram',
   title:'插内存', text:'点「装上」，内存条会插进主板的内存槽。',
   sel:()=>tutInvEl('ram'), scroll:'center', done:()=>tutHasPart('ram')},

  {k:'buy:disk', view:'docs', panel:'shop', cat:'disk', buy:1,
   title:'买硬盘', text:()=>tutBuyText('disk'),
   sel:()=>tutBuyEl('disk'), scroll:'center', done:()=>tutHas('disk')},
  {k:'install:disk', view:'docs', panel:'inv', cat:'disk',
   title:'装硬盘', text:'点「装上」，系统盘就位。',
   sel:()=>tutInvEl('disk'), scroll:'center', done:()=>tutHasPart('disk')},

  {k:'buy:psu', view:'docs', panel:'shop', cat:'psu', buy:1,
   title:'买电源', text:()=>tutBuyText('psu'),
   sel:()=>tutBuyEl('psu'), scroll:'center', done:()=>tutHas('psu')},
  {k:'install:psu', view:'docs', panel:'inv', cat:'psu',
   title:'装电源', text:'点「装上」，先把电源接好，整机才能进箱。',
   sel:()=>tutInvEl('psu'), scroll:'center', done:()=>tutHasPart('psu')},

  {k:'buy:case', view:'docs', panel:'shop', cat:'case', buy:1,
   title:'买机箱', text:()=>tutBuyText('case'),
   sel:()=>tutBuyEl('case'), scroll:'center', done:()=>tutHas('case')},
  {k:'install:case', view:'docs', panel:'inv', cat:'case',
   title:'装进机箱', text:'点「装上」，整机进箱，这一单就装完了。',
   sel:()=>tutInvEl('case'), scroll:'center', done:()=>tutHasPart('case')},

  {k:'deliver', view:'checks', panel:'checks',
   title:'检查后交付',
   text:'红叉应该都消掉了。点下面的「交付」，当场收钱。',
   sel:tutDeliverEl, scroll:'none',
   done:()=>!!(state.tut&&state.tut.done&&state.tut.done.deliver)},

  {k:'close', view:'docs', panel:'jobs',
   title:'打烊',
   text:'今天的单做完了。点右上角「打烊」，收店回家。',
   sel:()=>document.getElementById('btnClose'), scroll:'none',
   done:()=>!!(state.tut&&state.tut.done&&state.tut.done.close)}
];
/* 老存档迁移：从当前工作台倒推出「哪几件已经装上过」，
   免得中途存档的玩家一升级又被要求重装一件已经装好的主板。 */
let _tutSynced=false;
function tutSyncBuild(){
  if(_tutSynced)return;
  _tutSynced=true;
  try{
    const t=state.tut;if(!t)return;
    t.bought=t.bought||{};t.parts=t.parts||{};
    if(typeof build==='undefined'||!build)return;
    if(build.mb&&build.mb.part)t.parts.mb=true;
    if(build.cpu&&build.cpu.part)t.parts.cpu=true;
    if(build.cooler&&build.cooler.part)t.parts.cooler=true;
    if((build.rams||[]).some(Boolean))t.parts.ram=true;
    if((build.m2||[]).some(Boolean)||(build.sata||[]).some(Boolean))t.parts.disk=true;
    if(build.psu&&build.psu.part)t.parts.psu=true;
    if(build.case&&build.case.part)t.parts.case=true;
    if(state.activeId){t.done=t.done||{};t.done.accept=true;}
  }catch(e){}
}
/* 指针就是「第一件还没做完的事」：表里顺序固定，所以永远只会往后走 */
function tutCurrent(){
  if(!tutOn())return null;
  tutSyncBuild();
  for(let i=0;i<TUT_SCRIPT.length;i++){
    const s=TUT_SCRIPT[i];
    let done=false;
    try{done=!!s.done();}catch(e){done=false;}
    if(!done){
      const out=Object.assign({},s);
      if(typeof s.title==='function')out.title=s.title();
      if(typeof s.text==='function')out.text=s.text();
      return out;
    }
  }
  return null;
}
function tutScrollTop(resetWindow){
  if(resetWindow!==false){try{window.scrollTo(0,0);}catch(e){}}
  try{
    ['leftBody','panelLeft'].forEach(function(id){
      const el=document.getElementById(id);
      if(el){el.scrollTop=0;el.scrollLeft=0;}
    });
    const main=document.querySelector('main');if(main&&main.scrollTop)main.scrollTop=0;
  }catch(e){}
}
/* 引导定位与滚动共用同一目标，切换步骤时取消上一段滚动。 */
let _tutScrollRAF=0,_tutScrollTok=0;
function tutStopScroll(){
  _tutScrollTok++;
  if(_tutScrollRAF){try{cancelAnimationFrame(_tutScrollRAF);}catch(e){}_tutScrollRAF=0;}
  try{_coachFrozen=false;}catch(e){}
}
function tutSmoothCenter(el,key,covered=false){
  if(!el?.isConnected||!el.getClientRects().length)return;
  const viewport=window.innerHeight;
  let top=0,bottom=viewport;
  for(const bar of document.querySelectorAll('header,#mobileBar')){
    if(['sticky','fixed'].includes(getComputedStyle(bar).position))top=Math.max(top,bar.getBoundingClientRect().bottom);
  }
  const guide=document.querySelector('#tutGal.on,#tutGal.resting');
  if(guide)bottom=Math.min(bottom,guide.getBoundingClientRect().top);
  let box=el.parentElement;
  while(box&&box!==document.body){
    if(/^(auto|scroll)$/.test(getComputedStyle(box).overflowY)&&box.scrollHeight>box.clientHeight+1)break;
    box=box.parentElement;
  }
  const local=box&&box!==document.body;
  if(local){
    const rect=box.getBoundingClientRect();
    top=Math.max(top,rect.top);
    bottom=Math.min(bottom,rect.bottom);
  }
  const target=el.getBoundingClientRect();
  const row=el.closest('.item')?.getBoundingClientRect();
  // 空间足够时让整行型号和价格一起入镜；矮屏首先保证按钮可操作。
  const r=row&&row.height<=bottom-top-20?row:target;
  const gap=Math.min(10,Math.max(0,(bottom-top-r.height)/2));
  if(r.top>=top+gap-1&&r.bottom<=bottom-gap+1)return;
  const root=local?box:document.scrollingElement;
  const cur=root.scrollTop;
  const want=Math.round(Math.max(0,Math.min(root.scrollHeight-root.clientHeight,cur+(r.top+r.bottom-top-bottom)/2)));
  const dist=want-cur;
  if(Math.abs(dist)<2)return;
  // 矮屏首次显示时，按钮若被引导卡或固定栏挡住，就在同一帧定位完毕。
  if(covered||reducedMotion()||target.top<top||target.bottom>bottom){
    root.scrollTop=want;
    return;
  }
  const tok=++_tutScrollTok;
  _coachFrozen=true;
  const start=performance.now();
  const move=now=>{
    if(tok!==_tutScrollTok)return;
    if(!el.isConnected||_coachKey!==key){tutStopScroll();return;}
    const t=Math.min(1,(now-start)/320);
    root.scrollTop=Math.round(cur+dist*(1-Math.pow(1-t,3)));
    positionCoach(el);
    if(t<1)_tutScrollRAF=requestAnimationFrame(move);
    else{_tutScrollRAF=0;_coachFrozen=false;}
  };
  _tutScrollRAF=requestAnimationFrame(move);
}
/* 进入一步时一次性把页面摆好：视口 / 面板 / 分类 / 搜索词 / 回顶。
   这里不做「要不要滚」的判断——买东西一律列表回顶，单件货自然就在页眉下面。 */
let _tutEnterKey='';
function setGuideLayout(step){
  document.body.classList.toggle('tut-run',!!step);
  document.body.classList.toggle('tut-buying',!!step&&step.k!=='deliver'&&step.k!=='close');
}
function tutSetPanel(step){
  let dirty=false;
  if(step.view&&typeof isMobile==='function'&&isMobile()){
    if(typeof mView!=='undefined'&&mView!==step.view){try{mViewSet(step.view,true);dirty=true;}catch(e){}}
  }
  if(step.panel&&step.panel!=='checks'&&state.panel!==step.panel){state.panel=step.panel;dirty=true;}
  if(step.cat&&curCat!==step.cat){curCat=step.cat;dirty=true;}
  if(step.buy){
    if((typeof shopLimit!=='undefined')&&(shopLimit||0)<40)shopLimit=40;
    let q='';
    try{q=tutBuyQuery(step.cat);}catch(e){q='';}
    try{filt=defaultFilt();filt.q=q;shopFilterOpen[_filterKey()]=false;dirty=true;}catch(e){}
  }else if(step.k&&step.k.indexOf('install:')===0){
    /* 仓库里不能留着上一步的搜索词：那会把刚买的件筛没 */
    try{filt=defaultFilt();dirty=true;}catch(e){}
  }
  return dirty;
}
function tutEnter(step,action=false){
  const changed=step&&_tutEnterKey!==step.k;
  if(changed)_tutEnterKey=step.k;
  const dirty=changed&&tutSetPanel(step);
  if(dirty||action){save();renderAll();}
  if(!changed)return;
  // 首次进商店不继承工单页的滚动距离。之后只在目标被挡住时调整位置。
  const center=step.scroll==='center'&&isMobile();
  tutScrollTop(!center||step.k==='buy:mb');
}

// 确认框或特写还挡着画面时，一次排完新列表、商品卡和滚动位置。
// 这一步只做布局，收起遮罩时再交还触控、切换立绘和播放下一句。
function prepareGuideStep(){
  const step=coachStep();
  const g=document.querySelector('#tutGal.resting');
  if(g&&step&&g.dataset.step!==step.k)g.classList.add('changing');
  tutEnter(step,true);
  if(!step||!g)return;
  const el=step.sel();
  if(!el)return;
  coachGlow(el);
  if(step.scroll==='center')tutSmoothCenter(el,step.k,true);
}
// 直接点工单上的「接受」或关闭动效时，没有遮罩，整次换步在本帧完成。
function advanceGuide(){
  coachHide(true);
  prepareGuideStep();
  coachRefresh(true);
}

/* 引导进行中时，商店里那件目标货加个「按这个买」标记 */
function tutMarkItem(cat,x){
  const t=state.tut;
  if(!t||t.guideOff||t.hidden||state.day>1||t.bought&&t.bought[cat])return '';
  const p=tutPick(cat);
  return (p&&p.n===x.n)?' tut-hit':'';
}
/* 硬盘看买的是 NVMe 还是 SATA，指向对应那一排里第一个空槽位 */
function diskSlotEl(){
  const it=state.inv.find(x=>x.cat==='disk'&&!x.broken);
  const m2=it&&it.part&&it.part.kind==='m2';
  const row=document.getElementById(m2?'rowM2':'rowSata');
  if(!row)return null;
  return row.querySelector('.slot:not(.filled):not(.locked):not(.dis)')||row.querySelector('.slot')||row;
}
/* 装件步骤：件还在仓库里、又已经切到仓库页时，直接指「装上」那颗按钮，
   否则玩家点完槽位跳过来会不知道下一步该点哪里 */
function tutInstallEl(it){
  if(state.panel==='inv'&&it&&it.cat){
    const inv=state.inv.find(x=>x.cat===it.cat&&!x.broken);
    if(inv){
      const b=document.querySelector(`[data-install="${inv.uid}"]`);
      if(b&&b.offsetParent!==null)return b;   /* 只认真的显示出来的按钮 */
    }
  }
  if(it.cat==='disk')return diskSlotEl();
  const sel=SLOT_SEL[it.slot];
  const box=sel?document.querySelector(sel):null;
  if(box){
    if(box.classList&&box.classList.contains('slot')){
      /* 空槽位上并存「仓库 / 商店」两个按钮：引导只放行「仓库」，
         整个槽位都框住的话，点商店也能穿过去，然后流程就断了 */
      const inv=box.querySelector('[data-go="inv"]');
      return inv||box;
    }
    /* 内存是一整排槽位：指第一个真正能插的空位，别指整排（点整排没反应） */
    const empty=box.querySelector('.slot:not(.filled):not(.locked):not(.dis)');
    if(empty)return empty;
  }
  return box||document.querySelector('#benchBox');
}
function tutParts(){const t=state.tut||(state.tut={done:{},hidden:false});t.bought=t.bought||{};t.parts=t.parts||{};return t;}
let _coachKey=null,_coachRetry=null,_coachEl=null,_coachPageSig='';
/* 线性节拍用（必须声明：脚本是严格模式，未声明赋值会抛错，导致引导画不出来） */


/* 引导锁：第一天引导没走完时，只能点引导指的控件 */
function tutLocked(){
  try{
    /* 标题页、加载页阶段不算新手期：这时必须能点「开始新游戏」 */
    const scr=document.getElementById('titleScr');
    if(scr&&!scr.classList.contains('hide'))return false;
    if(document.getElementById('startLoad'))return false;
    if(state.day!==1)return false;
    const tu=state.tut||{};
    if(tu.guideOff)return false;
    /* 装机实拍层播放期间先别启用点击锁：它盖住全屏，锁只会让玩家白点并弹错提示。
       等实拍层收起、coachRefresh 重新画下一步后，锁自然恢复。 */
    if(typeof _benchDemoOn!=='undefined'&&_benchDemoOn)return false;
    /* 还有步骤 = 引导中；但「步骤还在、卡却被收掉了」时绝不能锁：
       否则玩家点什么都弹「先跟着旺财的提示操作」，而屏幕上根本没有提示。 */
    const c=document.getElementById('coach');
    if(!c||!c.classList.contains('on'))return false;
    const st=coachStep();
    if(!st)return false;
    /* 打烊这一步不锁：单已经做完，玩家可以先翻仓库/商店再打烊 */
    if(tutFree())return false;
    return true;
  }catch(e){return false;}
}
function tutFree(){
  /* 打烊这一步不锁：单已经做完，玩家可以先翻仓库/商店/设置再打烊 */
  try{const s=coachStep();return !!(s&&s.k==='close');}catch(e){return false;}
}
function tutTargetEl(){
  try{const s=coachStep();if(!s||typeof s.sel!=='function')return null;return s.sel();}catch(e){return null;}
}
/* 新手期间严格锁：只有「引导指的那一个控件」可以点，其余点击一律拦掉 */
document.addEventListener('click',function(e){
  try{
    if(typeof tutLocked!=='function'||!tutLocked())return;
    const t=e.target;
    if(!t||!t.closest)return;
    /* 剧情/微信/接单卡/引导/弹窗/设置 都属于「引导允许的界面」 */
    if(t.closest('#coach,#tutGal,#tutPortrait,#mask,#setSheet,#btnMute,#btnSet,#dbgPanel,#dbgFinishTut,.tutActs,'+
                 '#plotEvent,#chatPop,#storyPop,#dayOverlay'))return;
    const tgt=(typeof tutTargetEl==='function')?tutTargetEl():null;
    if(tgt&&(tgt===t||tgt.contains(t)))return;
    /* 允许滚动容器本身，避免整页卡死 */
    if(t.closest('#leftBody,#storeList,.list,.wxBody,#chatBody')){ /* 列表内滚动仍可触发，但点具体控件会被下面拦 */ }
    e.stopPropagation();e.preventDefault();
    try{if(typeof toast==='function')toast('先跟着旺财的提示操作');}catch(x){}
  }catch(err){}
},true);
/* 旧的引导锁监听已删除：它只看 #coach（桌面卡），手机上永远不生效，
   现在统一由前面那条「新手严格锁」负责，避免两套判定互相打架。 */

/* 引导画框时所在的「页面指纹」：面板 / 手机页签 / 分类 / 在施工单。
   任何一个变了，旧框就必须先消失，不能让它挂在新页面上等重画。 */
function _coachSig(){
  try{return [state.panel,typeof mView==='undefined'?'':mView,curCat,state.activeId||''].join('|');}catch(e){return '';}
}
/* 「工作台」在两种壳里不是一个东西：电脑端是中间那栏，手机端是底部页签。
   判断「在不在工作台」和「把框打在哪」都得两边都认，否则手机上永远判成「不在」。 */
function onBenchView(){
  try{if(typeof isMobile==='function'&&isMobile())return (typeof mView!=='undefined'&&mView==='bench');}catch(e){}
  return !!(typeof state!=='undefined'&&state&&state.panel==='bench');
}
function benchTabEl(){
  return document.querySelector('#mNav button[data-view="bench"]')||document.querySelector('#modes button[data-panel="bench"]');
}
/* 涂硅脂真正的可点位置：#btnPaste 那颗按钮 → 台面实拍图上的 CPU → 兜底整个台面 */
function pasteClickEl(){
  const b=document.getElementById('btnPaste');
  if(b)return b;
  const im=document.querySelector('#art2d .benchPhotoBox img');
  return im||document.getElementById('art2d');
}
function coachStep(){
  /* 只看那张写死的表：第几件没做完就是哪一步，不再探测 DOM、不再猜页面。 */
  return tutCurrent();
}

/* ---------- 旺财讲解员：立绘 + 语音 ---------- */
let _tutVid=null,_tutPose='';
/* 教程里的旺财姿态：买件/装件用工作装，检查/交付用认真脸，其余默认。 */
function tutPoseForStep(step){
  const k=(step&&step.k)||'';
  if(k==='checks'||k==='deliver')return 'serious';
  if(k.indexOf('install')===0)return 'default';
  if(k.indexOf('buy:')===0||k==='cpu_ig'||k==='paste'||k==='paste2')return 'work';
  return 'default';
}
function tutMountPose(step){
  const vid=document.getElementById('tutVid');
  if(!vid)return;
  const pose=tutPoseForStep(step);
  vid.dataset.pose=pose;
  const changed=pose!==_tutPose;
  _tutPose=pose;
  const uri=window.PORTRAIT_VIDEO?.['wangcai_'+pose];
  if(reducedMotion()||!uri){
    if(_tutVid){_tutVid.destroy();_tutVid=null;}
    // 清掉上一姿态的 WebGL 帧，再展示没有配套视频的原画。
    vid.width=144;vid.height=256;
    vid.style.background='url("'+SPRITES.wangcai[pose]+'") center bottom / contain no-repeat';
    return;
  }
  if(!_tutVid||changed){
    try{if(_tutVid)_tutVid.destroy();}catch(e){}
    _tutVid=null;
    if(typeof SpriteVid!=='undefined'){
      try{_tutVid=SpriteVid.mount(vid,'wangcai_'+pose,uri,SPRITES.wangcai[pose]);}catch(e){_tutVid=null;}
    }
  }
  if(_tutVid)_tutVid.play();
}
/* 角色留在引导卡内。按实际页签、交付栏高度和安全区调整卡片位置。 */
function tutFixedDock(){
  const g=document.getElementById('tutGal');
  if(!g.classList.contains('on'))return;
  let bottom=window.innerHeight;
  for(const bar of document.querySelectorAll('#mNav,#actionBar.on')){
    const rect=bar.getBoundingClientRect();
    if(getComputedStyle(bar).visibility==='hidden')continue;
    if(rect.height>0&&rect.top>0)bottom=Math.min(bottom,rect.top);
  }
  const gap=window.innerHeight-bottom+8;
  g.style.setProperty('--guide-gap',gap+'px');
  document.body.style.setProperty('--guide-reserve',Math.ceil(g.offsetHeight+gap)+'px');
}
function tutGalShow(step){
  if(Scene.busy()||document.querySelector('.mask.on,.ho-overlay,#startLoad,#chatPop,#plotEvent,#storyPop,#dayOpen,#diffPick,#storyCurtain.on'))return false;
  const g=document.getElementById('tutGal');
  const index=TUT_SCRIPT.findIndex(s=>s.k===step.k)+1;
  document.getElementById('guideTitle').textContent='旺财 · '+step.title;
  document.getElementById('guideCount').textContent=index+' / '+TUT_SCRIPT.length;
  document.getElementById('guideProgress').style.transform='scaleX('+index/TUT_SCRIPT.length+')';
  document.getElementById('tutText').textContent=step.text;
  const skip=document.getElementById('tutSkip');
  skip.hidden=false;
  skip.textContent=step.k==='close'?'知道了':'跳过引导';
  g.classList.toggle('resuming',g.classList.contains('resting')&&g.dataset.step===step.k);
  g.dataset.step=step.k;
  g.removeAttribute('inert');
  g.classList.remove('resting','changing');
  g.classList.add('on');
  document.body.classList.add('tut-guide-open');
  syncHd();
  tutFixedDock();
  tutMountPose(step);
  return true;
}
function tutGalHide(resting){
  const g=document.getElementById('tutGal');
  g.setAttribute('inert','');
  g.classList.toggle('resting',resting);
  g.classList.remove('on');
  if(_tutVid)_tutVid.pause();
  if(resting)return;
  g.classList.remove('changing','resuming');
  document.body.classList.remove('tut-guide-open');
  if(!tutOn())setGuideLayout(null);
  document.body.style.removeProperty('--guide-reserve');
}
function coachSay(key,text){
  if(!WCAudio.coachOn||WCAudio.muted||!VOL.voice||
     document.querySelector('#mask.on,#startLoad,#chatPop,#plotEvent,#storyPop,#setSheet,#hoOverlay,#dayOverlay'))return;
  const norm=String(key||'').split('@')[0];
  if(coachSay._lastKey===norm&&Date.now()-(coachSay._lastAt||0)<2500)return;
  if(WCAudio.say(norm,text)){
    coachSay._lastKey=norm;
    coachSay._lastAt=Date.now();
  }
}
function coachVoiceToggle(){
  if(WCAudio.muted||!VOL.voice){openSettings(true);return;}
  WCAudio.toggleCoach();
  if(!WCAudio.coachOn)return;
  const step=coachStep();
  coachSay._lastKey='';
  if(step)coachSay(step.k,step.text);
}
document.getElementById('tutVoice').onclick=coachVoiceToggle;

function coachHide(keepCard=false){
  // 短暂遮挡只暂停讲解。保留底部占位和商品行尺寸，避免交付栏闪现。
  const resting=!!(keepCard&&tutOn()&&document.querySelector('#tutGal.on,#tutGal.resting'));
  tutStopScroll();
  tutGalHide(resting);
  clearTimeout(coachSay._stepT);
  WCAudio.stopVoice('guide');
  document.getElementById('coach').classList.remove('on');
  document.body.classList.remove('coachOn');
  if(!resting)coachGlow(null);
  _coachKey=null;
  _coachEl=null;
}
let _coachGlowEl=null;
function coachGlow(el){
  if(_coachGlowEl===el)return;
  if(_coachGlowEl){
    _coachGlowEl.classList.remove('tut-glow');
    _coachGlowEl.closest('.item')?.classList.remove('guide-item');
  }
  _coachGlowEl=el;
  if(el){
    el.classList.add('tut-glow');
    el.closest('.item')?.classList.add('guide-item');
  }
}
function drawCoach(el,step){
  const c=document.getElementById('coach');
  if(_coachKey!==step.k||!document.getElementById('tutGal').classList.contains('on')){
    if(!tutGalShow(step))return;
    WCAudio.stopVoice('guide');
    _coachKey=step.k;
    clearTimeout(coachSay._stepT);
    coachSay._stepT=setTimeout(()=>{
      if(_coachKey===step.k&&coachStep()?.k===step.k)coachSay(step.k,step.text);
    },380);
  }
  coachGlow(el);
  // 先完成布局，再量目标位置。列表内容变化后重新定位，避免保留旧按钮的点击区域。
  document.body.classList.add('coachOn');
  if(step.scroll==='center'&&!_tutScrollRAF) tutSmoothCenter(el,step.k);
  if(!positionCoach(el)){
    c.classList.remove('on');
    if(!_coachRetry)_coachRetry=setTimeout(()=>{_coachRetry=null;coachRefresh();},120);
    return;
  }
  c.classList.add('on');
  _coachEl=el;
  _coachPageSig=_coachSig();
  coachScrollGuard();
  coachWatchScroll();
}
let _coachGeo="",_coachFrozen=false;
function positionCoach(el){
  let r;try{r=el.getBoundingClientRect();}catch(e){return false;}
  if(!r||!r.width)return false;
  /* 隐藏面板里的节点也有 rect（只是全 0 或跑偏），offsetParent 为 null 才是「真的没显示 */
  try{if(el.offsetParent===null&&el!==document.body)return false;}catch(e){}
  const pad=6,vw=window.innerWidth||390,vh=window.innerHeight||700;
  if(r.bottom<0||r.top>vh)return false;
  const hole=document.getElementById('coachHole');
  hole.style.left=(r.left-pad)+'px';hole.style.top=(r.top-pad)+'px';
  hole.style.width=(r.width+pad*2)+'px';hole.style.height=(r.height+pad*2)+'px';
  const L=r.left-pad,T=r.top-pad,R=r.right+pad,B=r.bottom+pad;
  const _geo=[L,T,R,B,vw,vh].join(",");
  if(_geo===_coachGeo)return true;
  _coachGeo=_geo;
  const sh=id=>document.getElementById(id);
  const put=(id,l,t,w,h)=>{
    const e=sh(id);if(!e)return;
    e.style.left=l+'px';e.style.top=t+'px';e.style.width=w+'px';e.style.height=h+'px';
  };
  put('csT',0,0,vw,Math.max(0,T));
  put('csB',0,Math.max(0,B),vw,Math.max(0,vh-B));
  put('csL',0,Math.max(0,T),Math.max(0,L),Math.max(0,B-T));
  put('csR',Math.max(0,R),Math.max(0,T),Math.max(0,vw-R),Math.max(0,B-T));
  return true;
}

/* 滚动后高亮位置会偏，跟着挪一下挡板和光圈 */
/* 引导期间禁止手动滑动页面：只拦手势和滚轮，不加遮罩，
   所以高亮件照样点得动；引导自己要滚时用 JS scrollIntoView，不受影响。 */
let _coachScrollGuard=false;
function coachScrollGuard(){
  if(_coachScrollGuard)return;
  _coachScrollGuard=true;
  const coachOn=()=>{const c=document.getElementById('coach');return !!(c&&c.classList.contains('on'));};
  const allow=e=>{
    const t=e.target;
    if(!t||!t.closest)return false;
    return !!t.closest('#tutGal,#dbgPanel,#setSheet,.mask.on,.ho-overlay');
  };
  const block=e=>{
    if(!coachOn()||tutFree()||allow(e))return;
    if(e.cancelable)e.preventDefault();
  };
  document.addEventListener('touchmove',block,{passive:false});
  window.addEventListener('wheel',block,{passive:false});
  /* 引导期间只放行「高亮的那个件」和引导卡本身，其它点击一律拦掉：
     以前玩家能点到筛选栏，一改筛选目标件就消失，引导直接走不下去 */
  const allowTap=e=>{
    const t=e.target;
    if(!t||!t.closest)return false;
    if(t.closest('#tutGal,#dbgPanel,#setSheet,#btnMute,#btnSet'))return true;
    /* 弹窗（确认购买 / 交付确认等）开着时必须能点，否则卡死在确认框里 */
    if(t.closest('.mask.on')||t.closest('#mask.on')||t.closest('.modal')||t.closest('.sheet'))return true;
    if(_coachEl&&_coachEl.contains&&_coachEl.contains(t))return true;
    return false;
  };
  const trapTap=e=>{
    if(!coachOn())return;
    if(tutFree())return;      /* 打烊步：整页都放行 */
    /* 任何全屏过场/弹窗开着时都不拦：结算、新一天、剧情、确认框，否则按钮点不动 */
    try{
      /* 结算/剧情这类整屏层打开时，台词卡必须收起来——
         以前只是「不刷新」，卡片就一层不落地压在结算卡上，把「继续」按钮挡住了。 */
      if(document.querySelector('#dayOverlay,#dayOpen,.dayopen,#storyPop,#plotEvent,#chatPop')){
        try{coachHide();}catch(e){}
        return;
      }
      if(document.querySelector('#mask.on'))return;
    }catch(err){}
    if(allowTap(e))return;
    e.stopPropagation();
    if(e.cancelable)e.preventDefault();
  };
  ['pointerdown','mousedown','touchstart','click'].forEach(ev=>{
    document.addEventListener(ev,trapTap,{capture:true,passive:false});
  });
  document.addEventListener('keydown',e=>{
    if(!coachOn()||tutFree())return;
    if(['ArrowDown','ArrowUp','PageDown','PageUp',' ','Spacebar'].indexOf(e.key)>=0)e.preventDefault();
  },{passive:false});
}

let _coachScrollBound=false;
function coachWatchScroll(){
  if(_coachScrollBound)return;
  _coachScrollBound=true;
  let raf=0,last=0;
  const redo=()=>{
    if(raf)return;
    raf=requestAnimationFrame(()=>{
      raf=0;
      const now=performance.now();
      if(_coachFrozen)return;     /* 引导正在自己滚：整个框冻结，别跟 */
      if(now-last<46)return;      /* 滚动中限到 ~20fps，别每帧都重排 */
      last=now;
      const c=document.getElementById('coach');
      if(!c||!c.classList.contains('on'))return;
      const step=coachStep&&coachStep();
      if(!step)return;
      let el=null;try{el=step.sel();}catch(e){}
      if(el&&el.getBoundingClientRect){
        if(!positionCoach(el))coachHide();
      }
    });
  };
  /* 滚动停下来后再精确对一次，保证最终位置严丝合缝 */
  let endT=0;
  const settle=()=>{
    clearTimeout(endT);
    endT=setTimeout(()=>{
      const c=document.getElementById('coach');
      if(!c||!c.classList.contains('on'))return;
      const step=coachStep&&coachStep();
      if(!step)return;
      let el=null;try{el=step.sel();}catch(e){}
      if(el&&el.getBoundingClientRect){if(!positionCoach(el))coachHide();}
    },150);
  };
  window.addEventListener('scroll',()=>{redo();settle();},{passive:true});
  const resized=()=>{
    if(!document.getElementById('tutGal').classList.contains('on'))return;
    tutStopScroll();
    tutFixedDock();
    coachRefresh();
  };
  window.addEventListener('resize',resized,{passive:true});
  if(window.visualViewport)window.visualViewport.addEventListener('resize',resized,{passive:true});
}
function coachReposition(step){
  const c=document.getElementById('coach');
  if(!c||!c.classList.contains('on'))return;
  let el=null;try{el=step.sel();}catch(e){}
  if(!el||typeof el.getBoundingClientRect!=='function')return;
  if(!positionCoach(el))coachHide();
}
function coachGo(step){
  let changed=false;
  const k=step.k||'';
  /* 只有「买件」类步骤才切到商店；接单回工单；装件/检查/交付不动面板，
     否则会把玩家想看的页面一直拽走 */
  if(k.indexOf('install:')===0){
    /* 装件步：面板切到仓库，同时把手机视图切回「单据」，
       否则仓库栏被 CSS 隐藏，装上按钮的 offsetParent 为 null，引导会退回到空槽位 */
    const hasInv=state.inv.some(x=>x.cat===step.cat&&!x.broken);
    if(hasInv){
      if(state.panel!=='inv'){state.panel='inv';curCat=step.cat;changed=true;}
      try{forceDocsView();}catch(e){}
    }
  }else if(k==='accept'||k==='close'){
    if(state.panel!=='jobs'){state.panel='jobs';changed=true;}
  }else if(k.indexOf('buy:')===0||k==='cpu_ig'||k==='cpu_slider'){
    if(state.panel!=='shop'){state.panel='shop';changed=true;}
    if(step.cat&&curCat!==step.cat){curCat=step.cat;shopLimit=40;filt=defaultFilt();
      filt=defaultFilt();changed=true;}
    /* 引导要走「带核显 / 性能滑块」时，把折叠的筛选区展开 */
    if((k==='cpu_ig'||k==='cpu_slider')&&!shopFilterState()){
      shopFilterOpen[_filterKey()]=true;changed=true;
    }
    if(k==='cpu_ig'){filt.ig=filt.ig==='ig'?'ig':'all';}
    /* 买件步骤把列表收窄到这类货上，并且保证「要买的那一件」一定在列表里 */
    if(k.indexOf('buy:')===0){
      const cat=k.slice(4);
      /* 到了「买这件」这一步，之前的教学筛选（带核显/性能滑块）就该让位：
         留着它们会把固定的那一件筛掉，货架又变回一整列，玩家就点错件了。 */
      if(filt.minPerf){filt.minPerf=0;changed=true;}
      if(filt.ig!=='all'){filt.ig='all';changed=true;}
      if(filt.price.length){filt.price=[];changed=true;}
      if(Array.isArray(filt.cond)&&filt.cond.length){filt.cond=[];changed=true;}
      if(filt.extra.length){filt.extra=[];changed=true;}
      if(filt.mhz.length){filt.mhz=[];changed=true;}
      const q=tutBuyQuery(cat);
      if((filt.q||'')!==q){filt.q=q;changed=true;}
      shopLimit=Math.max(shopLimit,40);
    }
  }
  /* 引导按步骤把手机送到对应页：买件/接单 → 单据；装件 → 工作台；检查/交付 → 检查。
     但如果玩家刚自己切过页（1.5 秒内），这一轮就让位，不跟他抢。 */
  let v=null;
  if(k==='accept'||k==='close'||k.indexOf('buy:')===0||k==='cpu_ig'||k==='cpu_slider')v='docs';
  /* 装件分两种：在仓库里装（@inv）就留在单据页，在工作台装（@slot）才去工作台。
     以前一律去工作台，导致你在仓库点「装上」的瞬间又被拽回工作台。 */
  else if(k.indexOf('install:')===0||k==='install')v=/(@inv)$/.test(k)?'docs':'bench';
  /* 「装上」和「去仓库」都得停在单据页：仓库是这一页上的页签，去了工作台就看不到它了 */
  else if(k==='install2'||k==='gotoInv')v='docs';
  else if(k==='checks'||k==='deliver')v='checks';
  if(v&&mView!==v&&Date.now()-_lastUserNav>1500){
    try{mViewSet(v,true);changed=true;}catch(e){}
  }
  if(changed){
    /* 引导要滚动的时候别播条目浮现：两套动画叠在一起，滚动就一卡一卡 */
    _suppressStagger=true;
    try{save();renderAll();}finally{_suppressStagger=false;}
    /* 换页之后把列表拉回顶部。以前换页会继承上一页的滚动位置，
       于是「筛到只剩一件」时页面还是半截滚下去的，引导再补一次滚动——
       玩家看到的就是「一直在滑」。 */
    try{
      const lb=document.getElementById('leftBody');
      if(lb)lb.scrollTop=0;
      const pn=lb&&lb.parentElement;
      if(pn&&pn.classList&&pn.classList.contains('panel'))pn.scrollTop=0;
      const mn=document.querySelector('main');if(mn)mn.scrollTop=0;
      if(state.panel==='shop'||state.panel==='inv'){try{window.scrollTo(0,0);}catch(e){}}
    }catch(e){}
  }
  return changed;
}
/* 开场期间（剧情 → 新手说明）不让教练提示抢焦点 */

let _daySwitching=false;
let _coachHoldUntil=0;
let _crAt=0,_crTrail=null;
/* 把页面切到这一步该在的地方：装件→仓库（没有这件就去商店买）、买件→商店、
   接单/打烊→工单。切换期间不画框，避免「框画在别的页上」。 */
function _coachSyncPage(step){
  const k=step.k||'';
  const cat=step.cat||null;
  let want=null;
  if(k.indexOf('install:')===0){
    const has=(state.inv||[]).some(x=>x.cat===cat&&!x.broken);
    want=has?'inv':'shop';
  }else if(k==='install2'||k==='gotoInv'){
    /* 这两步的意思都是「去仓库装上」。以前这里没写，页面就停在商店，
       引导让人去点「仓库」，可页签早滚到屏幕外了——点快一点就直接卡死。 */
    want='inv';
  }else if(k.indexOf('buy:')===0||k==='cpu_ig'||k==='cpu_slider'){
    want='shop';
  }else if(k==='accept'||k==='close'){
    want='jobs';
  }else if(k==='deliver'||k==='checks'){
    /* 「检查/交付」在手机上是底部页签（mView），不是面板（state.panel）。
       以前把它当面板赋值，panel 变成不存在的 'checks'，人却还停在商店，
       于是屏幕上出现「台词让你交付 / 商店停在显卡」这种错位。 */
    try{
      if(typeof isMobile==='function'&&isMobile()){
        /* 这里以前会 renderAll() 并返回 true，上层看到「切过了」又刷一遍，
           和「装完件自动跳商店」打架，画面就在「检查」和「商店·显卡」之间来回闪。
           现在只切一次、1 秒内不重复，而且一律返回 false，不再带动上层刷新。 */
        if(typeof mView!=='undefined'&&mView!=='checks'){
          const _n=Date.now();
          if(_n-(_coachChecksAt||0)>1000){_coachChecksAt=_n;try{mViewSet('checks',true);}catch(e){}}
        }
        return false;
      }
    }catch(e){}
    try{const r=document.getElementById('panelRight');if(r)r.scrollIntoView({block:'start'});}catch(e){}
    return false;
  }
  if(!want)return false;
  const wrongPanel=(state.panel!==want);
  const wrongCat=!!cat&&curCat!==cat&&(want==='shop'||want==='inv');
  if(!wrongPanel&&!wrongCat)return false;
  state.panel=want;
  if(cat)curCat=cat;
  if(want==='shop'){shopLimit=Math.max(shopLimit||40,40);}
  try{renderAll();}catch(e){}
  return true;
}
function coachRefresh(immediate=false){
  /* 引导结束后（换天 / 跳过）永远把新手布局收掉：这个类只影响商店筛选和新手任务条 */
  if(!tutOn())setGuideLayout(null);
  /* 一次点击会从好几个地方排队调用（40/80/150ms…），每调一次都要重排遮罩。
     这里做一次合并：180ms 内的重复调用只留最后一次。 */
  const _now=performance.now();
  if(immediate){
    clearTimeout(_crTrail);_crTrail=null;
    clearTimeout(_coachRetry);_coachRetry=null;
  }else if(_now-_crAt<180){
    if(!_crTrail)_crTrail=setTimeout(()=>{_crTrail=null;try{coachRefresh();}catch(e){}},80);
    return;
  }
  _crAt=_now;
  if(Date.now()<_coachHoldUntil)return;
  const scr=document.getElementById('titleScr');
  if(scr&&!scr.classList.contains('hide')){coachHide();return;}
  /* 剧情/微信/弹窗/交付过场开着时一律不出引导，避免两个框叠在一起 */
  try{
    if(Scene.playing||document.getElementById('chatPop')||document.getElementById('plotEvent')||
       document.getElementById('storyPop')||document.getElementById('dayOpen')||
       document.getElementById('dayOverlay')||document.getElementById('hoOverlay')||
       (document.getElementById('mask')&&document.getElementById('mask').classList.contains('on'))){
      coachHide(!!document.querySelector('#mask.on.guide-confirm'));return;
    }
  }catch(e){}
  if(_benchDemoOn)return;
  if(window.__booting)return;
  const step=coachStep();
  /* 引导期把「新手任务 / 筛选区」收起来（CSS 只认这一个类） */
  setGuideLayout(step);
  if(!step){coachHide();return;}
  // renderAll 同步更新节点，本帧就能量到新目标。
  tutEnter(step);
  /* 同一步、卡已经亮着：只跟着目标挪光圈，绝不重画、不收起 */
  const c=document.getElementById('coach');
  if(_coachKey===step.k&&c&&c.classList.contains('on')){
    /* 同一步：重走一遍 drawCoach——不换文案，但会补一次「要不要居中」的检查，
       剧情/弹窗关掉后位置被重置也能自己纠回来。 */
    let el=null;try{el=step.sel();}catch(e){}
    if(el&&typeof el.getBoundingClientRect==='function')drawCoach(el,step);
    return;
  }
  let el=null;try{el=step.sel();}catch(e){}
  if(!el||typeof el.getBoundingClientRect!=='function'){
    /* DOM 可能刚被重画：等一拍再看，别急着判定「没得指」 */
    if(!_coachRetry)_coachRetry=setTimeout(()=>{_coachRetry=null;try{coachRefresh();}catch(e){}},90);
    return;
  }
  drawCoach(el,step);
}
function tutCardHTML(){
  if(state.day===1&&state.tut&&!state.tut.guideOff)return '';
  const {n,total,cur}=tutProgress();
  if(n>=total)return '';
  const d=tutDone();
  return `<div class="tut">
    <div class="tutH"><b>新手任务</b><span class="tutN">${n}/${total}</span>
      <button class="mini" data-help="1">?</button>
      <button class="mini" data-tut-hide="1">先收起来</button></div>
    <div class="tutBar"><i style="width:${Math.round(n/total*100)}%"></i></div>
    ${cur?`<div class="tutCur">现在做：<b>${cur.n}</b> — ${cur.d}</div>`:''}
    <div class="tutList">${TUT_STEPS.map((s,i)=>{
      const ok=!!d[s.k],active=cur&&cur.k===s.k;
      return `<div class="tutItem ${ok?'done':''} ${active?'cur':''}" data-tut-go="${s.k}">
        <span class="tutIdx">${ok?'✓':(i+1)}</span><span>${s.n}</span></div>`;
    }).join('')}</div>
  </div>`;
}
function tutStripHTML(){
  /* 第 1 天由旺财逐句带：列表顶上再顶一条「新手任务」会挤掉第一张货卡 */
  if(state.day===1&&state.tut&&!state.tut.guideOff)return '';
  const {n,total,cur}=tutProgress();
  if(n>=total||!state.tut||state.tut.hidden)return '';
  return `<div class="tutStrip" data-tut-strip="1">
    <b>新手任务 ${n}/${total}</b>${cur?'　'+cur.n+'：'+cur.d:''}<span class="go">查看 ›</span></div>`;
}
function renderLeft(){
  try{renderModes();}catch(e){showFatal(String(e&&e.stack||e));}
  const body=document.getElementById('leftBody');
  if(state.panel==='jobs'){
    body.innerHTML=(state.tut&&!state.tut.hidden?tutCardHTML():'')+jobsHTML();bindJobs();
  }
  else if(state.panel==='soft'){body.innerHTML=tutStripHTML()+softHTML();bindSoft();}
  else{
    body.innerHTML=tutStripHTML()
      +(state.panel==='inv'?pcBoxHTML():'')
      +shopHTML();
    bindShop();bindPcBox();
  }
  bindTut();
  maybeTutTip();
  /* 页面切换统一由 tutEnter（写死的步骤表）负责；旧的 tutAutoNav 不再抢方向。 */
  /* 换了面板 / 换了分类 / 换了排序结果：让内容像剧情卡那样浮上来，而不是硬替换 */
  const _k=state.panel+'|'+curCat+'|'+(filt.q||'')+'|'+(state.activeId||'');
  if(_k!==_lastLeftKey){
    _lastLeftKey=_k;
    /* 一条一条浮上来，像剧情里文字方块逐个出现 */
    /* 引导自己的重绘：一个动画都不播。
       之前这里把 rows 置空去“跳过条目动画”，结果走进了 else 分支，
       给整块 leftBody 播了 panelSwap（从 25% 透明度淡入）—— 那就是那一下闪。 */
    if(_suppressStagger){
      /* 什么都不做 */
    }else{
      const rows=[...body.querySelectorAll('.item,.job,.mcard,li,.tut')];
      rows.forEach((el,i)=>{try{el.style.setProperty('--i',String(Math.min(i,14)));}catch(e){}});
      if(rows.length)animPulse(body,'stagger',1200);
      else animPulse(body,'panelSwap',360);
    }
  }
}
/* ================= 仓库 · 整机 =================
   一整台机器单独占一行，不拆成散件。目前只有爸爸给的那台开机机。
   后续「整机上台 / 拆成散件 / 标价出售」再逐步接上。 */
/* 爸爸的旧整机：从真实零件库里挑 i3-10100 / B460 / 8G×2 / 512G NVMe / 750Ti / 500W */
function giftDadPC(){
  try{
    state.machines=state.machines||[];
    if(state.machines.some(m=>m.dadGift)) return;
    const pick=(arr,f)=>arr.find(f);
    const cpu=pick(C,x=>x.n==='Intel Core i3-10100');
    const mb=pick(B,x=>/B460/i.test(x.n))||pick(B,x=>/H410/i.test(x.n));
    const cooler=pick(H,x=>(x.s||[]).includes('LGA1200'));
    const rams=M.filter(x=>/DDR4/.test(x.n)&&/8G/.test(x.n)&&/3200/.test(x.n)).slice(0,2);
    const ssd=pick(ST,x=>x.kind==='m2'&&/512G/.test(x.n));
    const gpu=pick(G,x=>x.n==='NVIDIA GeForce GTX 750 Ti');
    const psu=pick(P,x=>/500W/.test(x.n));
    const kase=K[0];
    const parts=[{cat:'cpu',part:cpu},{cat:'mb',part:mb},{cat:'cooler',part:cooler},
                 {cat:'ram',part:rams[0]},{cat:'ram',part:rams[1]},
                 {cat:'disk',part:ssd},{cat:'gpu',part:gpu},{cat:'psu',part:psu},{cat:'case',part:kase}]
                .filter(x=>x.part);
    const b=partsToBuild(parts);
    if(b.cpu&&b.mb) b.paste=true;      /* 爸爸早装过了，硅脂不用再涂 */
    const md=addMachine(null,null,b,{name:'爸爸的旧整机',
      note:'箱盖内侧写着：这台你留着店里用。拆坏了别哭——反正我也不会修。'});
    md.dadGift=true;
    save();
    return md;
  }catch(e){ return null; }
}
function pcBoxHTML(){
  const list=(typeof machinesInInv==='function')?machinesInInv():(state.machines||[]).filter(m=>!m.onBench);
  if(!list.length) return '';
  return '<div class="pcBoxWrap"><div class="pcBoxHd">整机 <span class="pcBoxCnt">'+list.length+'</span></div>'
    + list.map((m,i)=>{
        const b=m.build||{};
        const detail=[];
        if(b.cpu)detail.push('CPU '+b.cpu.part.n);
        if(b.mb)detail.push('主板 '+b.mb.part.n);
        const rn=(b.rams||[]).filter(Boolean);
        if(rn.length)detail.push('内存 '+(rn[0].part.cap||0)+'G×'+rn.length);
        const dk=(b.m2||[]).concat(b.sata||[]).filter(Boolean)[0];
        if(dk)detail.push('硬盘 '+dk.part.n);
        if(b.gpu1)detail.push('显卡 '+b.gpu1.part.n);
        if(b.psu)detail.push('电源 '+b.psu.part.n);
        return '<div class="pcCard" data-mid="'+m.mid+'">'
          +'<div class="pcIcon">▣</div>'
          +'<div class="pcMain"><b>'+m.name+'</b>'
          +'<div class="pcSpec">'+(machineSpec(m)||'空机箱')+'</div>'
          +(m.note?'<div class="pcNote">'+m.note+'</div>':'')
          +'</div><div class="pcOps"><button type="button" class="mini" data-pcinfo="'+m.mid+'">查看</button></div>'
        +'</div>';
      }).join('')
    +'</div>';
}
function bindPcBox(){
  document.querySelectorAll('[data-pcinfo]').forEach(b=>{
    b.onclick=()=>{
      const m=(state.machines||[]).find(x=>x.mid===b.dataset.pcinfo); if(!m) return;
      const bd=m.build||{},rows=[];
      const add=(k,v)=>{ if(v)rows.push(k+'　'+v); };
      add('CPU',bd.cpu&&bd.cpu.part.n);
      add('主板',bd.mb&&bd.mb.part.n);
      add('散热',bd.cooler&&bd.cooler.part.n);
      const rr=(bd.rams||[]).filter(Boolean);
      add('内存',rr.length?rr.map(r=>r.part.n).join(' + '):'');
      const dk=(bd.m2||[]).filter(Boolean).concat((bd.sata||[]).filter(Boolean));
      add('硬盘',dk.length?dk.map(d=>d.part.n).join(' + '):'');
      add('显卡',bd.gpu1&&bd.gpu1.part.n);
      add('电源',bd.psu&&bd.psu.part.n);
      add('机箱',bd.case&&bd.case.part.n);
      modal(m.name,
        '<div style="font-size:12.5px;line-height:1.95;color:#794764">'
        +rows.join('<br>')
        +(m.note?'<br><br><span style="color:#794764;font-size:11.5px">'+m.note+'</span>':'')
        +'</div>',null);
    };
  });
}
function jobsHTML(){
  let html='';

  /* 章节过场放在最上面：新章节第一天的剧情对白不能被它挤掉 */
  const bn=chapterBanner();if(bn)html+=bn;
  const sd=storyToday();
  if(sd)html+=chatHTML(sd);
  html+=WCJournal.strip();
  const remain=state.jobs.filter(j=>j.status==='open'||j.status==='taken').length;
  html+=`<h3>今日工单（剩 ${remain} 单 / 共 ${state.dayTotal||state.jobs.length} 单）</h3>`;
  if(state.story.flags.reopen&&gday()>1&&state.jobs.some(j=>j.dailyOffer&&j.status==='open'&&!WCEconomy.accepted(state,j))){
    html+='<div class="job-terms">普通询价每天更新，接单后才算交期。只挑做得完的就好。</div>';
  }
  if(!state.jobs.length){
    html+=`<div class="empty">今天的工单都处理完了<br><span style="font-size:11px">点右上角「打烊」收店</span></div>`;
    return html;
  }
  // 只调整展示顺序，日结、存档和上下单切换继续使用原顺序。
  const priority=j=>storyOrder(j)&&['open','taken'].includes(j.status)?(j.id===state.activeId?0:1):2;
  html+=state.jobs.slice().sort((a,b)=>priority(a)-priority(b)).map(j=>{
    const t=j.target;
    const lines=[];
    if(j.repair){
      (j.repair.clues||[]).slice(0,2).forEach(c=>lines.push('现象：'+c));
      lines.push('维修单 · 按现象排查，排除故障后再交付');
    }else if(t.ram&&!j.bulkQty&&j.visitMode!=='memory')lines.push('内存至少 '+t.ram+'G');
    if(j.bulkQty)lines.push('批量进度 '+(j.bulkDone||0)+'/'+j.bulkQty+' 台，接单后每天自动装 3～5 台，全部完成后结款');
    if(!j.visit&&!j.repair)lines.push(...WCOrders.equipment(j));
    if(j.minMhz)lines.push("内存频率 ≥ "+j.minMhz+"MHz");
    (j.extra||[]).forEach(e=>lines.push(e));
    if(j===openingOrder()){
      lines.push(state.day===1?'今晚交机后打烊':'今天只接陈默这单，明早开放自由接单');
    }else if(j.overdue){
      lines.push('已逾期，赔付已结算。可继续施工。');
    }else if(j.dueDay!=null){
      const left=j.dueDay-(state.day||1);
      if(left<=0)lines.push(WCEconomy.accepted(state,j)?'今天交机，逾期要赔付':'接单后须今天交机');
      else if(left===1)lines.push('交期：还剩 1 天');
      else lines.push('交期：还剩 '+left+' 天');
    }
    const labor=jobLabor(j);
    const cls=(j.cat==='办公机'?'':j.cat==='游戏机'?' game':' work')+(storyOrder(j)?' story':'');
    const tag=j.story?'t3':(j.cat==='办公机'?'t0':j.cat==='游戏机'?'t1':'t2');
    const level=WCOrders.softwareLevel(j);
    const tagText=j.visit?'街坊回访':j===openingOrder()?'主线 · '+(state.day===1?'首台装机':'显卡升级'):
      j.bulkQty?'批量采购':j.repair?'维修':j.sampleQty?'样机':j.carry?'升级':j.story?'剧情 · '+j.cat:j.cat;
    const resume=WCEconomy.accepted(state,j);
    const active=j.id===state.activeId,storyLive=storyOrder(j)&&j.status==='taken';
    const go=j.bulkQty?'':`<button type="button" class="good" data-resume="${j.id}">${active?(j.repair?'去检修':'去工作台'):'切到这单'}</button>`;
    const acts=j.status==='open'
      ?`<button class="good" data-accept="${j.id}">${resume?'继续施工':'接受'}</button>${j.story||resume?'':`<button class="bad" data-reject="${j.id}">拒绝</button>`}`
      :(j.status==='taken'
        ?`<span class="takenTag">${storyLive?'剧情 · ':''}${active?'当前施工':j.bulkQty?'批量施工中':'已接单'}</span>${go}`
        :`<span style="font-size:12px;color:${j.status==='done'?'#7ee0a1':'#794764'}">${j.status==='done'?'已完成':'已拒绝'}</span>`);
    return `<div class="job${cls}${storyLive?' story-live':''} ${j.status==='open'?'':(j.status==='taken'?' taken':' done')}"${active?' aria-current="true"':''}>
      <div class="top"><div><span class="tag ${tag}">${tagText}</span><span class="nm">${j.name}</span></div>
      <div class="money">${money(j.partBudget)}<small>${partsLabel(j)}</small></div></div>
      <div class="who">客户：${j.client}${j.clientRole?'（'+j.clientRole+'）':''}</div>
      ${j.repair?'':`<div class="softline">用途 · <b>${WCOrders.purpose(j)}</b>${level?' · '+level:''}</div>`}
      <ul>${lines.map(r=>`<li>${r}</li>`).join('')}</ul>
      <div class="pay">${j.atCost&&j.visitMode!=='coupon'?'配件按实收 · ':''}${workLabel(j)} ${money(labor)}${j.carry?'　·　旧机自动装到工作台':''}</div>
      <div class="acts">${acts}</div></div>`;
  }).join('');
  return html;
}
function bindJobs(){
  WCJournal.bind(document.getElementById('leftBody'));
  document.querySelectorAll('[data-accept]').forEach(b=>b.onclick=()=>acceptJob(b.dataset.accept));
  document.querySelectorAll('[data-resume]').forEach(b=>b.onclick=()=>openTakenOrder(b.dataset.resume));
  document.querySelectorAll('[data-reject]').forEach(b=>b.onclick=()=>{
    const jj=state.jobs.find(x=>x.id===b.dataset.reject);
    if(!jj||jj.status!=='open'||WCEconomy.accepted(state,jj))return;
    jj.status='rejected';
    if(jj.story){state.story.done[jj.storyId]=true;toast('这单回绝了，剧情继续往下走');}
    save();renderAll();
  });
}
// 接单只在这里建台、放入客户自带件。自动收单时不导航、不播提示、不存半成品。
function stageOrder(jj){
  const jid=jj.id;
  jj.acceptedDay=jj.acceptedDay||state.day;
  if(jj.startOnAccept&&!jj.overdue&&jj.dueDay==null)jj.dueDay=state.day+jj.deadline-1;
  jj.status='taken';
  if(jj.bulkQty)return {};
  saveBench();
  state.activeId=jid;
  state.tut=state.tut||{done:{},hidden:false};state.tut.done.accept=true;
  state.benches=state.benches||{};
  let firstTime=false,cm=null,placed=0;
  if(!state.benches[jid]){
    firstTime=true;
    if(jj.repair){
      jj.repairVersion=1;state.diag=state.diag||{};state.diag[jid]={};
    }
    if(jj.repair&&!jj.carry){
      state.benches[jid]=repairMachine(jj);
    }else if(jj.bulkOwner){
      /* 批量单：客户自带件，全部自动铺好，玩家只装机 */
      const b=newBuild();
      const cheap=[];
      try{
        const pick=(arr,f)=>arr.filter(f).sort((a,b)=>((a.p||0)-(b.p||0)))[0];
        cheap.push({cat:'cpu',part:pick(C,x=>/i3-10100|i3-9100|i5-9400/.test(x.n))});
        cheap.push({cat:'mb',part:pick(B,x=>/H410|B460|H310/.test(x.n))});
        cheap.push({cat:'cooler',part:pick(H,x=>(x.s||[]).includes('LGA1200'))});
        cheap.push({cat:'ram',part:pick(M,x=>/DDR4/.test(x.n)&&/8G/.test(x.n))});
        cheap.push({cat:'ram',part:pick(M,x=>/DDR4/.test(x.n)&&/8G/.test(x.n))});
        cheap.push({cat:'disk',part:pick(ST,x=>x.kind==='m2'&&/256G|512G/.test(x.n))});
        cheap.push({cat:'psu',part:pick(P,x=>/400W|500W/.test(x.n))});
        cheap.push({cat:'case',part:pick(K,x=>true)});
      }catch(e){}
      const bb=partsToBuild(cheap.filter(x=>x.part));
      Object.keys(bb).forEach(function(k){
        if(k==='rams'||k==='m2'||k==='sata'){
          (bb[k]||[]).forEach(function(cell,i){
            if(cell&&cell.part){ b[k][i]={part:cell.part,paid:0,shop:'own',owner:jid}; }
          });
        }else if(bb[k]&&bb[k].part){
          b[k]={part:bb[k].part,paid:0,shop:'own',owner:jid};
        }
      });
      if(b.cpu&&b.mb)b.paste=true;
      state.benches[jid]=b; build=b;
    }else{
      state.benches[jid]=newBuild();
      if(state.day===1)curCat='mb';
      if(isReopeningDay()&&isChenmoUpgrade(jj)){
        curCat='gpu';filt=defaultFilt();
        if(!state.customers['陈默']?.machine){
          state.customers['陈默']={name:'陈默',machine:chenmoStarterPC()};
        }
      }
      build=state.benches[jid];
      if(jj.visit){
        curCat=({video:'gpu',memory:'ram',drive:'disk'})[jj.visitMode]||'mb';
        filt=defaultFilt();
      }
      if(jj.supplied){
        const {cat,n}=jj.supplied,part=MAP[cat].find(p=>p.n===n);
        if(part)addInv({cat,part,owner:jid,paid:0,shop:'own'});
      }
      cm=jj.carry&&state.customers[jj.carry]&&state.customers[jj.carry].machine;
      if(cm&&benchIsEmpty()){
        /* 客户抬来的是一整台机器：整机上工作台，而不是拆成散件堆进仓库 */
        const md=addMachine(jj.id,jj.carry,cm,{note:'客户抬来的整机，件都是他自带的'});
        placed=machineToBench(md).ok;
      }else if(cm){
        addMachine(jj.id,jj.carry,cm,{note:'客户抬来的整机，先上台再动手'});
      }
    }
  }
  build=state.benches[jid];
  return {firstTime,cm,placed};
}
function receiveStoryOrders(){
  if(!state?.jobs||state.story?.flags?.robbery&&!state.story.flags.reopen)return;
  const pending=state.jobs.filter(j=>storyOrder(j)&&j.status==='open'&&
    (j!==openingOrder()||state.story.seen?.[j.storyId]));
  if(!pending.length&&state.activeId)return;
  const prior=job(),panel=state.panel,cat=curCat,filters=filt;
  for(const j of pending){
    j.autoStory=true;
    stageOrder(j);
  }
  // 读旧档时保留玩家正在装的电脑。空台开店优先展示今天新到的剧情单。
  const next=prior?.status==='taken'&&!prior.bulkQty?prior:
    pending.find(j=>!j.bulkQty&&j.bornDay===state.day)||pending.find(j=>!j.bulkQty)||
    takenJobs().find(j=>storyOrder(j)&&state.benches[j.id]);
  if(next){state.activeId=next.id;build=state.benches[next.id];}
  state.panel=panel;curCat=cat;filt=filters;
}
function openTakenOrder(jid){
  const jj=state.jobs.find(j=>j.id===jid&&j.status==='taken'&&!j.bulkQty);
  if(!jj||!state.benches[jid])return;
  const r=document.getElementById('result');if(r){r.className='';r.innerHTML='';}
  saveBench();state.activeId=jid;build=state.benches[jid];
  if(isChenmoUpgrade(jj)){curCat='gpu';filt=defaultFilt();}
  state.panel=jj.repair?'jobs':'shop';
  /* 新手引导期下一步是「买主板」，别先把人甩到工作台再切回来 */
  if(isMobile()&&!(state.day===1&&state.tut&&!state.tut.guideOff))mViewSet(jj.repair?'checks':'bench',true);
  save();renderAll();
  if(jj.repair)showRepairCheck();
  else if(isMobile())window.scrollTo({top:0,behavior:'instant'});
}
function acceptJob(jid){
  const jj=state.jobs.find(x=>x.id===jid);
  if(jj?.status==='taken'&&!jj.bulkQty){openTakenOrder(jid);return;}
  if(!jj||jj.status!=='open'){toast('这单已经接过了');return;}
  const {firstTime,cm,placed}=stageOrder(jj);
  if(jj.bulkQty){
    save();renderAll();toast('已接批量单，打烊时自动推进');return;
  }
  const r=document.getElementById('result');if(r){r.className='';r.innerHTML='';}
  /* 新手引导期下一步是「买主板」，别先把人甩到工作台再切回来 */
  if(isMobile()&&!(state.day===1&&state.tut&&!state.tut.guideOff))mViewSet(jj.repair?'checks':'bench',true);
  if(!firstTime||!jj.repair&&!jj.bulkOwner)state.panel='shop';
  if(tutOn()&&_coachKey==='accept')advanceGuide();
  else{save();renderAll();}
  if(jj.repair)showRepairCheck();
  if(cm&&placed&&isChenmoUpgrade(jj))toast('陈默的旧机已上台。选张显卡，装好再交机');
  else if(cm&&placed&&jj.repair)toast('旧机已上台，先看看故障现象');
  else if(cm&&placed)toast('客户的旧机已整机上台（'+placed+' 个件），缺什么再买');
  else if(cm)toast('客户的旧机在仓库里，到「仓库 · 整机」点上台');
  else if(jj.supplied)toast('爸爸带来的'+CNAME[jj.supplied.cat]+'放在仓库了');
  else if(takenJobs().length>1)toast('已接第 '+takenJobs().length+' 单，顶部可切换');
  else if(jj.repair)toast('客户机器已在工作台，先做检测找出坏件');
}
// 只列各档用途的性能门槛和硬性需求，具体配件由玩家选。
function softwareRows(s,active=job()){
  const matches=WCOrders.programs(active).includes(s);
  return ['m','r','k'].map((lv,index)=>{
    if(!s[lv])return '';
    const spec=WCOrders.requirements([s],lv);
    const label=WCOrders.appLevel(s,lv),current=matches&&!active.legacySoftware&&active.level===lv;
    const hints=WCOrders.equipment(spec);
    if(spec.minMhz)hints.push('内存频率 ≥ '+spec.minMhz+'MHz');
    if(spec.minPsu)hints.push('额定电源 ≥ '+spec.minPsu+'W');
    const scope=spec.vrHeadset?'主显卡':spec.dualGpu?'双卡合计':'';
    return `<div class="reqrow${current?' requested':''}" data-level="${lv}"><div class="lv ${['min','rec','k4'][index]}">${label}${current?'<span class="sw-current">本单</span>':''}</div><div class="val">
      内存 <b>${spec.target.ram}G</b>${hints.length?' · '+hints.join(' · '):''}
      <div class="ref">性能要求 · ${scope}${fmtTarget({...spec.target,ram:0})}</div></div></div>`;
  }).join('');
}
function softHTML(){
  const groups=['办公','游戏','工作站'];
  const gc={'办公':'var(--office)','游戏':'var(--game)','工作站':'var(--work)'};
  const active=job(),apps=WCOrders.programs(active),used=new Set(apps);
  const scoreNote=active?.legacySoftware?'本单沿用原约定，'+fmtTarget(active.target)+'。':
    apps.length>1?'多项用途按每项最高要求验收，不叠加。':'';
  let html=`<h3>软件需求查询</h3><div class="job-terms">图形性能默认看整机 3DMark Time Spy（TS），处理器看 Cinebench R23 多核。${scoreNote}</div>`;
  groups.sort((a,b)=>Number(apps.some(s=>s.g===b))-Number(apps.some(s=>s.g===a)));
  groups.forEach(g=>{
    const list=SOFTWARE.map((s,i)=>({s,i})).filter(o=>o.s.g===g);
    list.sort((a,b)=>Number(used.has(b.s))-Number(used.has(a.s)));
    html+=`<div style="font-size:10.5px;color:${gc[g]};letter-spacing:1px;margin:10px 0 5px">${g}（${list.length}）</div>`;
    list.forEach(({s,i})=>{
      const open=!!swOpen[i];
      html+=`<div class="sw ${open?'open':''}${used.has(s)?' sw-used':''}" data-app="${i}">
        <div class="hd"><div><span class="cat" style="background:rgba(255,255,255,.06);color:${gc[g]}">${s.g}</span>
        <span class="nm">${s.n}</span>${used.has(s)?'<span class="sw-current">本单</span>':''}</div><span class="arr">▾</span></div>
        <div class="rows">${open?softwareRows(s,active):''}</div></div>`;
    });
  });
  return html;
}

function maybeTutTip(){
  const t=state.tut;if(!t||t.hidden)return;
  /* 引导进行中，旺财已经在逐步说话；再顶一条长 toast 会挡住状态栏和商品。 */
  try{if(!t.guideOff&&state.day===1&&typeof coachStep==='function'&&coachStep())return;}catch(e){}
  t.seen=t.seen||{};
  const tip={
    shop:['点「新」或「二手」买入，货会进仓库；买之前先看客户要跑什么'],
    inv:['点「装上」把配件移到工作台。拆下后会放回仓库。'],
    soft:['这里是软件配置表：查客户要跑的软件大概需要多少分']
  }[state.panel];
  if(!tip||t.seen[state.panel])return;
  t.seen[state.panel]=1;
  save();
  setTimeout(()=>toast(tip[0]),350);
}
function openHelp(){
  modal('玩法说明',`<div class="help">
    <div class="hsec"><b>怎么赚钱</b>
      普通单赚配件差价和人工费。标有「配件按实收」的单只赚手工费，超预算要自己补。</div>
    <div class="hsec"><b>装机的顺序</b>
      先选机箱或先装主板都行。装好 CPU 后涂硅脂，再扣散热器。拆主板前先卸掉连着的部件。</div>
    <div class="hsec"><b>兼容性检查</b>
      点底部「检查」看缺件和性能。核显满足要求时可省去独显，指定显卡的订单除外。</div>
    <div class="hsec"><b>交付</b>
      客户指定的品牌、全新件和用途都要满足。普通询价每天更新，没接的单不扣钱。已接的单逾期要赔付，自购件会退回仓库。</div>
    <div class="hsec"><b>维修单</b>
      客户整机抱来，先看故障现象，判断哪一件坏了再换；有的毛病不用换件——清灰换硅脂、重装系统。换错件钱白花。</div>
    <div class="hsec"><b>多单并行</b>
      可以同时接几张单，每张单有自己的工作台，顶部工单条左右切换。</div>
    <div class="hsec"><b>口碑（第 15 天起）</b>
      重开第三周起，普通单的小幅性能不足有可能被客户发现，要赔钱并扣口碑。最近十单的问题越多，影响越大。
      4 星以上会有伙计代做的额外订单，钱直接进每日报表。</div>
    <div class="hsec"><b>生活</b>
      点「生活」可以查看下次月账，或攒钱买车买房。首笔月账从重开起算，之后每隔 30 天结一次。</div>
    <div class="hsec"><b>存档</b>
      自动存档随时在写；右上「存档」里还有 3 个手动槽和导出/导入文件，换设备用它。</div>
  </div>`,()=>{});
  const no=document.getElementById('mNo');if(no)no.style.display='none';
  const yes=document.getElementById('mYes');if(yes)yes.textContent='知道了';
}
function bindTut(){
  document.querySelectorAll('[data-help]').forEach(b=>b.onclick=e=>{e.stopPropagation();openHelp();});
  const cs=document.getElementById('tutSkip');
  if(cs)cs.onclick=()=>{
    if(tutFree()){
      state.tut.done.close=true;
      state.tut.guideOff=true;
      save();
      coachHide();
      renderAll();
      return;
    }
    /* 跳过是不可逆的（当天不再提示），先确认一下 */
    modal('跳过新手引导？',
      `跳过之后，第 1 天不会再一步步提示你先点哪里。<br>
       <span style="font-size:11.5px;color:#794764">陈默的电脑仍要亲手装好。本局无法恢复分步引导。</span>`,
      ()=>{
        state.tut=state.tut||{done:{},hidden:false};state.tut.guideOff=true;save();
        setGuideLayout(null);
        filt=defaultFilt();coachHide();renderAll();toast('已关闭提示，装好陈默的电脑再打烊');
      });
    const no=document.getElementById('mNo'),yes=document.getElementById('mYes');
    if(no)no.textContent='继续引导';
    if(yes)yes.textContent='跳过';
  };
  document.querySelectorAll('[data-tut-hide]').forEach(b=>b.onclick=e=>{
    e.stopPropagation();state.tut.hidden=true;save();renderAll();
  });
  document.querySelectorAll('[data-tut-strip]').forEach(b=>b.onclick=()=>{
    state.panel='jobs';save();renderAll();scrollLeftTop();
  });
  document.querySelectorAll('[data-tut-go]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.tutGo;
    if(k==='accept'||k==='close')state.panel='jobs';
    else if(k==='buy')state.panel='shop';
    else if(k==='install')state.panel='inv';
    else if(k==='deliver')state.panel=state.activeId?'shop':'jobs';
    else if(k==='checks')state.panel='shop';
    save();renderAll();
    if(k==='checks'){const c=document.getElementById('checks');if(c)c.scrollIntoView({behavior:'smooth',block:'center'});}
    else scrollLeftTop();
  });
}
function bindSoft(){
  document.querySelectorAll('#leftBody .sw[data-app]').forEach(el=>el.onclick=()=>{
    const i=Number(el.dataset.app);
    swOpen[i]=el.classList.toggle('open');
    if(swOpen[i])el.querySelector('.rows').innerHTML=softwareRows(SOFTWARE[i]);
  });
}
function seriesTag(p){
  const band=WCSeries.effective(state.activeId?job():null,curCat,p);
  if(!band||p.broken)return '';
  const cls={flag:'tFlag',high:'tHigh',mid:'tMid',budget:'tBudget'}[band];
  return `<span class="tierTag ${cls}">${WCSeries.labels[band]}</span>`;
}
function shopHTML(){
  const isInv=state.panel==='inv',pm=PERF_META[curCat];
  let html=(isInv?machinesHTML():'')+`<div class="tabs">${CATS.map(([k,n])=>{
    const c=isInv?invList(k).length:0;
    return `<button data-cat="${k}" class="${k===curCat?'on':''}">${icon(k)}<span>${n}${c?' '+c:''}</span></button>`;}).join('')}</div>`;
  /* 筛选区可折叠：桌面上一展开就吃掉大半屏，货架只剩一行半 —— 桌面默认收起，手机默认展开 */
  const fAct=filterSummary(),fOpen=shopFilterState();
  const rule=WCSeries.rule(state.activeId?job():null,curCat);
  if(rule&&curCat!=='disk'){
    const on=seriesFilterOn();
    const condition=job().newOnly?'全新 · ':'';
    html+=`<div class="line-filter"><span>本单${CNAME[curCat]} · ${condition}${WCSeries.terms[rule]}</span>
      <button type="button" id="bySeries" aria-pressed="${on}">${on?'取消筛选':'按单筛选'}</button></div>`;
  }
  const benchNote=benchFilterNote();
  if(benchNote){
    const on=benchFilterOn();
    html+=`<div class="line-filter"><span>${benchNote}</span>
      <button type="button" id="byBench" aria-pressed="${on}">${on?'取消适配':'只看适配'}</button></div>`;
  }
  html+=`<div class="fphead ${fOpen?'open':''} ${fAct?'on':''}" id="fpHead">
    <span class="t">筛选</span><span class="s">${fAct||'价格 / 系列 / 规格 / 性能 / 排序'}</span><span class="arr">▾</span></div>
    <div class="fpanel" id="fpBody"${fOpen?'':' style="display:none"'}>`;
  html+=`<div class="frow"><div class="lab">搜索（品牌 / 型号 / 接口）</div>
    <input type="text" id="qInput" placeholder="如 3060、AM4、DDR5、海韵…" value="${(filt.q||'').replace(/"/g,'&quot;')}"></div>`;
  const _selP=Array.isArray(filt.price)?filt.price:[];
  html+=`<div class="frow"><div class="lab">价格 <span class="slval">可多选</span></div><div class="fchips">${
    PRICE_OPTS.map(([k,n])=>`<span class="chip ${(k==='all'?(!_selP.length):_selP.includes(k))?'on':''}" data-price="${k}">${n}</span>`).join('')}</div></div>`;
  const _selC=Array.isArray(filt.cond)?filt.cond:[];
  html+=`<div class="frow"><div class="lab">货况 <span class="slval">可多选 · 或</span></div><div class="fchips">`+
    `<span class="chip ${!_selC.length?'on':''}" data-condall="1">全部</span>`+
    `<span class="chip ${_selC.includes('new')?'on':''}" data-cond="new">全新</span>`+
    `<span class="chip ${_selC.includes('used')?'on':''}" data-cond="used">二手</span></div></div>`;
  if(curCat!=='disk'){
    const chosen=filt.series||[];
    const bands=new Set(MAP[curCat].map(x=>x.tier));
    const chips=Object.entries({all:'全部',...WCSeries.labels}).filter(([k])=>k==='all'||bands.has(k));
    html+=`<div class="frow"><div class="lab">产品线 <span class="slval">${curCat==='cpu'||curCat==='gpu'?'按各代型号区分':'按厂商系列区分'}</span></div><div class="fchips">${
      chips.map(([k,n])=>`<button type="button" class="chip ${(k==='all'?!chosen.length:chosen.includes(k))?'on':''}" data-series="${k}">${n}</button>`).join('')}</div></div>`;
  }
  /* 规格 / 内存类型两行都可多选：同维度取「或」，跨维度取「与」 */
  const _ef=EXTRA_FILTERS[curCat]||[];
  const _selE=Array.isArray(filt.extra)?filt.extra:[];
  const _mem=_ef.filter(o=>o[3]==='mem');
  const _sockets=_ef.filter(o=>o[3]==='sock');
  const _sizes=_ef.filter(o=>o[3]==='ff');
  const _specItems=_ef.filter(o=>!['mem','sock','ff'].includes(o[3]));
  const _specDims=[...new Set(_specItems.map(o=>o[3]||'x'))];
  const _rowChip=(o,on)=>`<span class="chip ${on?'on':''}" data-extra="${o[0]}">${o[1]}</span>`;
  if(_sockets.length){
    const none=!_sockets.some(o=>_selE.includes(o[0]));
    html+=`<div class="frow"><div class="lab">${curCat==='cooler'?'散热扣具':'CPU 插槽'} <span class="slval">可多选</span></div><div class="fchips">`+
      `<span class="chip ${none?'on':''}" data-xall="sock">全部</span>`+
      _sockets.map(o=>_rowChip(o,_selE.includes(o[0]))).join('')+`</div></div>`;
  }
  if(_sizes.length){
    const none=!_sizes.some(o=>_selE.includes(o[0]));
    html+=`<div class="frow"><div class="lab">${curCat==='case'?'支持的主板':'主板板型'} <span class="slval">可多选</span></div><div class="fchips">`+
      `<span class="chip ${none?'on':''}" data-xall="ff">全部</span>`+
      _sizes.map(o=>_rowChip(o,_selE.includes(o[0]))).join('')+`</div></div>`;
  }
  if(_specItems.length){
    const none=_selE.filter(k=>_specItems.some(o=>o[0]===k)).length===0;
    html+=`<div class="frow"><div class="lab">规格 <span class="slval">可多选</span></div><div class="fchips">`+
      `<span class="chip ${none?'on':''}" data-xall="${_specDims.join(',')}">全部</span>`+
      _specItems.map(o=>_rowChip(o,_selE.includes(o[0]))).join('')+`</div></div>`;
  }
  if(_mem.length){
    const none=_selE.filter(k=>_mem.some(o=>o[0]===k)).length===0;
    html+=`<div class="frow"><div class="lab">内存类型 <span class="slval">可多选</span></div><div class="fchips">`+
      `<span class="chip ${none?'on':''}" data-xall="mem">全部</span>`+
      _mem.map(o=>_rowChip(o,_selE.includes(o[0]))).join('')+`</div></div>`;
  }
  if(curCat==='cpu'){
    html+=`<div class="frow"><div class="lab">核显</div><div class="fchips">${
      IG_OPTS.map(([k,n])=>`<span class="chip ${filt.ig===k?'on':''}" data-ig="${k}">${n}</span>`).join('')}</div></div>`;
  }
  if(curCat==='ram'){
    /* 内存原来把「代际 / 容量 / 频率」全挤在「规格」一行里，9 个 chip 混着看很乱。
       拆成三行：代际（DDR3/4/5）· 容量（4G…64G）· 频率（1333…MHz），各自单选。 */
    html+=`<div class="frow"><div class="lab">代际</div><div class="fchips">${
      MEM_OPTS.map(([k,n])=>`<span class="chip ${(k==='all'?!filt.mem.length:filt.mem.includes(k))?'on':''}" data-mem="${k}">${n}</span>`).join('')}</div></div>`;
    html+=`<div class="frow"><div class="lab">单条容量 <span class="slval">套条按每根算</span></div><div class="fchips">${
      CAP_OPTS.map(([k,n])=>`<span class="chip ${(k==='all'?!filt.cap.length:filt.cap.includes(k))?'on':''}" data-cap="${k}">${n}</span>`).join('')}</div></div>`;
    const freqs=[...new Set(M.map(x=>x.mhz))].filter(Boolean).sort((a,b)=>a-b);
    html+=`<div class="frow"><div class="lab">频率</div><div class="fchips">${
      [['all','全部']].concat(freqs.map(f=>[String(f),f+'MHz']))
        .map(([k,n])=>`<span class="chip ${(k==='all'?!filt.mhz.length:filt.mhz.includes(String(k)))?'on':''}" data-mhz="${k}">${n}</span>`).join('')}</div></div>`;
  }
  if(curCat==='disk'){
    const sizes=[...new Set(ST.map(x=>x.cap))].sort((a,b)=>a-b);
    html+=`<div class="frow"><div class="lab">单盘容量 <span class="slval">可多选</span></div><div class="fchips">`+
      `<span class="chip ${filt.cap.length?'':'on'}" data-cap="all">全部</span>`+
      sizes.map(n=>`<span class="chip ${filt.cap.includes(String(n))?'on':''}" data-cap="${n}">${diskSize(n)}</span>`).join('')+`</div></div>`;
  }
  const _tutCpu=(state.day===1&&state.tut&&!state.tut.guideOff&&curCat==='cpu');
  html+=`<div class="frow"><div class="lab">${pm.label} <span class="slval" id="slVal">${filt.minPerf?pm.fmt(filt.minPerf):'不限'}</span></div>
    <input type="range" id="perfSlider" ${_tutCpu?'data-tut="1"':''} min="0" max="1000" step="1" value="${perfToPos(filt.minPerf,curCat)}"></div>`;
  html+=`<div class="frow"><select id="sortSel">
    ${isInv?`<option value="usedAsc" ${/Asc$/.test(filt.sort)&&filt.sort!=='perfAsc'?'selected':''}>入库价 从低到高</option>
    <option value="usedDesc" ${/Desc$/.test(filt.sort)?'selected':''}>入库价 从高到低</option>`:`<option value="newAsc" ${filt.sort==='newAsc'?'selected':''}>全新价 从低到高</option>
    <option value="newDesc" ${filt.sort==='newDesc'?'selected':''}>全新价 从高到低</option>
    <option value="usedAsc" ${filt.sort==='usedAsc'?'selected':''}>二手价 从低到高</option>
    <option value="usedDesc" ${filt.sort==='usedDesc'?'selected':''}>二手价 从高到低</option>`}
    <option value="perf" ${filt.sort==='perf'?'selected':''}>性能 从高到低</option>
    <option value="perfAsc" ${filt.sort==='perfAsc'?'selected':''}>性能 从低到高</option></select></div>`;
  html+=`</div>`;
  html+=`<div id="shopList"></div>`;
  return html;
}
/* 折叠状态下显示一行「现在筛了什么」。
   注意：这里的初值不能直接调 isMobile()——布局模块在主脚本末尾才初始化，早调会踩 TDZ。 */
/* 筛选折叠：商店在手机上默认收起、桌面展开；仓库一律默认收起 */
let shopFilterOpen={shop:undefined,inv:undefined};
function _filterKey(){return state.panel==='inv'?'inv':'shop';}
function shopFilterState(){
  const k=_filterKey();
  if(shopFilterOpen[k]===undefined){
    shopFilterOpen[k]=false; /* 默认收起：手机展开会把列表挤到屏幕外，新手以为没货 */
  }
  return shopFilterOpen[k];
}
function filterSummary(){
  const bits=[];
  if(filt.q)bits.push('搜「'+filt.q+'」');
  if(seriesFilterOn())bits.push('按单筛选');
  if(benchFilterOn())bits.push('只看适配');
  if(filt.series?.length)bits.push('系列 '+filt.series.map(k=>WCSeries.labels[k]).join('/'));
  const psel=Array.isArray(filt.price)?filt.price:[];
  if(psel.length)bits.push('价 '+psel.map(k=>{const o=PRICE_OPTS.find(x=>x[0]===k);return o?o[1]:k;}).join('/'));
  const esel=Array.isArray(filt.extra)?filt.extra:[];
  const csel=Array.isArray(filt.cond)?filt.cond:[];
  if(csel.length)bits.push('货况 '+(csel.includes('new')?'全新':'')+(csel.length>1?'/':'')+(csel.includes('used')?'二手':''));
  if(esel.length){const list=EXTRA_FILTERS[curCat]||[];
    bits.push(esel.map(k=>{const o=list.find(x=>x[0]===k);return o?o[1]:k;}).join('/'));}
  if(curCat==='cpu'&&filt.ig&&filt.ig!=='all')bits.push(filt.ig==='ig'?'带核显':'无核显');
  if(curCat==='ram'&&filt.mem.length)bits.push(filt.mem.join('/'));
  if(curCat==='disk'&&filt.cap.length)bits.push(filt.cap.map(diskSize).join('/'));
  if(curCat==='ram'&&filt.cap.length)bits.push(filt.cap.map(c=>c+'G').join('/'));
  if(curCat==='ram'&&filt.mhz.length)bits.push(filt.mhz.map(m=>m+'MHz').join('/'));
  if(filt.minPerf)bits.push(PERF_META[curCat].label.replace(' ≥','')+'≥'+PERF_META[curCat].fmt(filt.minPerf));
  const so={newAsc:'全新↑',newDesc:'全新↓',usedAsc:'二手↑',usedDesc:'二手↓',perf:'性能↓',perfAsc:'性能↑'}[filt.sort];
  if(state.panel==='inv'&&/^(new|used)/.test(filt.sort)){
    if(/Desc$/.test(filt.sort))bits.push('入库价↓');
  }else if(so&&filt.sort!=='usedAsc')bits.push(so);
  return bits.join(' · ');
}
function machinesHTML(){
  const list=machinesInInv();
  if(!list.length)return '';
  const j=state.activeId?job():null;
  return `<h3>整机（${list.length}）</h3>`+list.map(md=>{
    /* 客户送修的要「接了这一单」才能上台；自己买的整机（没有 jobId）随时可以 */
    const mine=!md.jobId||!!(j&&md.jobId===j.id);
    const jj=state.jobs.find(x=>x.id===md.jobId);
    const tag=md.jobId?(jj?('工单：'+jj.name):'客户送修的机器'):'自己的机器';
    return `<div class="mcard">
      <div class="mh"><span class="mi">${icon('case')}</span>
        <div class="mtxt"><div class="mn">${md.name}</div><div class="ms">${machineSpec(md)}</div></div></div>
      <div class="mmeta">${tag}${md.note?'　·　'+md.note:''}</div>
      <div class="macts">
        <button class="primary" data-mup="${md.mid}" ${mine?'':'disabled'}>${mine?'整机上台':'接了这一单才能上台'}</button>
        <button class="mini" data-mtear="${md.mid}">拆成散件</button>
      </div>
      ${md.jobId?(mine?'<div class="mhint">整台机器一次装到工作台，客户的件粉色描边、不能卖。</div>'
                        :'<div class="mhint">拆成散件后，客户自带的件仍然只能装在他那一单上。</div>')
               :'<div class="mhint">整台装上去省事；拆成散件可以挑着用、也可以卖。</div>'}
    </div>`;
  }).join('');
}
function bindMachines(){
  document.querySelectorAll('[data-mup]').forEach(b=>b.onclick=()=>{
    const md=getMachine(b.dataset.mup);if(!md)return;
    if(!state.activeId){toast('先接受一个工单，工作台才有位置');return;}
    if(md.jobId&&md.jobId!==state.activeId){toast('这台机器属于另一张工单');return;}
    if(!benchIsEmpty()){toast('工作台上还有东西，先清空再整机上台');return;}
    const r=machineToBench(md);
    save();renderAll();
    if(r.ok){
      toast('整机上台（'+r.ok+' 个件）'+(r.fail?'，'+r.fail+' 个件放不下、已退回仓库':''));
      if(isMobile())mViewSet('bench',true);
    }else toast(r.fail?'无法上台，零件已退回仓库':'这台机器没能上台');
  });
  document.querySelectorAll('[data-mtear]').forEach(b=>b.onclick=()=>{
    const md=getMachine(b.dataset.mtear);if(!md)return;
    modal('拆成散件',
      `<b>${md.name}</b><br>${machineSpec(md)}<br><br>
       拆开之后零件会一件件进仓库（客户自带的件还是只能装在他那一单上）。确认拆？`,()=>{
      const n=machineToParts(md);save();renderAll();toast('拆出 '+n+' 个件，进了仓库');
    });
  });
}
function bindShop(){
  document.querySelectorAll('#leftBody .tabs button').forEach(b=>b.onclick=()=>{
    curCat=b.dataset.cat;shopLimit=40;filt=defaultFilt();renderLeft();});
  bindMachines();
  const fh=document.getElementById('fpHead');
  if(fh)fh.onclick=()=>{shopFilterOpen[_filterKey()]=!shopFilterState();renderLeft();};
  const toggle=(arr,k)=>{const a=Array.isArray(arr)?arr.slice():[];
    if(k==='all')return [];
    const i=a.indexOf(k);if(i>=0)a.splice(i,1);else a.push(k);return a;};
  document.querySelectorAll('[data-series]').forEach(el=>el.onclick=()=>{
    filt.byOrder=null;
    filt.series=toggle(filt.series,el.dataset.series);shopLimit=40;renderLeft();
  });
  const byBench=document.getElementById('byBench');
  if(byBench)byBench.onclick=()=>{
    filt.byBench=benchFilterOn()?null:[state.activeId,curCat];shopLimit=40;renderLeft();
  };
  const byOrder=document.getElementById('bySeries');
  if(byOrder)byOrder.onclick=()=>{
    filt.byOrder=seriesFilterOn()?null:[state.activeId,curCat];
    if(filt.byOrder){
      filt.series=[];
      if(job().newOnly){
        filt.cond=[];
        if(filt.sort==='usedAsc'||filt.sort==='usedDesc')filt.sort=filt.sort.replace('used','new');
      }
    }
    shopLimit=40;renderLeft();
  };
  document.querySelectorAll('[data-price]').forEach(el=>el.onclick=()=>{filt.price=toggle(filt.price,el.dataset.price);renderLeft();});
  document.querySelectorAll('[data-cond]').forEach(el=>el.onclick=()=>{
    if(el.dataset.cond==='used'&&seriesFilterOn()&&job().newOnly)filt.byOrder=null;
    filt.cond=toggle(filt.cond,el.dataset.cond);
    if(filt.cond.length===1)filt.sort=filt.sort.replace(/^(new|used)/,filt.cond[0]);
    renderLeft();
  });
  document.querySelectorAll('[data-condall]').forEach(el=>el.onclick=()=>{filt.cond=[];renderLeft();});
  document.querySelectorAll('[data-extra]').forEach(el=>el.onclick=()=>{filt.extra=toggle(filt.extra,el.dataset.extra);renderLeft();});
  document.querySelectorAll('[data-xall]').forEach(el=>el.onclick=()=>{
    const dims=String(el.dataset.xall||'').split(',');
    const list=EXTRA_FILTERS[curCat]||[];
    filt.extra=(Array.isArray(filt.extra)?filt.extra:[]).filter(k=>{
      const o=list.find(x=>x[0]===k);return o&&!dims.includes(o[3]||'x');});
    renderLeft();});
  document.querySelectorAll('[data-ig]').forEach(el=>el.onclick=()=>{filt.ig=el.dataset.ig;renderLeft();
    setTimeout(()=>{try{coachRefresh();}catch(e){}},40);});
  document.querySelectorAll('[data-mhz]').forEach(el=>el.onclick=()=>{filt.mhz=toggle(filt.mhz,el.dataset.mhz);renderLeft();});
  document.querySelectorAll('[data-mem]').forEach(el=>el.onclick=()=>{filt.mem=toggle(filt.mem,el.dataset.mem);renderLeft();});
  document.querySelectorAll('[data-cap]').forEach(el=>el.onclick=()=>{filt.cap=toggle(filt.cap,el.dataset.cap);renderLeft();});
  const qi=document.getElementById('qInput');
  if(qi)qi.oninput=()=>{
    clearTimeout(qi._t);
    qi._t=setTimeout(()=>{filt.q=qi.value;shopLimit=40;renderShopList();bindShopList();},160);
  };
  const sl=document.getElementById('perfSlider');
  if(sl)sl.oninput=()=>{const pm=PERF_META[curCat];
    let v=posToPerf(+sl.value,curCat);
    /* 引导期：拖到 3000 就锁死，不让再往上推 */
    if(sl.dataset.tut==='1'&&v>=3000){
      v=3000;sl.value=perfToPos(3000,curCat);sl.disabled=true;
      /* 锁住后稍停一下让玩家看清结果（原来 1.4 秒太长） */
      _coachHoldUntil=Date.now()+220;
      setTimeout(()=>{try{coachRefresh();}catch(e){}},260);
    }
    filt.minPerf=v;
    document.getElementById('slVal').textContent=filt.minPerf?pm.fmt(filt.minPerf):'不限';
    renderShopList();bindShopList();
    setTimeout(()=>{try{coachRefresh();}catch(e){}},40);};
  const ss=document.getElementById('sortSel');
  if(ss)ss.onchange=()=>{filt.sort=ss.value;renderLeft();};
  renderShopList();bindShopList();
}
function extraPred(){
  const list=EXTRA_FILTERS[curCat]||[];
  const sel=Array.isArray(filt.extra)?filt.extra:[];
  if(!sel.length)return ()=>true;
  const dims={};
  sel.forEach(k=>{const o=list.find(x=>x[0]===k);if(!o)return;
    if(o[3]==='price')return;
    const d=o[3]||'x';(dims[d]=dims[d]||[]).push(o[2]);});
  const groups=Object.values(dims);
  if(!groups.length)return ()=>true;
  /* 同一行里的同类选项之间是「或」，不同维度之间是「与」：
     例：LGA1700 + LGA1200 → 任一；LGA1700 + 有M.2 → 同时满足 */
  return x=>groups.every(g=>g.some(f=>f(x)));
}
function seriesFilterOn(){
  return !!(state.activeId&&filt.byOrder?.[0]===state.activeId&&filt.byOrder[1]===curCat&&WCSeries.rule(job(),curCat));
}
// 「只看适配」比较物理规格和当前负载，不猜预算、不指定型号，也不代替按单筛选。
// 不要求已经涂好硅脂或预先拆掉旧件，便于提前买替换件。
function coolEnough(h,cpu){return !cpu||h.cap>=coolNeed(cpu);}
function benchFilterNote(){
  if(!state.activeId||!build)return '';
  const mb=part('mb'),cpu=part('cpu'),cs=part('case');
  if(curCat==='psu'&&meterAvailable()&&powerNeed())return '已装部件需 '+powerNeed()+'W';
  if(curCat==='gpu'&&mb&&!upgradeOptions()&&!job()?.igOnly&&mb.pcie>0&&!build.gpu2){
    const watts=gpuPowerLeft(),second=addingSecondGpu();
    return [second?'第二张须同型号':build.gpu1?'换卡':'显卡',cs&&'限长 '+cs.mg+'mm',
      Number.isFinite(watts)?'可用 '+Math.max(0,watts)+'W':''].filter(Boolean).join(' · ');
  }
  if(curCat==='disk'&&mb){
    const free=(total,row)=>Math.max(0,total-row.filter(Boolean).length);
    return 'M.2 空 '+free(mb.m2,build.m2)+' / '+mb.m2+' · SATA 空 '+free(sataLimit(),build.sata)+' / '+sataLimit()+
      (cs?'':'（未装机箱）');
  }
  if(curCat==='cpu'&&mb)return mb.s+' · 主板用 '+mb.m;
  if(curCat==='ram'&&mb)return mb.m+' · 空槽 '+Math.max(0,mb.dimm-build.rams.filter(Boolean).length)+' 个 · 最多再装 '+Math.max(0,mb.max-ramTotal())+'G';
  if(curCat==='mb'&&cs)return '机箱支持 '+cs.ff.join(' / ');
  if(curCat==='case'){
    const h=part('cooler'),len=Math.max(part('gpu1')?.len||0,part('gpu2')?.len||0);
    const disks=build.sata.filter(Boolean).length;
    return [mb?.ff,h&&(h.rad?'冷排 '+h.rad+'mm':'风冷 '+h.h+'mm'),len&&'显卡 '+len+'mm',disks&&'SATA × '+disks].filter(Boolean).join(' · ');
  }
  if(curCat==='cooler'&&mb)return [mb.s,cpu?'需 '+coolNeed(cpu)+'W':'',
    cs?'限高 '+cs.mc+'mm':'',cs?(cs.rad?'冷排 ≤ '+cs.rad+'mm':'无冷排位'):''].filter(Boolean).join(' · ');
  return '';
}
function benchFilterOn(){
  return !!(filt.byBench&&filt.byBench[0]===state.activeId&&filt.byBench[1]===curCat&&benchFilterNote());
}
function addingSecondGpu(){
  return !!(build.gpu1&&!build.gpu2&&part('mb')?.pcie>=2);
}
function gpuPowerLeft(){
  const psu=part('psu');
  return psu&&meterAvailable()?psu.w-powerNeed()+(addingSecondGpu()?0:part('gpu1')?.tbp||0):Infinity;
}
function benchFits(cat,p){
  if(!p||p.broken||p.faulty||partConflict(cat,p))return false;
  if(cat==='psu'&&meterAvailable())return p.w>=powerNeed();
  if(cat==='gpu')return !job()?.igOnly&&(!addingSecondGpu()||part('gpu1').n===p.n)&&p.tbp<=gpuPowerLeft();
  if(cat==='cooler')return coolEnough(p,part('cpu'));
  if(cat==='ram'||cat==='disk')return !planPart(cat,p).error;
  return true;
}
function matchesOrderSeries(j,cat,p){
  if(WCSeries.issue(j,cat,p))return false;
  if(cat==='gpu'&&j.grade==='high'&&(p.ts<(j.ultra?48000:30445)||!brandOK(p,j.gpuPref)||WCEconomy.vram(p)<(j.minVram||0)))return false;
  if(cat==='cooler'&&WCOrders.water(j)&&!p.rad)return false;
  if(cat==='psu'&&p.w<(j.minPsu||0))return false;
  if(cat==='ram'&&p.mhz<(j.minMhz||0))return false;
  return benchFits(cat,p);
}
// 货况、价格和预算要落在同一个购买按钮上，不能用全新价筛二手或反过来。
// 快捷价位与普通区间一样，比较当前渠道的报价，仓库则比较入库价。
function offerCeiling(){
  return (EXTRA_FILTERS[curCat]||[]).find(o=>o[3]==='price'&&filt.extra?.includes(o[0]))?.[4]??Infinity;
}
function visibleOffers(options){
  const ceiling=offerCeiling();
  const newOnly=seriesFilterOn()&&job().newOnly;
  return (price,kind)=>price!=null&&price<=ceiling&&(!newOnly||kind==='new')&&
    (!filt.cond?.length||filt.cond.includes(kind))&&inPrice(price,filt.price)&&
    (!options||filt.allGpu||options.within(price));
}
function currentList(offer=visibleOffers(curCat==='gpu'?upgradeOptions():null)){
  const isInv=state.panel==='inv',pred=extraPred(),ip=igPred(),qp=qPred();
  const inSet=(arr,v)=>!arr||!arr.length||(Array.isArray(arr)?arr:[arr]).some(a=>String(a)===String(v));
  const mpred=x=>inSet(filt.mhz,x&&x.mhz);
  /* 内存的代际 / 容量两行筛选（别的品类不参与） */
  const memPred=x=>curCat!=='ram'||inSet(filt.mem,x&&x.m);
  const capPred=x=>!['ram','disk'].includes(curCat)||inSet(filt.cap,x&&x.cap);
  const ceiling=offerCeiling(),available=x=>offer(x.p,'new')||offer(x.u,'used');
  let arr;
  if(isInv)arr=invList(curCat).filter(x=>
    (!filt.cond?.length||!x.broken&&!x.owner&&filt.cond.includes(x.shop==='xianyu'?'used':'new'))&&
    x.paid<=ceiling&&inPrice(x.paid,filt.price)&&(x.broken||(pred(x.part)&&ip(x.part)&&qp(x.part)&&mpred(x.part)&&memPred(x.part)&&capPred(x.part)&&PERFVAL[curCat](x.part)>=filt.minPerf)));
  else arr=MAP[curCat].filter(x=>(x.p!=null||x.u!=null))
    .filter(x=>available(x)&&pred(x)&&ip(x)&&qp(x)&&mpred(x)&&memPred(x)&&capPred(x)&&PERFVAL[curCat](x)>=filt.minPerf);
  if(benchFilterOn()){
    arr=arr.filter(x=>isInv?!x.broken&&!x.faulty&&(!x.owner||x.owner===state.activeId)&&benchFits(curCat,x.part):benchFits(curCat,x));
  }
  if(filt.series?.length&&curCat!=='disk'){
    const active=state.activeId?job():null;
    arr=arr.filter(x=>filt.series.includes(WCSeries.effective(active,curCat,isInv?x.part:x)));
  }
  if(seriesFilterOn()){
    const active=job();
    arr=arr.filter(x=>(!active.newOnly||(isInv?x.shop!=='xianyu':x.p>0))&&
      matchesOrderSeries(active,curCat,isInv?x.part:x));
  }
  const perfOf=x=>PERFVAL[curCat](isInv?x.part:x);
  /* 排序口径跟着下拉框走：全新价只看 p，二手价只看 u，没有该渠道的排到最后 */
  const priceOf=x=>{
    if(isInv)return x.paid;
    const useNew=filt.cond?.length===1?filt.cond[0]==='new':filt.sort.startsWith('new');
    const kind=useNew?'new':'used',price=useNew?x.p:x.u;
    return offer(price,kind)?price:null;
  };
  arr.sort((a,b)=>{
    if(filt.sort==='perf')return perfOf(b)-perfOf(a);
    if(filt.sort==='perfAsc')return perfOf(a)-perfOf(b);
    const pa=priceOf(a),pb=priceOf(b);
    if(pa==null&&pb==null)return perfOf(b)-perfOf(a);
    if(pa==null)return 1;
    if(pb==null)return -1;
    return /Desc$/.test(filt.sort)?pb-pa:pa-pb;
  });
  /* 第 1 天引导：要买的那件 / 刚买的那件，永远排在列表最前。
     开局仓库存货很多，商店搜索也可能命中同系列的另一件，按价格排目标会掉到第二行；
     置顶之后光圈必然贴着页眉下面第一张卡，不需要任何滚动。 */
  if(typeof tutOn==='function'&&tutOn()){
    try{
      if(isInv){
        const t=state.tut;const uid=t&&t.buyUid&&t.buyUid[curCat];
        if(uid!=null){const i=arr.findIndex(x=>String(x.uid)===String(uid));if(i>0)arr.unshift(arr.splice(i,1)[0]);}
      }else{
        const want=tutPick(curCat);
        if(want){const i=arr.findIndex(x=>x.n===want.n);if(i>0)arr.unshift(arr.splice(i,1)[0]);}
      }
    }catch(e){}
  }
  return arr;
}
function specOf(k,x){
  if(!x)return '';
  if(k==='cpu'){let s=`${x.s} · ${cpuMemory(x)} · ${x.t}W · 多核${x.cs}`;s+=x.ig?` · 核显TS ${igScore(x)}`:' · 无核显';return s+(job()?.decode4k&&WCOrders.decode4k(x)?' · 4K 硬解':'');}
  if(k==='mb')return `${x.s} · ${x.m}×${x.dimm} · ${x.ff} · ${x.m2?'M.2 ×'+x.m2+'（'+m2Label(x)+'）':m2Label(x)} · SATA ${x.sata} · 显卡位 ${x.pcie}${managementDisplay(x)?' · 管理口仅基础显示':''}`;
  if(k==='ram')return `${x.m}${x.mhz?'-'+x.mhz:''}${x.cl?' · CL'+x.cl:''} · ${x.mult>1?('套条 '+x.cap+'G×2（共'+(x.cap*x.mult)+'G）'):('单条 '+x.cap+'G')}`;
  if(k==='gpu')return `${x.series}${vramText(x)} · ${x.len}mm · ${x.tbp}W · TS ${x.ts}`+(job()?.decode4k&&WCOrders.decode4k(x)?' · 4K 硬解':'');
  if(k==='cooler'){
    const cpu=part('cpu'),mb=part('mb');
    const fit=x.workstation?' · '+x.s.map(s=>s==='TRX40'?'sTRX4':s).join('/')+' 扣具':
      x.s.includes('LGA2011-3')&&(!mb||mb.s==='LGA2011-3')?' · 含 2011-3 扣具':'';
    const need=cpu&&x.s.includes(cpu.s)&&!coolEnough(x,cpu)?' · 散热不足，CPU 需要 '+coolNeed(cpu)+'W':'';
    return `${x.cap}W · ${x.rad?'冷排'+x.rad:(x.h<=70?'下压 ':'高')+x.h}mm${fit}${need}${x.estimated?' · 游戏估价':''}`;
  }
  if(k==='psu')return `额定 ${x.w}W`+(meterAvailable()&&powerNeed()>x.w?' · 已装部件超出 '+(powerNeed()-x.w)+'W':'');
  if(k==='case')return `${x.ff.join('/')} · 卡长≤${x.mg}mm · 限高${x.mc}mm · ${x.rad?'冷排≤'+x.rad+'mm':'无冷排位'} · 盘位${x.bay}`;
  if(k==='disk')return `${x.kind==='m2'?'NVMe':(x.kind==='hdd'?'机械':'SATA')} · ${x.cap>=1000?(x.cap/1000)+'T':x.cap+'G'}`;
  return '';
}
let shopLimit=40;
/* 回收价：全新买的件按「拆封折价」回收，二手买的才按二手行情。
   以前不看来源，¥600 全新买的盘只能按 ¥180 二手价卖掉，亏得莫名其妙。 */
function resaleValue(it){
  const p=(it&&it.part)||{};
  if(it&&it.broken)return p.sell||10;
  if(it?.faulty||p.faulty)return Math.max(1,Math.round((it.paid||0)*.2));
  if(it&&it.shop==='taobao'){
    if(p.p!=null)return Math.max(1,Math.round(p.p*0.9));
    return Math.max(1,Math.round((p.u||0)*0.9));
  }
  if(p.u!=null)return p.u;
  return Math.round((p.p||0)*0.5);
}
function sanitizeFilt(){
  try{
    if(curCat!=='ram'&&curCat!=='disk')filt.cap=[];
    if(curCat!=='ram'&&curCat!=='mb')filt.mem=[];
    if(curCat!=='ram')filt.mhz=[];
    if(curCat==='ram'&&filt.cap.length)filt.cap=filt.cap.filter(v=>CAP_OPTS.some(([k])=>k===String(v)&&k!=='all'));
  }catch(e){}
}
// 旧机适配看整机，报价看具体的全新/二手货源。同一型号的两种价格可能跨过预算线。
function upgradeOptions(){
  const j=job();
  if(!isReopeningDay()||!isChenmoUpgrade(j)||build.gpu1||build.gpu2)return null;
  const cpu=part('cpu'),psu=part('psu'),cs=part('case');
  if(!cpu||!psu||!cs||!part('mb'))return null;
  const watts=psu.w-powerNeed(),length=cs.mg,budget=yuan(j.partBudget-totalCost());
  const fits=p=>p&&!p.faulty&&!p.broken&&p.len<=length&&p.tbp<=watts&&
    graphicsScore(cpu,p)>=j.target.ts&&!partConflict('gpu',p);
  const within=price=>price!=null&&price<=budget;
  const usable=item=>!item.owner&&!item.broken&&!item.faulty&&fits(item.part)&&within(item.paid??0);
  return {watts,length,budget,fits,within,usable};
}
function renderUpgradeGuide(j){
  const box=document.getElementById('upgradeGuide');
  if(!box)return;
  box.replaceChildren();
  if(!isReopeningDay()||!isChenmoUpgrade(j))return;
  const options=upgradeOptions();
  if(options){
    const count=invList('gpu').filter(options.usable).length;
    box.innerHTML=`显卡限长 <b>${options.length} mm</b> · 电源余量 <b>${options.watts} W</b>
      <div class="gpu-actions">
        <button class="primary" data-cards="shop">去选显卡</button>
        ${count?`<button data-cards="inv">库存可用 ${count} 张</button>`:''}
      </div>`;
    box.querySelectorAll('[data-cards]').forEach(btn=>btn.onclick=()=>{
      state.panel=btn.dataset.cards;curCat='gpu';filt=defaultFilt();
      forceDocsView();save();renderAll();scrollLeftTop();
    });
  }else if(build.gpu1||build.gpu2){
    const old=[build.gpu1,build.gpu2].some(slot=>slot?.owner===j.id);
    const card=part('gpu2')||part('gpu1');
    const status=build.gpu2?'只装一张显卡':totalScore().ts<j.target.ts?'游戏性能不足':
      powerNeed()>(part('psu')?.w||0)?'电源带不动':totalCost()>j.partBudget?'超出配件预算':'游戏性能足够';
    const hint=old?'先拆下陈默的原卡':`${status} · 整机 ${powerNeed()} W`;
    box.innerHTML=`<div class="gpu-actions">${partIcon('gpu',null,card)}
      <div class="gpu-detail"><b></b><div>${hint}</div></div><button id="swapCard">拆下</button></div>`;
    box.querySelector('b').textContent=card.n;
    box.querySelector('#swapCard').onclick=()=>{
      removeSlot(build.gpu2?'gpu2':'gpu1',true);save();renderAll();
      toast('显卡已收回仓库');
    };
  }
}
function renderShopList(){
  sanitizeFilt();
  const options=curCat==='gpu'?upgradeOptions():null;
  const isInv=state.panel==='inv',box=document.getElementById('shopList');
  let offer=visibleOffers(options),all=currentList(offer);
  /* 新手引导期间：如果筛选把货全藏了，自动清空一次，别把教程卡死 */
  if(!all.length&&tutOn()&&(benchFilterOn()||filt.series?.length||filt.cap.length||filt.mem.length||filt.mhz.length||filt.cond.length||filt.price.length||filt.extra.length||filt.q)){
    filt=defaultFilt();offer=visibleOffers(options);all=currentList(offer);
  }
  {const key=(state.panel||'')+'|'+(curCat||'')+'|'+String(state.day||0);
   if(key!==_listKey){_listKey=key;setTimeout(()=>{try{animPulse(box,'listAnim',560);}catch(e){}},0);}}
  const filterOn=!!options&&!filt.allGpu;
  if(filterOn)all=all.filter(isInv?options.usable:options.fits);
  if(isInv&&options&&filt.focusGpu){
    const i=all.findIndex(x=>x.uid===filt.focusGpu);
    if(i>0)all.unshift(all.splice(i,1)[0]);
  }
  const arr=all.slice(0,shopLimit);
  try{box.classList.remove('listFade');void box.offsetWidth;box.classList.add('listFade');}catch(e){}
  if(!arr.length&&filterOn){
    box.innerHTML=`<div class="empty">${isInv?'仓库':'当前筛选'}里没有预算内适配的显卡
      <div class="acts"><button id="toggleGpuFit">查看全部</button>
      <button class="primary" id="resetGpuFit">${isInv?'去商店选卡':'清空筛选'}</button></div></div>`;
    document.getElementById('resetGpuFit').onclick=()=>{
      state.panel='shop';curCat='gpu';filt=defaultFilt();renderAll();scrollLeftTop();
    };
    return;
  }
  if(!arr.length){
    /* 仓库里这件是空的：别只丢一句「没有符合条件的货」，直接给个去商店的出口 */
    box.innerHTML=isInv&&!invList(curCat).length
      ? `<div class="empty">仓库里还没有${CNAME[curCat]||'这件'}<br><span style="font-size:11px">想要就先买一件，货会直接进仓库</span>
         <div class="acts"><button class="primary" data-toshop="1">去商店买${CNAME[curCat]||''}</button><button data-reset="1">清空筛选</button></div></div>`
      : `<div class="empty">没有符合条件的货<br><span style="font-size:11px">${benchFilterOn()&&curCat==='cooler'?'请核对扣具、散热能力、机箱限高和冷排尺寸，或放宽其他筛选。':'换个关键词，或降低性能要求、放宽价格'}</span>
         <div class="acts"><button data-reset="1">清空筛选</button></div></div>`;
    const rb=box.querySelector('[data-reset]');
    if(rb)rb.onclick=()=>{filt=defaultFilt();renderLeft();};
    const sb=box.querySelector('[data-toshop]');
    if(sb)sb.onclick=()=>{
      const cat=curCat;
      state.panel='shop';curCat=cat;
      filt=defaultFilt();
      save();renderAll();scrollLeftTop();
    };
    return;
  }
  const heading=options?`<div class="gpu-filter">
    <span>${filterOn?'预算内适配 '+all.length+' 张':'全部显卡'} · 余量 ${options.watts} W</span>
    <button id="toggleGpuFit">${filterOn?'查看全部':'预算内适配'}</button></div>`:
    `<div style="font-size:11px;color:#8d95a3;margin:4px 0 6px">共 ${all.length} 件${all.length>arr.length?`，先显示 ${arr.length} 件`:''}</div>`;
  const onBench=new Set(isInv?installedItems(build).map(it=>it.part?.n):[]);
  box.innerHTML=heading+
   arr.map(x=>{
    if(isInv){
      const p=x.part,own=!!x.owner,brk=!!x.broken,bad=!!(x.faulty||p.faulty);
      const sell=resaleValue(x);
      const badNote=own?'客户拆下的故障件，交机时一并归还。':x.claim==='fail'?'仲裁失败，只能当废品卖':
        '买到坏件，可申请一次仲裁。退款概率 '+Math.round(WCEconomy.profile(state).win*100)+'%';
      const customer=own&&state.jobs.find(j=>j.id===x.owner)?.client;
      const picked=options&&x.uid===filt.focusGpu;
      const reason=brk||bad?'':!state.activeId?'先接一张工单':
        own&&x.owner!==state.activeId?'只能装在原客户那一单':planPart(x.cat,p).error;
      const spare=!bad&&!brk&&!own&&onBench.has(p.n);
      return `<div class="item inv${picked?' gpu-picked':''}"><div class="ic">${partIcon(curCat,p.kind,p)}</div>
        <div class="mid"><div class="n">${p.n}${seriesTag(p)}${spare?'<span class="tbbadge">同款备用</span>':''}${own?`<span class="tbbadge own">客户${customer?' · '+customer:''}</span>`:''}${brk?'<span class="tbbadge brk">故障</span>':''}${bad&&x.claim!=='ok'?'<span class="tbbadge brk">坏件</span>':''}</div>
        <div class="s">${own&&(brk||bad)?badNote:brk?'故障件 · 装不上，只能当废品卖':bad&&x.claim!=='ok'?badNote:specOf(curCat,p)}</div>
        ${reason?`<div class="fit-why">${reason}</div>`:''}
        <div class="irow">
          ${own?'':`<div class="ipaid">${money(x.paid)} · ${x.shop==='xianyu'?'二手':'全新'}</div>`}
          <div class="irow-acts">
            ${(brk||bad)?'':`<button class="ibtn" data-install="${x.uid}"${reason?' disabled':''}>${picked?'装上这张':'装上'}</button>`}
            ${bad&&!x.claim&&!own?`<button class="ibtn" data-claim="${x.uid}">仲裁</button>`:''}
            ${own?'':`<button class="ibtn ghost" data-sell="${x.uid}">${(brk||bad)?'卖废品':'卖 '+money(sell)}</button>`}
          </div>
        </div></div></div>`;
    }
    const canNew=offer(x.p,'new');
    const canUsed=offer(x.u,'used');
    const nb=canNew?`<button class="buy n" data-buy="${x.n}" data-kind="new">新 ${money(x.p)}</button>`:'';
    const off=canNew&&canUsed&&x.p>x.u?Math.round((1-x.u/x.p)*100):0;
    const ub=canUsed?`<button class="buy u" data-buy="${x.n}" data-kind="used">二手 ${money(x.u)}</button>`:'';
    const status=x.p==null?'<span class="statonly only-used">停产 · 只有二手</span>':(x.u==null?'<span class="statonly only-new">仅全新</span>':'');
    const hit=tutMarkItem(curCat,x);
    const conflict=state.activeId?partConflict(curCat,x)||WCSeries.issue(job(),curCat,x):'';
    return `<div class="item${hit}"><div class="ic">${partIcon(curCat,x.kind,x)}</div>
      <div class="mid"><div class="n">${x.n}${hit?'<span class="tutbadge">按这个买</span>':''}${seriesTag(x)}</div>${conflict?`<div class="fit-why">${conflict}</div>`:''}<div class="s">${specOf(curCat,x)}${status}${off>=8?`<span class="statonly off">省 ${off}%</span>`:''}</div></div>
      <div class="acts">${nb}${ub}</div></div>`;
   }).join('')+(all.length>arr.length?`<div class="acts" style="justify-content:center;margin:10px 0 4px">
      <button class="mini" data-more="1">加载更多（还有 ${all.length-arr.length} 件）</button></div>`:'');
}
function bindShopList(){
  const toggleFit=document.getElementById('toggleGpuFit');
  if(toggleFit)toggleFit.onclick=()=>{filt.allGpu=!filt.allGpu;renderShopList();bindShopList();};
  const more=document.querySelector('[data-more]');
  if(more)more.onclick=()=>{shopLimit+=40;renderShopList();bindShopList();};
  document.querySelectorAll('[data-buy]').forEach(el=>el.onclick=()=>{
    const p=MAP[curCat].find(x=>x.n===el.dataset.buy);
    const used=el.dataset.kind==='used',price=used?p.u:p.p;
    if(price==null){toast(used?'这件没有二手货源':'这件已停产，只有二手');return;}
    // 提前还款、失物全损和退货失败叠加时，店里可能一张显卡也买不起。
    // 仅本单、适配且在部件费内的卡可以先收货款，交付时结清余款。
    const order=job();
    const advance=state.cash<price&&curCat==='gpu'&&upgradeOptions()?.fits(p)&&
      price<=(order.partBudget-(order.gpuAdvance||0));
    if(state.cash<price&&!advance){toast('现金不够，还差 '+money(price-state.cash));return;}
    const risk=used&&curCat!=='case'&&gday()>=4&&!openingOrder()?WCEconomy.profile(state).bad:0;
    const payment=advance?`现金不足。陈默可以先付 <b>${money(price)}</b> 买这张卡，交机时从部件费里扣掉。<br>用这笔预付款购买吗？`
      :`现金 ${money(state.cash)} → ${money(state.cash-price)}`;
    modal('确认购买',`<b>${p.n}</b><br>${used?'二手':'全新'}　单价 <b>${money(price)}</b><br>
      ${payment}${risk?'<br><small>二手件可能有故障，到货后可申请仲裁。</small>':''}`,()=>{
      /* 引导买件：只认当前步骤点名的那一件。锁可能被绕过、确认框也可能提前开着，
         所以在真正扣钱之前再核一次，买错了不扣钱也不入库。 */
      try{
        const st=(typeof coachStep==='function')?coachStep():null;
        if(st&&state.tut&&!state.tut.guideOff&&state.day===1&&st.k.indexOf('buy:')===0){
          const stepCat=st.k.slice(4);
          const want=tutPick(stepCat);
          if(curCat!==stepCat||!want||p.n!==want.n){
            toast('引导里先买「'+(want?want.n:'点名的那件')+'」');
            return;
          }
        }
      }catch(e){}
      if(advance){
        if(order!==job()||!upgradeOptions()?.fits(p)||price>order.partBudget-(order.gpuAdvance||0))return;
        order.gpuAdvance=yuan((order.gpuAdvance||0)+price);
        WCEconomy.post(state,price);
      }else if(state.cash<price){toast('现金不够');return;}
      WCEconomy.post(state,-price);
      // 购买风险与难度挂钩，开关引导不影响结果。
      const _bad=risk>0&&Math.random()<risk;
      addInv({cat:curCat,part:_bad?Object.assign({},p,{faulty:true}):p,paid:price,shop:used?'xianyu':'taobao',faulty:_bad});
      if(state.tut){
        /* 只有买到引导点名的那件才记；买别的（锁被绕过/提前买的）不算这步 */
        let _ok=true;try{const _w=tutWanted(curCat);_ok=!_w||p.n===_w;}catch(e){}
        if(_ok){
          state.tut.done.buy=true;state.tut.bought=state.tut.bought||{};state.tut.bought[curCat]=true;
          /* 记住刚入库这一件的 uid：开局仓库里有 90 件存货，装件步必须指对刚买的这件 */
          try{const _ni=state.inv[state.inv.length-1];state.tut.buyUid=state.tut.buyUid||{};if(_ni)state.tut.buyUid[curCat]=_ni.uid;}catch(e){}
        }
      }
      if(document.querySelector('#mask.guide-confirm')){
        prepareGuideStep();
        return;
      }
      const options=curCat==='gpu'?upgradeOptions():null;
      if(options){
        state.panel='inv';filt=defaultFilt();
        filt.focusGpu=state.inv[state.inv.length-1].uid;filt.allGpu=!options.fits(p)||!options.within(price);
        forceDocsView();
      }
      save();renderAll();
      if(options){scrollLeftTop();toast('已入库，点「装上这张」给陈默换卡');}
      else if(_bad)toast('收到故障件，去仓库申请仲裁');
      else if(!tutOn())toast('已入库，去仓库点「装上」');
    });
  });
  document.querySelectorAll('[data-sell]').forEach(el=>el.onclick=e=>{
    e.stopPropagation();
    const i=state.inv.findIndex(x=>x.uid===el.dataset.sell);if(i<0)return;
    const it=state.inv[i];
    if(it.owner){toast('客户自带的件不能卖');return;}
    /* 第 1 天：这批货是给顾客装机用的，不许卖 */
    try{
      if(state.day===1&&!(state.story&&state.story.flags&&state.story.flags.robbery)){
        if(!window.__nagSell){
          window.__nagSell=1;
          modal('旺财',
            '<div style="font-size:14.5px;line-height:1.9;color:#794764">'
            +'「别卖呀。」<br>'
            +'「这些是我一件件挑回来给顾客装机的，卖了拿什么接单？」<br><br>'
            +'<span style="color:#794764;font-size:12.5px">她挡在货架前面，一副不打算让开的样子。</span></div>',null);
          setTimeout(function(){ const y=document.getElementById('mYes'), n=document.getElementById('mNo');
            if(y) y.textContent='那我先去接单'; if(n) n.style.display='none'; },30);
        }else{
          toast('「这些是我买来给顾客装机的，不卖。」');
        }
        return;
      }
    }catch(e){}
    const sell=resaleValue(it);
    modal('确认卖出',`<b>${it.part.n}</b><br>买入 ${money(it.paid)}　回收 <b>${money(sell)}</b>`,()=>{
      const index=state.inv.indexOf(it);
      if(index<0)return;
      state.inv.splice(index,1);
      WCEconomy.post(state,sell);save();renderAll();toast('已卖出');});
  });
  document.querySelectorAll('[data-claim]').forEach(el=>el.onclick=e=>{
    e.stopPropagation();
    const i=state.inv.findIndex(x=>x.uid===el.dataset.claim);if(i<0)return;
    const it=state.inv[i];
    if(it.owner||!it.faulty||it.claim)return;
    const win=Math.random()<WCEconomy.profile(state).win;
    if(win){
      WCEconomy.post(state,it.paid||0);
      state.inv.splice(i,1);
      toast('仲裁成功，退回 '+money(it.paid||0));
    }else{
      it.claim='fail';
      toast('仲裁失败：卖家不认，钱要不回来了');
    }
    save();renderAll();
  });
  document.querySelectorAll('[data-install]').forEach(el=>el.onclick=e=>{
    e.stopPropagation();
    if(!state.activeId){toast('先接受一个工单才能装机');return;}
    if(!el.isConnected)return;
    const i=state.inv.findIndex(x=>x.uid===el.dataset.install);if(i<0)return;
    const it=state.inv[i];
    if(it.broken){toast('坏件装不上，只能当废品卖');return;}
    if(it.owner&&it.owner!==state.activeId){toast('这是客户自带的件，只能装在他那一单上');return;}
    const upgrade=it.cat==='gpu'&&isReopeningDay()&&isChenmoUpgrade(job());
    const wasAssembled=assembled();
    const ok=placePart(it.cat,it.part,it.paid,it.shop,it.owner,it.uid);
    if(ok==='ok'){
      state.inv.splice(i,1);
      saveBench();
      if(state.tut){
        /* 装错同类件不算这步：只有引导点名的那件压上台面才记 */
        let _ok=true;try{const _w=tutWanted(it.cat);_ok=!_w||(it.part&&it.part.n===_w);}catch(e){}
        if(_ok){state.tut.done.install=true;state.tut.parts=state.tut.parts||{};state.tut.parts[it.cat]=true;}
      }
      if(upgrade&&isMobile())mViewSet('bench',true);
      save();
      if(!benchDemoAfterInstall(it,wasAssembled))renderAll();
      SFX.install(it.cat);
    }else toast(ok);
  });
}
/* ===== 维修单：客户机器上工作台 =====
   不给「付费检测」，只给现场证据：现象、拆机看到的、听到的。
   判断靠玩家自己按维修常识推——换错件钱就白花，客户还得再跑一趟。
   维修手册是维修工本来就该会的东西，做成可查的表，不算提示作弊。 */
const REPAIR_KB=[
 {k:'psu',n:'电源',s:['按开机键毫无反应：电源灯不亮、风扇一下都不转',
   '偶尔能点亮，一进游戏就整机断电重启','机箱里闻到一股糊味','电源风扇不转（堵转），外壳发烫'],
   v:'完全没反应 / 一带载就断电 → 先查电源'},
 {k:'ram',n:'内存',s:['随机蓝屏，错误码 MEMORY_MANAGEMENT 或 IRQL_NOT_LESS_OR_EQUAL',
   '重启后有时能过，用一会儿又蓝','风扇转、但反复自检重启，屏幕一直不亮','两条内存时，拔掉一条反而能点亮'],
   v:'随机蓝屏 + 重装系统无效 → 查内存'},
 {k:'gpu1',n:'显卡',s:['开机就花屏、竖条纹','进系统后驱动反复掉（TDR），画面一黑又恢复',
   '能听到进系统的提示音，但屏幕一直是黑的','换线、换接口、换显示器都没用'],
   v:'花屏 / 掉驱动 → 先查显卡'},
 {k:'mb',n:'主板',s:['风扇都转、屏幕全黑，主板一声不响','USB 口全部失灵，键盘灯不亮',
   '电容鼓包、顶部爆浆','偶尔能点亮，进系统几秒就重启'],
   v:'能通电但不 POST、还不报警 → 查主板'},
 {k:'disk',n:'硬盘',s:['系统卡死，硬盘灯长亮不灭','机械盘有咔哒、咔哒的异响',
   'BIOS 里时有时无地认不到盘','SMART 报重映射扇区，文件开始损坏'],
   v:'卡死 + 灯长亮 + 异响 → 查硬盘'},
 {k:'cpu',n:'CPU',s:['风扇转、不显示，主板连续短鸣','散热器烫手，但风扇根本不转',
   '拆下散热器，针脚发黑或弯曲','一按开机就瞬间断电保护'],
   v:'CPU 极少坏，先看针脚和供电再下结论'},
 {k:'dust',n:'散热（积灰）',s:['高负载几分钟就自动关机','风扇狂转、噪音很大',
   '出风口积灰成毡，硅脂干裂发白','待机温度就 70 度以上'],
   v:'温度一高就关机 → 清灰换硅脂，别急着换件'},
 {k:'os',n:'系统 / 软件',s:['蓝屏，但硬件自检全部正常','最近装过驱动或系统更新之后开始',
   '安全模式下不蓝屏','硬盘 SMART 正常，内存 memtest 也过'],
   v:'硬件都正常还蓝屏 → 先重装系统'}
];
/* 检测卡显示模拟自检阶段。故障代号与维修手册、实际换件判定共用。 */
const POST_HINTS={
  psu:['--','没有供电。先查电源和供电线。'],
  ram:['C1','内存自检失败。分开测试每根内存条。'],
  gpu1:['25','显示设备初始化异常。检查显卡和显卡供电。'],
  mb:['00','主板未完成自检。先检查主板供电和插槽。'],
  disk:['A2','存储设备识别异常。检查硬盘和数据线。'],
  cpu:['00','处理器未完成初始化。检查 CPU 和主板针脚。'],
  dust:['A0','开机自检通过。高负载时关机，留意积灰和温度。'],
  os:['9C','硬件自检通过。检查系统和启动项。']
};
function diagnoseFault(fault){
  return POST_HINTS[fault]||['A0','自检通过，暂未发现异常。'];
}
function diagnoseBench(j){
  if(!j||!state.benches?.[j.id])return diagnoseFault(j?.repair.fault);
  const bad=s=>s?.faulty||s?.part?.faulty;
  if(!build.psu||bad(build.psu))return diagnoseFault('psu');
  if(!build.mb||bad(build.mb))return diagnoseFault('mb');
  if(!build.cpu||bad(build.cpu))return diagnoseFault('cpu');
  if(!build.rams.some(Boolean)||build.rams.some(bad))return diagnoseFault('ram');
  if(bad(build.gpu1)||bad(build.gpu2)||!build.gpu1&&!part('cpu').ig&&!managementDisplay(part('mb')))return diagnoseFault('gpu1');
  const disks=[...build.m2,...build.sata];
  if(!disks.some(Boolean)||disks.some(bad))return diagnoseFault('disk');
  if(!build.cooler||!build.paste)return ['00','散热组件未装好，先完成安装。'];
  const f=j.repair.fault;
  if((f==='os'||f==='dust')&&!repState(j.id)[f])return diagnoseFault(f);
  return diagnoseFault();
}
function repairKB(k){return REPAIR_KB.find(x=>x.k===k)||null;}
/* 机器筛选条件只保存在代码中。函数序列化到存档会变成空对象。 */
const SEVEN_MACHINE={
  cpu:c=>c.s==='LGA1151V2'&&/i5-8400/.test(c.n),
  mb:b=>b.s==='LGA1151V2'&&b.m==='DDR4',
  ram:r=>r.m==='DDR4'&&r.cap>=8,psu:p=>p.w>=300,
  case:k=>k.ff.includes('MATX'),disk:d=>d.kind==='sata'
};
function repairMachine(job){
  const previous=WCReturnJobs.forRepair(job,state);
  if(previous)return previous;
  // 维修单自带完整整机。机箱、散热器与硬盘都要配得上这块主板。
  const sp=job.storyId==='g5'?SEVEN_MACHINE:SPEC[job.cat][job.tier];
  const cpu=pickCheap(C,sp.cpu,true);
  const mb=pickCheap(B,b=>sp.mb(b)&&(!cpu||b.s===cpu.s&&cpuMemoryFits(cpu,b)),true);
  const compatibleRAM=r=>sp.ram(r)&&(!mb||r.m===mb.m)&&(r.mult||1)===1;
  const ram=pickCheap(M,r=>compatibleRAM(r)&&r.cap>=(job.target?.ram||0),true)
    ||pickCheap(M,compatibleRAM,true);
  /* 机箱必须装得下这块主板的板型，硬盘必须插得上（M.2 槽为 0 就只挑 SATA） */
  const cool=cpu?pickCheap(H,h=>h.cap>=coolNeed(cpu)&&h.s.includes(cpu.s),true):null;
  const fits=k=>(!mb||k.ff.includes(mb.ff))&&k.bay>=1&&(!cool||(cool.h<=k.mc&&(cool.rad||0)<=k.rad));
  const kase=pickCheap(K,k=>sp.case(k)&&fits(k),true)||pickCheap(K,fits,true);
  const storage=d=>d.kind==='m2'?mb?.m2>0:mb?.sata>0;
  const disk=(job.repair.fault==='disk'&&pickCheap(ST,d=>storage(d)&&d.kind==='hdd',true))
    ||pickCheap(ST,d=>storage(d)&&sp.disk(d),true)||pickCheap(ST,storage,true);
  const psu=pickCheap(P,sp.psu,true);
  let gpu=sp.gpu?pickCheap(G,g=>sp.gpu(g)&&(!kase||g.len<=kase.mg),true):null;
  if(!gpu&&cpu&&!cpu.ig)gpu=pickCheap(G,g=>!kase||g.len<=kase.mg,true);
  const b=newBuild(),put=(k,p)=>{if(p)b[k]={part:p,paid:0,shop:'own',owner:job.id};};
  put('case',kase);put('psu',psu);put('mb',mb);put('cpu',cpu);put('cooler',cool);put('gpu1',gpu);
  b.paste=!!(cpu&&cool);
  if(ram)b.rams[0]={part:ram,paid:0,shop:'own',owner:job.id};
  if(disk){const arr=disk.kind==='m2'?'m2':'sata';b[arr][0]={part:disk,paid:0,shop:'own',owner:job.id};}
  const f=job.repair.fault;
  const slot=f==='ram'?b.rams[0]:(f==='disk'?(b.m2[0]||b.sata[0]):b[f]);
  if(slot&&slot.part&&f!=='dust'&&f!=='os'){slot.faulty=true;slot.part=Object.assign({},slot.part,{faulty:true});}
  return b;
}
function repState(jid){
  state.diag=state.diag||{};
  return state.diag[jid]||(state.diag[jid]={dust:false,os:false,mistakes:0});
}
// 兼容性全部通过不代表机器修好了。检测前只提示现象，不提前公布故障件。
function repairIssue(j,mode='inspect'){
  const f=j.repair.fault,d=repState(j.id);
  const explain=mode==='deliver';
  const unresolved=mode==='note'?'对照维修手册排查，换件后可重新插卡检查。':
    isMobile()?'故障未排除，点「维修检查」':'故障未排除，查看右栏「维修检查」';
  if(f==='dust'&&!d.dust)return explain?'温度还是太高，请清灰并换硅脂':unresolved;
  if(f==='os'&&!d.os)return explain?'系统没重装，蓝屏原封不动':unresolved;
  const disks=[...build.m2,...build.sata];
  if(j.storyId==='g5'&&!disks.some(s=>s?.owner===j.id))return '某菇的照片在原硬盘里，请把原盘装回去';
  if([build.case,build.psu,build.mb,build.cpu,build.cooler,build.gpu1,build.gpu2,
    ...build.rams,...disks].some(s=>s?.faulty||s?.part?.faulty))
    return explain?'真正的故障件还在机器里':unresolved;
  if(f==='gpu1'&&!build.gpu1)return '花屏的显卡已拆下，还要换上一张能用的独显';
  if(f==='ram'&&!build.rams.some(Boolean))return '坏内存已拆下，还要换上内存';
  if(f==='ram'&&ramTotal()<(j.target?.ram||0))return '账目机还需要至少 '+j.target.ram+'G 内存';
  if(f==='gpu1'&&totalScore().ts<(j.target?.ts||0))return '换上的显卡还带不动原来的游戏';
  if(f==='disk'&&!disks.some(Boolean))return '坏盘已拆下，还要换上硬盘';
  if(f==='cpu'&&!build.cpu)return '旧 CPU 已拆下，还要装回一颗能用的 CPU';
  if(f==='mb'&&!build.mb)return '旧主板已拆下，还要装上主板';
  if(f==='psu'&&!build.psu)return '旧电源已拆下，还要换上电源';
  if(j.returnRepair){
    if(state.inv.some(x=>x.owner===j.id&&!x.faulty&&!x.part?.faulty))
      return '客户原来能用的配件还在仓库，请装回原机';
    if(f==='ram'&&ramTotal()<j.returnRepair.ram)
      return '请把内存恢复到原来的 '+j.returnRepair.ram+'G';
  }
  return '';
}
function inspection(j){
  const rows=checks();
  const issue=j?.repair&&repairIssue(j);
  if(issue)rows.unshift({ok:false,m:issue});
  return rows;
}
function showRepairCheck(){
  const j=job();
  if(!j?.repair)return;
  if(isMobile())mViewSet('checks',true);
  const box=document.querySelector('#jobInfo .diagbox'),panel=document.getElementById('panelRight');
  if(!box||!panel)return;
  if(isMobile()){
    const top=Math.max(0,document.getElementById('mobileBar')?.getBoundingClientRect().bottom||0);
    window.scrollBy({top:box.getBoundingClientRect().top-top-12,behavior:'instant'});
  }else{
    panel.scrollTop+=box.getBoundingClientRect().top-panel.getBoundingClientRect().top-14;
    const rect=box.getBoundingClientRect();
    if(rect.top<0||rect.bottom>innerHeight)box.scrollIntoView({block:'center',behavior:'instant'});
  }
}
function repairHTML(j){
  const d=repState(j.id);
  const issue=repairIssue(j,'note');
  const clues=(j.repair.clues&&j.repair.clues.length?j.repair.clues:(repairKB(j.repair.fault)||{s:[]}).s);
  const manual=REPAIR_KB.map(x=>`<div class="kbr"><b>${x.n}</b><span>${x.v}</span>
      <div class="kbs">${x.s.map(s=>'· '+s).join('<br>')}</div></div>`).join('');
  const labor=jobLabor(j);
  return `<div class="diagbox">
    <div class="dh">维修检查 · 故障现象</div>
    <div class="clues">${clues.map(c=>'<div class="cl">· '+c+'</div>').join('')}</div>
    ${d.mistakes?`<div class="dnote" style="color:#fa8fb6">已经返工 ${d.mistakes} 次，这单人工费降到 ${money(labor)}</div>`:''}
    <div class="dbtns">
      <button class="minibtn ${d.dust?'done':''}" data-fix="dust">${d.dust?'已清灰换硅脂':'清灰 + 换硅脂 ¥20'}</button>
      <button class="minibtn ${d.os?'done':''}" data-fix="os">${d.os?'系统已重装':'重装系统'}</button>
      <button class="minibtn" data-kb="1">维修手册</button>
      ${state.hasDiagCard?`<button class="minibtn" data-diag="1">插检测卡</button>`:''}
    </div>
    <div class="kb" id="kbBox" style="display:none">${manual}</div>
    <div class="dnote">${issue||'故障已排除，再核对一下整机配置。'}</div>
  </div>`;
}
function doRepairFix(jid,kind){
  const j=job();if(!j?.repair||j.id!==jid)return;
  const d=repState(jid);
  if(kind==='dust'){
    if(d.dust)return;
    if(!build.cpu||!build.cooler){toast('先装好 CPU 和散热器，再清灰保养');return;}
    if(state.cash<20){toast('现金不够，清灰材料要 ¥20');return;}
    WCEconomy.post(state,-20);d.dust=true;
    if(build.cpu&&build.cooler)build.paste=true;
    toast(j.repair.fault==='dust'?'吹干净、换上新硅脂，温度降下来了':'清完灰，还是老样子');
  }else{
    if(d.os)return;
    if(!build.sata.some(Boolean)&&!build.m2.some(Boolean)){toast('请先装回硬盘');return;}
    d.os=true;
    toast(j.repair.fault==='os'?'系统重装完，蓝屏没再出现':'重装完系统，问题照旧');
  }
  save();renderAll();
}
function applyPaste(){
  if(!part('cpu')){toast('先装 CPU');return;}
  if(build.paste){toast('已经涂过了');return;}
  if(build.cooler){toast('先拆下散热器，再涂硅脂');return;}
  if(!part('mb')){toast('先把台面上的 CPU 拆回仓库，再装主板');return;}
  build.paste=true;
  if(!tutOn()&&reducedMotion())toast('硅脂涂好了，可以压散热器了');
  if(state.tut?.done)state.tut.done.paste=true;
  saveBench();
  save();
  if(!showBenchDemo(benchPhoto({cat:'paste'}),'硅脂已涂好',1400,part('cpu')?.n))renderAll();
}
/* 安装和存档在点按时完成。特写只负责这次画面交接，不持有订单数据。 */
let _benchDemoT=0,_benchStageT=0,_benchDemoOn=false;
function reducedMotion(){
  return document.body.classList.contains('no-motion')||motionChoice==='off'||(motionChoice!=='on'&&motionSystem.matches);
}
function clearBenchDemo(){
  clearTimeout(_benchDemoT);
  clearTimeout(_benchStageT);
  _benchDemoOn=false;
  const el=document.getElementById('buildFlash');
  el.setAttribute('inert','');
  el.classList.remove('on');
  el.onclick=null;
  const img=document.getElementById('bfImg');
  img.onload=img.onerror=null;
}
document.getElementById('buildFlash').onkeydown=e=>{
  if((e.key==='Enter'||e.key===' ')&&_benchDemoOn){
    e.preventDefault();
    e.currentTarget.click();
  }
};
function showBenchDemo(photo,label,hold,name){
  clearBenchDemo();
  const guided=tutOn()&&!tutFree();
  if(!photo?.src||reducedMotion()){
    if(guided)advanceGuide();
    return guided;
  }
  const owner=state;
  const el=document.getElementById('buildFlash'),img=document.getElementById('bfImg');
  let prepared=false;
  const prepare=()=>{
    if(prepared||owner!==state||el.onclick!==finish)return;
    prepared=true;
    if(guided)prepareGuideStep();
  };
  const finish=()=>{
    if(el.onclick!==finish)return;
    // 轻触略过和图片加载失败也走同一出口，不能把旧列表留给下一步。
    try{prepare();}
    finally{
      clearBenchDemo();
      if(owner===state)coachRefresh(true);
    }
  };
  coachHide(guided);
  _benchDemoOn=true;
  el.onclick=finish;
  el.removeAttribute('inert');
  el.classList.remove('ready','reveal');
  el.classList.toggle('reveal',!!photo.finish);
  el.style.setProperty('--focus',photo.focus[0]/7.24+'% '+photo.focus[1]/5.43+'%');
  el.style.setProperty('--hold',hold+'ms');
  // 缓存首次解码也可能很慢。计时从照片就绪开始，失败或超时都不挡住下一步。
  const ready=()=>{
    if(el.onclick!==finish||el.classList.contains('ready'))return;
    clearTimeout(_benchDemoT);
    el.classList.add('ready');
    _benchDemoT=setTimeout(finish,hold);
  };
  img.onload=ready;
  img.onerror=finish;
  img.parentElement.querySelector('.board-layers')?.remove();
  img.insertAdjacentHTML('afterend',photo.markup);
  document.getElementById('bfLabel').textContent=label;
  document.getElementById('bfPart').textContent=name||'';
  el.classList.add('on');
  if(guided)_benchStageT=setTimeout(prepare,190);
  _benchDemoT=setTimeout(finish,2000);
  img.src=photo.src;
  if(img.complete&&img.naturalWidth)ready();
  return guided;
}

// 只有玩家亲手安装成功才播。购买入库、读档和把旧机搬上台不逐件弹窗。
function benchDemoAfterInstall(it,wasAssembled){
  const {cat,part:p}=it;
  const finish=!wasAssembled&&assembled();
  const m2=cat==='disk'&&p.kind==='m2';
  const photo=benchPhoto(it);
  if(photo)photo.finish=finish;
  const labels={mb:'主板已就位',cpu:'CPU 已装好',cooler:'散热器已固定',ram:'内存已插好',
    gpu:build.gpu2?'第二张显卡已装好':'显卡已装好',disk:m2?'M.2 硬盘已固定':'硬盘已装好',
    psu:'电源已就位',case:finish?'整机已装好':'机箱已就位'};
  const hold=finish?1800:tutOn()&&!tutFree()?1300:1100;
  return showBenchDemo(photo,labels[cat],hold,p.n);
}
// 台面和机箱都可以先开工。只有真正占用插槽的部件才依赖主板。
function boardAttachment(){
  if(build.cooler)return '散热器';
  if(build.cpu)return 'CPU';
  if(build.rams.some(Boolean))return '内存';
  if(build.gpu1||build.gpu2)return '显卡';
  if(build.m2.some(Boolean))return 'M.2 硬盘';
  if(build.sata.some(Boolean))return 'SATA 硬盘';
  return '';
}
function removeReason(k){
  if(k==='cpu'&&build.cooler)return '先拆下散热器，再拆 CPU';
  if(k==='mb'){
    const attached=boardAttachment();
    if(attached)return '先拆下'+attached+'，再拆主板';
  }
  return '';
}
function slotRequirement(k){
  if(k==='psu'||k==='case')return '';
  if(k==='mb'||k==='cpu'){
    // 旧存档可能只剩悬空的 CPU 或散热器，允许逐件收回，不替玩家报废。
    const left=k==='mb'?boardAttachment():build.cooler?'散热器':'';
    if(left)return '请先把台面上的'+left+'拆回仓库';
    if(k==='mb')return '';
  }
  if(!build.mb)return '先装主板';
  if(k==='cooler'){
    if(!build.cpu)return '先装 CPU';
    if(!build.paste)return '先涂硅脂';
  }
  if((k==='gpu1'||k==='gpu2')&&part('mb').pcie===0)return '主板没有可用的显卡位';
  if(k==='gpu2'){
    if(part('mb').pcie<2)return '主板只有一个显卡槽';
    if(!build.gpu1)return '先装第一张显卡';
  }
  return '';
}
function sataLimit(){
  const mb=part('mb'),cs=part('case');
  if(!mb)return 0;
  // 机箱未定时也不能给 EATX 工作站套上迷你 NAS 箱的十二盘位。
  const bays=cs?cs.bay:K.reduce((n,k)=>k.ff.includes(mb.ff)?Math.max(n,k.bay):n,0);
  return Math.min(mb.sata,bays);
}
function alignDiskBays(b){
  // 机箱换小、低号位有空时，将原盘移入实际存在的托架，编号、所有权和价格一起移动。
  if(!b?.case||!b.mb||!b.sata)return;
  const limit=Math.min(b.case.part.bay,b.mb.part.sata);
  for(let i=limit;i<b.sata.length;i++){
    if(!b.sata[i])continue;
    const first=b.sata.findIndex(x=>!x);
    if(first<0||first>=limit)break;
    b.sata[first]=b.sata[i];b.sata[i]=null;
  }
}
function m2Label(b){
  return !b.m2?'无 M.2 插槽':b.m2spec&&b.m2spec!=='—'?b.m2spec:'NVMe';
}
function diskSize(n){return n>=1000?n/1000+'T':n+'G';}
function caseConflict(cs,mb,cooler,gpu,sataCount){
  if(!cs)return '';
  if(mb&&!cs.ff.includes(mb.ff))return '机箱不支持 '+mb.ff+' 主板';
  if(gpu&&gpu.len>cs.mg)return '显卡太长，机箱限长 '+cs.mg+'mm';
  if(cooler?.h>cs.mc)return '散热器太高，机箱限高 '+cs.mc+'mm';
  if(cooler?.rad>(cs.rad||0))return '机箱不支持 '+cooler.rad+'mm 冷排';
  if(sataCount>cs.bay)return '机箱硬盘位不足，最多 '+cs.bay+' 块 SATA 硬盘';
  return '';
}
// 商店可以提前备货，只提示与当前机器冲突的规格。仓库实际安装时另查空位与装拆顺序。
function partConflict(cat,p){
  const mb=part('mb'),cs=part('case');
  if(mb){
    if(cat==='gpu'&&mb.pcie===0)return '主板没有可用的显卡位';
    if(cat==='cpu'&&mb.s!==p.s)return '插槽不匹配，主板 '+mb.s+'，CPU '+p.s;
    if(cat==='cooler'&&!p.s.includes(mb.s))return '缺少 '+mb.s+' 扣具';
    if(cat==='cpu'&&!cpuMemoryFits(p,mb))return '这颗 CPU 不支持 X99 的 DDR3 主板';
    if(cat==='ram'&&p.m!==mb.m)return '主板用 '+mb.m+'，这条是 '+p.m;
    if(cat==='disk'&&p.kind==='m2'&&!mb.m2)return '这块主板没有 M.2 插槽';
    if(cat==='disk'&&p.kind!=='m2'&&!mb.sata)return '这块主板没有 SATA 接口';
  }
  if(cat==='case'&&part('gpu2')?.len>p.mg)return '第二张显卡超过机箱限长 '+p.mg+'mm';
  if(['case','mb','cooler','gpu'].includes(cat)){
    return caseConflict(cat==='case'?p:cs,cat==='mb'?p:mb,cat==='cooler'?p:part('cooler'),
      cat==='gpu'?p:part('gpu1'),build.sata.filter(Boolean).length);
  }
  return '';
}
// 仓库提示和实际落位共用这次检查。失败时不改工作台、库存或成本。
function planPart(cat,p){
  if(!p||p.broken||p.faulty)return {error:'故障件不能装机'};
  const mb=part('mb');
  if(cat==='gpu'&&job()?.igOnly)return {error:'客户只要核显，不装独立显卡'};
  const key=cat==='gpu'?(build.gpu1?'gpu2':'gpu1'):cat;
  if(build[key]&&cat!=='disk'&&cat!=='ram'){
    return {error:cat==='gpu'?'显卡槽已满':'已装'+CNAME[cat]+'，更换前先拆下'};
  }
  const missing=slotRequirement(key);
  if(missing)return {error:missing};
  const conflict=partConflict(cat,p);
  if(conflict)return {error:conflict};
  if(key==='gpu2'&&build.gpu1.part.n!==p.n)return {error:'双卡必须同型号'};
  if(cat==='ram'){
    const count=p.mult||1;
    if(ramTotal()+p.cap*count>mb.max)return {error:'超过主板内存上限 '+mb.max+'G'};
    const indices=[];
    for(let i=0;i<mb.dimm&&indices.length<count;i++)if(!build.rams[i])indices.push(i);
    if(indices.length===count)return {row:'rams',indices};
    return {error:count>1?'套条需要 '+count+' 个空槽':'内存槽已满'};
  }
  if(cat==='disk'){
    const isM2=p.kind==='m2',row=isM2?'m2':'sata',limit=isM2?mb.m2:sataLimit();
    if(!limit)return {error:'没有可用的 SATA 盘位'};
    if(build[row].filter(Boolean).length<limit){
      for(let i=0;i<limit;i++)if(!build[row][i])return {row,indices:[i]};
    }
    if(!isM2&&part('case')?.bay<mb.sata)return {error:'机箱 SATA 盘位已满（'+limit+' 个）'};
    return {error:(isM2?'M.2 槽':'SATA 位')+'已满（'+limit+' 个）'};
  }
  return CNAME[cat]?{key}:{error:'未知类型'};
}
function placePart(cat,p,paid,shop,owner,uid){
  const {error,row,indices,key}=planPart(cat,p);
  if(error)return error;
  const item={part:p,paid,shop,owner:owner||null,uid};
  if(row){
    if(indices.length>1){
      do{item.kitId='k'+(uidSeq++);}while(build.rams.some(r=>r?.kitId===item.kitId));
    }
    indices.forEach((i,j)=>{build[row][i]={...item,paid:j===0?paid:0};});
  }else{
    build[key]=item;
    if(key==='case')alignDiskBays(build);
    if(key==='cpu'){build.paste=false;delete build.legacyMemoryPair;}
  }
  return 'ok';
}
function idleHTML(){
  const open=state.jobs.filter(j=>j.status==='open').length;
  const done=closedCount();
  const total=state.dayTotal||state.jobs.length;
  const storyOpen=state.jobs.filter(j=>storyOrder(j)&&['open','taken'].includes(j.status)).length;
  return `<div class="idle">
    <div class="idle-hero">
      <div class="k">现金 · ${dayLabel().full}</div>
      <div class="v">${money(state.cash)}</div>
      <div class="sub">${state.date}　今日 ${done}/${total} 单已完成</div>
    </div>
    <div class="idle-grid">
      <div class="cell"><b>${open}</b><span>待接工单</span></div>
      <div class="cell"><b>${done}</b><span>已交付</span></div>
      <div class="cell"><b>${state.inv.length}</b><span>仓库件数</span></div>
      <div class="cell"><b>${storyOpen||'-'}</b><span>剧情待办</span></div>
    </div>
    <div class="idle-tip">${storyOpen?'剧情单已在单据页标出，点进工单继续。':'从单据页挑一单 <b>接受</b>，工作台和兼容性检查就会亮起来。'}</div>
  </div>`;
}
function idleTipsHTML(){
  const tips=[
    '不能开机就没法交付：先看「兼容性检查」，红色的必须全部消掉。',
    '客户只要全新件时，二手件会被当场挑出来，别赌。',
    '标了「配件按实收」的工单只赚手工费，超出预算要自己补。普通单可以赚差价。',
    '先看工单上的用途和档位，再去软件库查性能要求。',
    '机箱限长、电源功率、散热高度——这三样最容易在最后翻车。',
    '普通询价每天换一批。接下来的订单才要赶交期，逾期会赔钱。'
  ];
  const pick=tips[state.day%tips.length];
  return `<div class="tipcard"><div class="t">今日提示</div>${pick}</div>
    <div class="tipcard"><div class="t">进度</div>${dayLabel().full} · 已交付 ${closedCount()} / ${state.dayTotal||state.jobs.length} 单</div>`;
}
function renderIdle(){
  document.getElementById('panelRight').classList.add('idle');
  const mid=document.getElementById('panelMid');
  if(mid)mid.style.display='';
  if(isMobile()){const bb=document.getElementById('benchBox');if(bb)bb.style.display='none';}
  const hd=document.getElementById('chkHd');if(hd)hd.style.display='none';
  const jb=document.getElementById('jobInfo');if(jb)jb.innerHTML='';
  const ck=document.getElementById('checks');if(ck)ck.innerHTML='';
  const db=document.getElementById('deliverBox');if(db)db.innerHTML=idleTipsHTML();
  const em=document.getElementById('emptyMid');
  if(em){em.classList.remove('empty');em.innerHTML=idleHTML();}
  const bar=document.getElementById('actionBar');if(bar){bar.classList.remove('on');bar.innerHTML='';}
}
function renderActionBar(){
  const bar=document.getElementById('actionBar');
  const j=state.activeId?job():null;
  if(!j){bar.classList.remove('on');bar.innerHTML='';return;}
  /* 还没装任何件时没有可交付的东西：不要常驻「交付 · 成本 ¥0」大条占屏。 */
  if(benchIsEmpty()){bar.classList.remove('on');bar.innerHTML='';return;}
  const cost=totalCost();
  bar.classList.add('on');
  bar.innerHTML=`<button class="mini" id="abInv">仓库</button>
    ${j.repair?'<button type="button" class="btn-soft" id="abRepair">维修检查</button>':''}
    <button class="primary" id="abDeliver">交付 · 成本 ${money(cost)}</button>
    ${requiredStoryOrder(j)?`<button class="mini" id="abClear">清空</button>`:`<button class="bad mini" id="abGive">放弃</button>`}`;
  document.getElementById('abInv').onclick=()=>{state.panel='inv';save();renderAll();scrollLeftTop();};
  document.getElementById('abDeliver').onclick=confirmDeliver;
  const diag=document.getElementById('abRepair');if(diag)diag.onclick=showRepairCheck;
  const g=document.getElementById('abGive');
  if(g)g.onclick=()=>{const b=document.getElementById('btnAbandon');if(b)b.click();else toast('在右侧面板操作');};
  const c=document.getElementById('abClear');
  if(c)c.onclick=()=>{const b=document.getElementById('btnClearBench');if(b)b.click();else toast('在右侧面板操作');};
}
function renderBench(){
  const active=state.activeId;
  document.getElementById('benchBox').style.display=active?'':'none';
  document.getElementById('emptyMid').style.display=active?'none':'';
  if(!active){ renderIdle(); return; }
  document.getElementById('panelRight').classList.remove('idle');
  document.getElementById('chkHd').style.display='';
  const midEl=document.getElementById('panelMid');if(midEl)midEl.style.display='';
  const j=job();if(!j)return;
  /* 换工单时，把上一单留在这里的「交付成功/失败」卡片清掉，别和新工单的信息混在一起 */
  {
    const rb=document.getElementById('result');
    if(rb&&rb.innerHTML.trim()&&(rb.dataset.job||'')!==String(state.activeId||'')){rb.className='';rb.innerHTML='';delete rb.dataset.job;}
  }
  document.getElementById('benchTitle').textContent=isReopeningDay()&&isChenmoUpgrade(j)
    ?'陈默的旧电脑 · 加装显卡':`工作台 · ${j.story?'剧情 · ':''}${j.cat} · ${j.name}`;
  renderUpgradeGuide(j);
  const t=j.target;
  /* 多单同时施工时，电脑端在「当前工单」标题右边给一组上一单/下一单（手机上顶部工单条已有）。
     以前只有手机条和工单卡上的「切换」，桌面端等于没有入口。 */
  const tk=takenJobs(),tkIdx=tk.findIndex(x=>x.id===j.id)+1;
  const swHTML=(!isMobile()&&tk.length>1)
    ? `<div class="jsw"><button type="button" data-sw="-1" aria-label="上一单" title="上一单">‹</button>
         <span>${tkIdx} / ${tk.length}</span>
         <button type="button" data-sw="1" aria-label="下一单" title="下一单">›</button></div>`
    : '';
  const equipment=j.visit||j.repair?[]:WCOrders.equipment(j);
  const info=document.getElementById('jobInfo');
  info.classList.toggle('with-repair',!!j.repair);
  info.innerHTML=`<div class="jobinfo-h"><h3>当前工单${storyOrder(j)?'<span class="story-stamp">剧情</span>':''}</h3>${swHTML}</div>
    <div class="verify-brief">
      <div class="verify-name"><b>${j.name}</b></div>
      <div>${j.client} · ${WCOrders.task(j)}</div>
      ${j.repair?'':'<div>'+WCOrders.purpose(j)+'</div>'}
      ${equipment.length?'<div class="verify-request">'+equipment.join(' · ')+'</div>':''}
      ${j.extra?.length?'<div class="verify-request">'+j.extra.join('<br>')+'</div>':''}
      ${!j.repair&&!j.hideScore&&(t.cs||t.ts)?'<details class="lab-ref"><summary>店内性能参考</summary>'+fmtTarget(t)+'</details>':''}
      <div class="verify-pay"><span>${partsLabel(j)} <b>${money(j.partBudget)}</b></span>
      <span>${workLabel(j)} <b>${money(jobLabor(j))}</b></span></div>
    </div>`
    +(j.repair?repairHTML(j):'');
  document.querySelectorAll('#jobInfo [data-sw]').forEach(b=>b.onclick=e=>{
    e.stopPropagation();switchJob(+b.dataset.sw);
  });
  if(j.repair){
    document.querySelectorAll('[data-fix]').forEach(b=>b.onclick=()=>doRepairFix(j.id,b.dataset.fix));
    const kb=document.querySelector('[data-kb]');
    if(kb)kb.onclick=()=>{const box=document.getElementById('kbBox');if(box)box.style.display=box.style.display==='none'?'':'none';};
    const dg=document.querySelector('[data-diag]');
    if(dg)dg.onclick=()=>{try{window.__ARC.diagCard();}catch(e){}};
  }
  renderBenchDOM();renderChecks();renderActionBar();
}
/* 必备件表：新增品类只改这里，检查项自动生成 */
const REQ_SLOTS=[
  ['case',  '机箱',  ()=>!!part('case'),                                     '缺少机箱'],
  ['mb',    '主板',  ()=>!!part('mb'),                                       '缺少主板'],
  ['cpu',   'CPU',   ()=>!!part('cpu'),                                      '缺少 CPU'],
  ['ram',   '内存',  ()=>ramTotal()>0,                                       '缺少内存'],
  ['psu',   '电源',  ()=>!!part('psu'),                                      '缺少电源'],
  ['cooler','散热器',()=>!!part('cooler'),                                   '缺少散热器'],
  ['disk',  '硬盘',  ()=>build.m2.some(Boolean)||build.sata.some(Boolean),   '缺少硬盘（没有存储装不了系统）']
];
/* 部件图标：由 3D 引擎预渲染，随页面内联，离线可用 */
const PART_ICON={gpu:__IMG76,cpu:__IMG77,ram:__IMG78,mb:__IMG79,psu:__IMG80,case:__IMG81,cooler:__IMG82,disk:__IMG83,m2:__IMG84};
// 工作台的 CPU 使用无字的对应封装，商店与仓库共用同一套商品照。
function pict(part){
  return part?.cs!=null?WCCatalogArt.cpu(part.s):pictExact(part);
}
function pictExact(part){return WCCatalogArt.lookup(part).src;}
function partIcon(cat,kind,part){
  const {src,sample}=WCCatalogArt.lookup(part);
  const key=cat==='disk'&&kind==='m2'?'m2':cat;
  if(!src&&!PART_ICON[key])return icon(key);
  const tag=sample?' data-sample="1" alt="同类示意图"':' alt=""';
  return `<img class="pico photo"${tag} src="${src||PART_ICON[key]}">`;
}
// 单据、工作台和交机共用同一套约定。指定件和明确写在单上的用途不能靠抽查跳过。
function orderIssues(j){
  if(!j||j.repair)return [];
  const issues=j.visit?[]:WCOrders.performanceIssues(j,build),gpus=[build.gpu1,build.gpu2].filter(Boolean);
  if(j.newOnly||j.grade==='high'){
    const used=[build.case,build.psu,build.mb,build.cpu,build.cooler,...gpus,
      ...build.rams,...build.m2,...build.sata].filter(s=>s?.shop==='xianyu');
    if(used.length)issues.push('客户只要全新件，已用 '+used.length+' 个二手件');
  }
  if(j.newFor?.length){
    const used=j.newFor.filter(k=>build[k]?.shop==='xianyu').map(k=>CNAME[k]||k);
    if(used.length)issues.push(used.join('、')+' 要用全新件');
  }
  if(j.igOnly&&(gpus.length||build.cpu&&!part('cpu').ig))
    issues.push('请用自带核显的 CPU，不装独立显卡');
  if(j.gpuPref&&(!gpus.length||gpus.some(s=>!brandOK(s.part,j.gpuPref))))
    issues.push('客户指定 '+prefName(j.gpuPref)+' 显卡');
  if(j.ultra&&!(part('gpu1')?.ts>=48000))issues.push('指定 RTX 5090 级别显卡');
  if(j.grade==='high'||j.linePlan==='value'){
    const groups={mb:[build.mb],cooler:[build.cooler],psu:[build.psu],case:[build.case],
      gpu:gpus,ram:build.rams,disk:build.sata.concat(build.m2)};
    for(const [cat,items] of Object.entries(groups)){
      for(const it of items){
        const reason=it&&WCSeries.issue(j,cat,it.part);
        if(reason){issues.push(reason);break;}
      }
    }
    if(j.grade==='high'){
      if(part('cpu')&&part('cpu').cs<19539)issues.push('旗舰单需 9700X 同级或更快的 CPU');
      if(!part('gpu1')||part('gpu1').ts<30445)issues.push('旗舰单需 9070 XT 同级或更快的显卡');
    }
  }
  if(j.dualGpu&&gpus.length!==2)issues.push('需要两张同型号显卡');
  if(j.hddCount&&build.sata.filter(s=>s?.part.kind==='hdd').length<j.hddCount)
    issues.push('机械硬盘不足 '+j.hddCount+' 块');
  if(WCOrders.water(j)&&!part('cooler')?.rad)issues.push('客户要求水冷散热器');
  return issues;
}
function checks(){
  const order=state.activeId?job():null;
  const b={case:part('case'),mb:part('mb'),cpu:part('cpu'),cooler:part('cooler'),
    gpu1:part('gpu1'),gpu2:part('gpu2'),psu:part('psu')};
  const out=[],add=(ok,m,soft=false)=>out.push({ok,m,soft});
  // 物理限制不能靠后期验机概率放行。分类与提示措辞无关。
  const physical=(ok,m)=>out.push({ok,m,hard:true});
  REQ_SLOTS.forEach(([,,has,err])=>{if(!has())physical(false,err);});
  // 未装齐时在「检查」页提醒性能；装齐后同步到顶部。隐藏分数的单只给方向。
  const incomplete=out.length>0;
  const unmet=(m,soft=false)=>out.push({ok:false,m,soft,target:true});
  if(order?.target&&!order.repair&&b.cpu){
    const want=order.target,score=totalScore();
    if(score.cs<want.cs)unmet('CPU 多核性能不足',incomplete);
    if(!isChenmoUpgrade(order)&&(b.gpu1||b.cpu.ig)&&score.ts<want.ts){
      const source=b.gpu1?'显卡':'核显';
      unmet(source+'性能不足',incomplete);
    }
  }
  if(isChenmoUpgrade(order)){
    const changed=build.gpu1&&build.gpu1.owner!==order.id;
    if(!changed)add(false,b.gpu1?'请换下陈默带来的原显卡':'还没给陈默装独立显卡');
    else if(b.gpu2)add(false,'陈默只要一张独显，请拆下第二张卡');
    else{
      const score=totalScore().ts;
      add(score>=order.target.ts,score>=order.target.ts?'《英雄联盟》流畅游玩达标':'显卡未达到《英雄联盟》流畅游玩要求');
    }
  }
  if(b.cpu&&b.mb)physical(b.cpu.s===b.mb.s,b.cpu.s===b.mb.s?'CPU 插槽匹配':'CPU '+b.cpu.s+' 与主板 '+b.mb.s+' 不匹配');
  if(b.cpu&&b.mb&&!build.legacyMemoryPair&&!cpuMemoryFits(b.cpu,b.mb))physical(false,'这颗 CPU 不支持 X99 的 DDR3 主板');
  if(b.mb){
    const bad=build.rams.filter(r=>r&&r.part.m!==b.mb.m);
    physical(!bad.length,!bad.length?'内存代际匹配':'有内存条与主板代际不符');
    physical(build.rams.filter(Boolean).length<=b.mb.dimm,'内存条数 '+build.rams.filter(Boolean).length+' / 槽位 '+b.mb.dimm);
    physical(ramTotal()<=b.mb.max,'内存 '+ramTotal()+'G / 上限 '+b.mb.max+'G');
    /* 工单的目标内存也要算进来：4G 顶着 8G 的目标，不能再显示「全部通过」 */
    try{
      const j=state.activeId?job():null;
      const t=j&&j.target;
      if(!j?.repair&&t&&t.ram&&ramTotal()<t.ram)unmet('内存 '+ramTotal()+'G / 目标 '+t.ram+'G');
    }catch(e){}
    const usedM2=build.m2.filter(Boolean).length,usedSata=build.sata.filter(Boolean).length;
    physical(usedM2<=b.mb.m2,'M.2 已用 '+usedM2+' / '+b.mb.m2);
    physical(usedSata<=b.mb.sata,'SATA 已用 '+usedSata+' / '+b.mb.sata);
  }
  if(b.cooler&&b.cpu)add(coolEnough(b.cooler,b.cpu),'散热 '+b.cooler.cap+'W / 需要 '+coolNeed(b.cpu)+'W（CPU 标称 '+b.cpu.t+'W）');
  if(b.cpu&&b.cooler&&!build.paste)physical(false,'CPU 没涂硅脂，散热器压上去也白搭');
  if(b.cpu&&!build.paste&&!b.cooler)add(false,'CPU 还没涂硅脂',true);
  if(b.mb&&b.cooler&&!b.cooler.s.includes(b.mb.s))physical(false,'缺少 '+b.mb.s+' 扣具');
  if(b.case){
    const conflict=partConflict('case',b.case);
    if(conflict)physical(false,conflict);
    else if(b.mb)physical(true,'主板和配件装得进机箱');
  }
  if(b.gpu1&&b.mb?.pcie===0)physical(false,'主板没有可用的显卡位');
  if(b.gpu2){
    if(!b.gpu1||b.mb?.pcie<2)physical(false,'这块主板不能安装第二张显卡');
    else physical(b.gpu1.n===b.gpu2.n,'双卡必须同型号');
  }
  if(b.cpu&&!b.cpu.ig&&!b.gpu1&&!order?.igOnly){
    if(managementDisplay(b.mb)){
      const basic=!order?.target?.ts&&!order?.dedicated&&!order?.minVram&&!order?.gpuPref&&!order?.decode4k;
      physical(basic,basic?'主板管理口可用，仅基础显示':'管理口不能提供图形性能，请换带显卡位的主板');
    }else physical(false,'该 CPU 无核显，必须装独立显卡');
  }
  if(b.psu&&meterAvailable())add(b.psu.w>=powerNeed(),'需要 '+powerNeed()+'W / 电源 '+b.psu.w+'W');
  for(const m of orderIssues(order))out.push({ok:false,m,contract:true});
  if(order?.visit)for(const m of WCReturnJobs.issues(order,build,state))out.push({ok:false,m,contract:true});
  const rams=build.rams.filter(Boolean);
  const _jj=order;
  if(_jj&&_jj.minMhz&&rams.length&&!_jj.repair){
    const low=Math.min(...rams.map(r=>r.part.mhz||0));
    add(low>=_jj.minMhz,"内存频率 "+low+"MHz / 客户要求 ≥ "+_jj.minMhz+"MHz");
  }
  if(rams.length>1){
    const names=new Set(rams.map(r=>r.part.n)),j=job();
    if(names.size>1&&!j?.tight)add(false,'内存型号不同，建议做稳定性测试',true);
    const frs=new Set(rams.map(r=>r.part.mhz).filter(Boolean));
    if(frs.size>1)add(false,'内存频率不一致（'+[...frs].join('/')+'MHz），会降到最低频率跑',true);
  }
  return out;
}

/* ---- 动效工具：改一个类、播完就摘，不残留 ---- */
let _lastLeftKey='',_suppressStagger=false;
function animPulse(el,cls,ms){
  if(!el)return;
  try{
    el.classList.remove(cls);
    void el.offsetWidth;            /* 强制重排，让动画能重播 */
    el.classList.add(cls);
    setTimeout(()=>{try{el.classList.remove(cls);}catch(e){}},ms||520);
  }catch(e){}
}
let _benchSig='', _listKey='', _wasAllGreen=false, _lastPanel='', _lastProfit=null, _readyUntil=0;
/* 工作台内容变了 → 闪一下（装配/拆件/换件都会走到这里） */
function animBench(){
  try{
    const b=build||{};
    const sig=[
      b.case&&b.case.part&&b.case.part.n, b.mb&&b.mb.part&&b.mb.part.n,
      b.cpu&&b.cpu.part&&b.cpu.part.n, b.cooler&&b.cooler.part&&b.cooler.part.n,
      b.psu&&b.psu.part&&b.psu.part.n, b.gpu1&&b.gpu1.part&&b.gpu1.part.n,
      b.gpu2&&b.gpu2.part&&b.gpu2.part.n,
      (b.rams||[]).filter(Boolean).map(x=>x.part&&x.part.n).join(','),
      (b.m2||[]).filter(Boolean).length,(b.sata||[]).filter(Boolean).length
    ].join('|');
    if(_benchSig&&sig!==_benchSig){
      animPulse(document.getElementById('panelMid'),'benchPulse',780);
      animPulse(document.getElementById('art2d'),'artPulse',680);
    }
    _benchSig=sig;
  }catch(e){}
}
function renderChecks(){
  const j=state.activeId?job():null,cost=totalCost(),pwr=powerParts(),need=powerNeed(),pw=part('psu')?part('psu').w:0;
  const budget=j?j.partBudget:0;
  const bd=pwr.map(([n,w])=>`<span>${n} ${w}W</span>`).join('');
  const meter=(label,amount,limit,unit)=>{
    const over=limit>0&&amount>limit;
    const fmt=n=>unit?Math.round(n)+unit:money(n);
    const percent=limit?Math.min(100,Math.round(100*amount/limit)):0;
    return `<div class="check-meter${over?' over':''}">
      <div>${label}<span><b>${fmt(amount)}</b> / ${limit||!unit?fmt(limit):'未安装'}</span></div>
      <div class="bar"><i style="width:${percent}%" class="${over?'over':''}"></i></div>
    </div>`;
  };
  // 486 在第三周起需要自己核算功耗。
  const power=!meterAvailable()?'':meter('功耗 / 电源',need,pw,'W')+(bd?`<div class="pwrbd">${bd}</div>`:'');
  const meters=j?`<div class="check-usage">${meter('成本 / 预算',cost,budget,'')}${power}</div>`:'';
  document.getElementById('checks').innerHTML=meters
    +inspection(j).map(c=>`<div class="chk ${c.soft?'warn':(c.ok?'ok':'no')}"><span class="i">${c.soft?'!':(c.ok?'✓':'✕')}</span><span>${c.m}</span></div>`).join('');
  {
    /* 全部变绿的那一刻给整列一个脉冲，比逐行变色更容易注意到 */
    const rows=[...document.querySelectorAll('#checks .chk')];
    const allGreen=rows.length>0&&rows.every(r=>r.classList.contains('ok')||r.classList.contains('warn'));
    if(allGreen&&!_wasAllGreen){
      animPulse(document.getElementById('checks'),'allGreen',820);
      /* 交付按钮每次渲染都会重建，不能对它做一次性脉冲，得记个截止时间 */
      _readyUntil=Date.now()+2600;
    }
    _wasAllGreen=allGreen;
  }
  if(j){
    const bill=WCEconomy.settlement(j,cost,jobLabor(j)),tip=settlementTip(j,bill);
    document.getElementById('deliverBox').innerHTML=`<h3>交付${j.repair&&!isMobile()?'<button type="button" id="deskRepair">维修检查 ↑</button>':''}</h3>
      <div style="font-size:12.5px;line-height:1.9">成本 <b>${money(cost)}</b>　配件实收 <b>${money(bill.parts)}</b><br>
      ${workLabel(j)} <b>${money(bill.labor)}</b>　预计利润 <b class="profit${bill.income<0?' loss':''}">${money(bill.income)}</b>
      ${tip?'<div class="bill-note">'+tip+'</div>':''}</div>
      <div style="display:flex;gap:6px;margin-top:9px;flex-wrap:wrap">
      <button class="primary" id="btnDeliver">开机测试并交付</button>
      <button class="btn-soft" id="btnClearBench"${benchIsEmpty()?' disabled':''}>清空工作台</button>
      ${requiredStoryOrder(j)?'':'<button class="bad" id="btnAbandon">放弃本单</button>'}</div>`;
    document.getElementById('btnDeliver').onclick=confirmDeliver;
    const diag=document.getElementById('deskRepair');if(diag)diag.onclick=showRepairCheck;
    try{if(_readyUntil&&Date.now()<_readyUntil)document.getElementById('btnDeliver').classList.add('readyPulse');}catch(e){}
    try{
      const box=document.getElementById('deliverBox');
      const el=box.querySelector('.profit');
      const key=bill.income;
      if(_lastProfit!==null&&_lastProfit!==key&&el)animPulse(el,'numPop',520);
      _lastProfit=key;
    }catch(e){}
    const ab=document.getElementById('btnAbandon');if(ab)ab.onclick=()=>{
      const cur=state.activeId?job():null;
      modal('放弃本单','自购件会退回仓库，客户带走原件。'+(cur?.visit?'这封信会保留，改天还能再接。':repUnlocked()?'放弃会扣口碑。':'')+'确认放弃吗？',()=>{
        if(job()!==cur)return;
        if(repUnlocked()&&!cur?.visit)repApply(false);
        clearBenchSlots();
        if(cur){
          if(cur.visit)WCJournal.cancel(state,cur);
          cur.status='rejected';
          if(cur.story){state.story.done[cur.storyId]=true;}
        }
        if(cur)state.inv=state.inv.filter(x=>x.owner!==cur.id);
        if(cur){dropMachinesOfJob(cur.id);}
        if(cur&&state.benches)delete state.benches[cur.id];
        state.activeId=null;build=newBuild();state.panel='jobs';save();renderAll();
        if(repUnlocked()&&repScore()<REP_BUST)gameOver();
      });
    };
    const clear=()=>{
      if(job()!==j||benchIsEmpty())return;
      /* 客户的整机不抖散：先把自带的件收进整机、整机回仓库，再收玩家自己的件 */
      const mid=state.benchMachines&&state.benchMachines[state.activeId];
      const md=(mid?getMachine(mid):null)
        || (state.machines||[]).find(m=>m.onBench&&m.jobId===state.activeId)
        || null;
      let back=0;
      if(md)back=machineBackToInv(md);
      clearBenchSlots();
      save();renderAll();
      toast(back?'旧机已整机收回仓库（'+back+' 个件）':'工作台已清空，工单还在');
    };
    document.getElementById('btnClearBench').onclick=()=>{
      if(j.story){clear();return;}
      modal('清空工作台？','这张工单会保留，台上的配件会退回仓库。',clear);
      document.getElementById('mYes').textContent='拆回仓库';
    };
  }else document.getElementById('deliverBox').innerHTML='';
}
let _tutNavKey=null,_tutNavBusy=false;
function tutAutoNav(){
  if(_tutNavBusy)return;
  try{
    const t=state.tut;
    if(!t||t.guideOff||state.day>1)return;
    const st=(typeof coachStep==='function')?coachStep():null;
    if(!st||_tutNavKey===st.k)return;
    _tutNavKey=st.k;
    _tutNavBusy=true;
    try{coachGo(st);}finally{_tutNavBusy=false;}
  }catch(e){}
}
function renderAll(){
  if(window.WCRhythm?.active)return WCRhythm.refresh();
  try{updateDebtUI();}catch(e){}
  /* 换页 / 换分类之前先把旧引导收掉：不然会出现「商店/仓库已经切过去了，
     上一件货的框还亮着」，等 0.3~1 秒才消失的错位。 */
  try{
    const _c=document.getElementById('coach');
    if(_c&&_c.classList.contains('on')&&_coachPageSig!==_coachSig())coachHide();
  }catch(e){}

  try{renderMNav();}catch(e){}
  renderHeader();renderMobileBar();renderLeft();renderBench();tbRender();WCJournal.mark();
  /* 手机壳：没有在施工单时，工作台/检查两页没有意义，自动退回单据页 */
  try{
    if(isMobile()&&!state.activeId&&mView==='bench')mViewSet('docs',true);
  }catch(e){}
  try{resetCardScrolls();}catch(e){}
  setTimeout(()=>{try{animBench();}catch(e){}},20);
  try{
    if(_lastPanel!==state.panel){
      _lastPanel=state.panel;
      if(!document.querySelector('#tutGal.resting'))animPulse(document.getElementById('leftBody'),'panelIn',260);
    }
  }catch(e){}
  setTimeout(()=>{try{coachRefresh();}catch(e){}},80);
  clearTimeout(renderAll.storyTimer);
  if(window.__inGame&&!_storyChain){
    renderAll.storyTimer=setTimeout(maybeStoryPopup,420);
  }
}
/* 手机上切页签 / 从槽位跳到仓库后，把视口带回顶部，不然像没反应 */
function forceDocsView(){
  mViewSet('docs',true);
}
function scrollLeftTop(){
  try{
    forceDocsView();
    window.scrollTo({top:0,behavior:'smooth'});
  }catch(e){try{window.scrollTo(0,0);}catch(e2){}}
}
/* ================= 交付演出 ================= */
/* 「回工单列表」：交付后状态其实已经是 jobs 了，旧实现只是把同一个状态再点一遍，
   看起来就是按了没反应。现在真的做三件事：收起交付卡、切回单据页、滚到列表顶部，
   并按剩余单量给一句提示（没单了就提示可以打烊）。 */
function backToJobs(){
  state.panel='jobs';
  const r=document.getElementById('result');
  if(r){r.className='';r.innerHTML='';}
  const open=state.jobs.filter(j=>j.status==='open').length;
  const taken=takenJobs().length;
  if(typeof isMobile==='function'&&isMobile())mViewSet('docs',true);
  save();renderAll();
  try{
    const pl=document.getElementById('panelLeft');
    if(pl)pl.scrollTop=0;
    window.scrollTo({top:0,behavior:'smooth'});
  }catch(e){}
  /* 只有「没接的单」和「接了没交的单」都清零，才叫处理完 */
  if(taken>0)toast('还有 '+taken+' 单接了没交付');
  else if(open>0)toast('还有 '+open+' 单没接');
  else if(state.jobs.some(j=>j.bulkQty&&j.status==='taken'))toast('批量单会在打烊时自动推进');
  else toast('今天的单都处理完了，可以打烊');
}
function playHandover(box,finalHTML,sc,onDone){
  let done=false,timer=0,delay=0,frame=0;
  const finish=()=>{
    if(done)return;
    done=true;
    clearInterval(timer);clearTimeout(delay);
    if(frame)cancelAnimationFrame(frame);
    SFX.stop('boot');
    const bk=document.getElementById('btnBackJobs');
    if(bk)bk.onclick=backToJobs;
    if(typeof onDone==='function')onDone();
  };
  if(typeof requestAnimationFrame!=='function'||typeof setInterval!=='function'||reducedMotion()){
    box.innerHTML=finalHTML;finish();return;
  }
  const ov=document.createElement('div');
  ov.id='hoOverlay';ov.className='ho-overlay';
  ov.innerHTML='<div class="ho-card" id="hoCard"></div>';
  document.body.appendChild(ov);
  const card=document.getElementById('hoCard');
  SFX.boot();
  const complete=()=>{
    if(done)return;
    ov.remove();
    box.className='result pass';box.dataset.job='';box.innerHTML=finalHTML;finish();
  };
  card.innerHTML=`<div class="ho-title"><span class="dot"></span>开机自检</div>
    <div class="ho-lines" id="hoLines"></div>`;
  const names=['BIOS 自检','CPU 识别','内存训练',sc.management?'管理口输出':sc.igpu?'核显输出':'独显输出','风扇转速'];
  const vals=['正常','正常',Math.round(sc.ram)+'G','正常','正常'];
  let i=0;
  timer=setInterval(()=>{
    const el=ov.querySelector('#hoLines');
    if(!ov.isConnected||!el){complete();return;}
    el.insertAdjacentHTML('beforeend',`<div class="ho-line"><span>${names[i]}</span><b>${vals[i]}</b></div>`);
    i++;
    if(i>=names.length){clearInterval(timer);delay=setTimeout(stageBench,360);}
  },200);
  function stageBench(){
    if(!card.isConnected){complete();return;}
    card.innerHTML=`<div class="ho-title"><span class="dot"></span>${sc.repair?'维修复测':'试机'}<span id="hoState">进行中</span></div>
      <div class="ho-task">${sc.trial||'检查整机运行情况'}</div>
      <div class="ho-bar"><i id="hoBar"></i></div>
      <div class="ho-hardware">${sc.management?'管理口输出':sc.igpu?'核显输出':'独显输出'} · 内存 ${sc.ram}G</div>`;
    const bar=card.querySelector('#hoBar'),status=card.querySelector('#hoState'),t0=performance.now(),dur=1200;
    const tick=tt=>{
      const k=Math.min(1,(tt-t0)/dur),e=1-Math.pow(1-k,2.2);
      bar.style.width=(e*100).toFixed(1)+'%';
      if(k>=1)status.textContent=sc.missed?'未全部达标':'通过';
      if(k<1)frame=requestAnimationFrame(tick);
      else delay=setTimeout(complete,280);
    };
    frame=requestAnimationFrame(tick);
  }
  ov.onclick=e=>{if(e.target===ov)complete();};
}
function failResult(box,html,msg){
  box.className='result fail';box.dataset.job=String(state.activeId||'');box.innerHTML=html;
  try{toast(msg);}catch(e){}
  try{scrollElIntoView(box,{center:true});}catch(e){}
}
/* 口碑跌破底线：店黄了 */
/* ================= 生活：买车买房 =================
   钱得有地方花：车和房子都是纯消费品，买了以后显示在页眉，不提供数值加成。 */
const LIFE_CARS=[
  {id:'bike', n:'电动车',price:2800, d:'先有个代步的，跑配件市场方便'},
  {id:'fit',  n:'二手飞度',price:38000, d:'能装下整台机箱和显示器，下雨不用愁'},
  {id:'tractor',n:'红拖拉机',price:58800,d:'开到麦田边，连发动机都打着拍子'},
  {id:'suv',  n:'城市 SUV',price:168000, d:'客户的大机箱、显示器，一趟拉完'},
  {id:'coupe',n:'轿跑',price:420000, d:'纯属给自己看的'},
];
const LIFE_HOUSES=[
  {id:'rent', n:'继续租房',price:0, d:'楼上那间，月租照付'},
  {id:'flat', n:'小两居',price:520000, d:'把店和住处分开，晚上能睡个整觉'},
  {id:'shop', n:'临街铺面',price:980000, d:'底下开店，楼上住人，招牌能挂出去'},
  {id:'villa',n:'联排',price:2400000, d:'别人来店里，会先看见你家院子'},
];
function openLife(){
  state.life=state.life||{car:null,house:null};
  const group=(title,items,kind)=>{
    const held=items.find(x=>x.id===state.life[kind]);
    const rows=items.map(it=>{
      const own=held===it,can=state.cash>=it.price;
      return `<div class="life-row"><div><strong>${it.n}</strong><p>${it.d}</p></div>
        ${own?'<span>已拥有</span>':`<button class="mini" data-buy-life="${kind}:${it.id}" ${can?'':'disabled'}>
          ${can?(it.price?'买下':'选择'):'还差'}<b>${it.price?money(can?it.price:it.price-state.cash):''}</b></button>`}</div>`;
    }).join('');
    return `<details class="life-group"><summary>${title}<span>${held?.n||'挑一挑'}</span></summary>${rows}</details>`;
  };
  const pc=state.life.pc?`<div class="life-pc"><div><strong>爸爸的旧电脑</strong><p>粉丝 ${(state.fans||0).toLocaleString('zh-CN')}</p></div>
       <button class="mini" id="lifeVideo">拍条视频</button></div>`:'';
  modal('生活',`<div class="life-page">
    ${WCEconomy.ledger(state)}
    ${pc}<div id="lifeFigures"></div><div id="lifeShelf"></div>
    <div class="life-shop"><span>添置</span><b>现金 ${money(state.cash)}</b></div>
    ${group('代步车',LIFE_CARS,'car')}
    ${group('住处',LIFE_HOUSES,'house')}
    <p class="life-note">车和房子只影响生活，不改变店铺收入。</p>
  </div>`);
  window.WCFigure?.addShelf(document.getElementById('lifeFigures'),state);
  window.__GRAMO?.addShelf(document.getElementById('lifeShelf'));
  const lv=document.getElementById('lifeVideo');
  if(lv)lv.onclick=()=>window.__ARC.videoUI();
  document.getElementById('mNo').style.display='none';
  document.getElementById('mYes').textContent='关闭';
  document.querySelectorAll('[data-buy-life]').forEach(b=>b.onclick=()=>{
    const [kind,id]=b.dataset.buyLife.split(':');
    const it=(kind==='car'?LIFE_CARS:LIFE_HOUSES).find(x=>x.id===id);
    if(!it||state.life[kind]===id)return;
    const owner=state;
    modal('添置'+(kind==='car'?'代步车':'住处'),`<strong>${it.n}</strong><br>支出 ${money(it.price)}，余下 ${money(state.cash-it.price)}。
      ${state.life[kind]?'<br>这会替换原有的'+(kind==='car'?'车':'住处')+'，没有回收款。':''}`,()=>{
      if(owner!==state||state.life[kind]===id)return;
      if(state.cash<it.price){toast('钱不够');return;}
      WCEconomy.post(state,-it.price);
      state.life[kind]=id;save();renderAll();toast('已选择'+it.n);
    });
  });
}
/* 已完成工单：交过的机器都能翻出来看配置、要求和利润 */
function openHistory(tab){
  const list=(state.done||[]).slice().reverse();
  const body=list.length?`<div style="max-height:58vh;overflow:auto;padding-right:2px">
    ${list.map(d=>`<div class="slotrow" style="margin-bottom:7px">
      <div class="h"><div class="nm">${dayLabel(state,d.day).full} · ${d.client}</div>
        <div style="font-size:11.5px;color:${d.income>=0?'#196b54':'#a22255'}">利润 ${money(d.income)}</div></div>
      ${d.rewardMoney?`<div class="meta">剧情奖励 +${money(d.rewardMoney)}</div>`:''}
      <div class="meta">${d.cat} · ${d.name||''}<br>${d.work||d.sw}</div>
      ${d.brief?'<div class="meta">'+d.brief+'</div>':''}
      ${d.bulkQty?`<div class="meta">已交付 ${d.bulkQty} 台</div>`:`
      ${d.caught?'<div class="meta">客户验出问题，已扣返工费</div>':''}
      <details class="meta"><summary>店内测试记录</summary>
        ${!d.repair&&d.target?'参考 '+fmtTarget(d.target)+'<br>':''}
        实测 3DMark ${(d.ts||0).toLocaleString()}　Cinebench ${(d.cs||0).toLocaleString()}　内存 ${d.ram}G
      </details>
      <div class="meta" style="font-size:10.5px;line-height:1.7">配置：${(d.parts||[]).join(' · ')||'—'}</div>`}
      <div class="meta" style="font-size:10.5px">部件费 ${money(d.budget)}　成本 ${money(d.cost)}　人工 ${money(d.labor)}　当日口碑 ${d.rep} 星</div>
    </div>`).join('')}</div>`
    :'<div style="font-size:12px;color:#794764;line-height:1.9">还没交付过工单。<br>交完一单就会记在这里：装了什么、要求多少、赚了多少。</div>';
  if(WCJournal.enabled(state)){WCJournal.open(body,tab);return;}
  modal('已完成工单'+(list.length?`（${list.length} 单）`:''),body,()=>{});
  const no=document.getElementById('mNo');if(no)no.style.display='none';
  const yes=document.getElementById('mYes');if(yes)yes.textContent='关闭';
}
function gameOver(){
  const ov=document.createElement('div');
  ov.className='ho-overlay';ov.id='gameOverOverlay';
  ov.innerHTML=`<div class="ho-card" style="text-align:center">
    <div style="font-size:11px;letter-spacing:4px;color:#794764">口碑 ${repLabel()}</div>
    <div style="font-size:24px;font-weight:800;color:#fa8fb6;margin:10px 0 6px">店，开不下去了</div>
    <div style="font-size:12.5px;color:#794764;line-height:1.9">
      ${dayLabel().full}，街坊之间已经传开了：这家店的机器不太行。<br>
      门口那张「装机」的牌子，你摘下来的时候是下午。
    </div>
    <div style="display:flex;gap:8px;justify-content:center;margin-top:16px">
      <button class="primary" id="goRestart">重新开张</button>
    </div></div>`;
  document.body.appendChild(ov);
  const b=document.getElementById('goRestart');
  if(b)b.onclick=()=>{
    try{localStorage.removeItem(SAVE);}catch(e){toast('无法清除自动存档');return;}
    restarting=true;
    location.reload();
  };
}
/* 交付前确认：交付是不可逆的（件随单交出、单子关闭） */
function confirmDeliver(){
  const j=state.activeId?job():null;
  if(!j){deliver();return;}
  const warned=repUnlocked()&&!j.story&&!j.repair&&!j.visit&&checks().some(c=>!c.ok&&!c.soft&&!c.hard&&!c.contract);
  const cost=totalCost();
  const bill=WCEconomy.settlement(j,cost,jobLabor(j)),tip=settlementTip(j,bill);
  modal('确认交付？',
    `<b>${j.client}</b> · ${WCOrders.brief(j)}<br>
     <span style="font-size:12px;color:#794764">本单成本 ${money(cost)}　${workLabel(j)} ${money(bill.labor)}</span><br>
     配件实收 ${money(bill.parts)}　预计利润 ${money(bill.income)}<br>
     ${tip?'<div class="bill-note">'+tip+'</div>':''}
     ${warned?'<div class="warn-deliver">检查还有未达标项。勉强交机可能导致赔付和差评。</div>':''}
     ${j.gpuAdvance?`已预付 ${money(j.gpuAdvance)}，${bill.billed<0?'本次退回':'本次收取'} ${money(Math.abs(bill.billed))}<br>`:''}
     <span style="font-size:11.5px;color:#794764">交付后装机件随单交出、工单关闭，不能反悔。</span>`,
    ()=>{if(job()===j)deliver();});
  const no=document.getElementById('mNo'),yes=document.getElementById('mYes');
  if(no)no.textContent='再检查一下';
  if(yes)yes.textContent='确认交付';
}
function deliver(){
  if(state.journal?.pending){WCJournal.resume();return;}
  const j=state.activeId?job():null;
  const box=document.getElementById('result');
  if(!j){box.className='';box.innerHTML='';toast('当前没有在施工单');return;}
  const cost=totalCost(),sc=totalScore();
  // 用别的库存卡交机时，未用完的预付款须归还，禁止依靠负余额结清。
  if(j.gpuAdvance&&yuan(state.cash+WCEconomy.settlement(j,cost,jobLabor(j)).billed)<0){
    failResult(box,'<b>预付款还没结清</b><br>请装上陈默预付的显卡，或留足退回差额的现金。','显卡预付款还没结清');
    return;
  }
  const bad=checks().filter(c=>!c.ok&&!c.soft);
  /* 真·开不了机（缺件、插槽不对、装不进、尺寸不够）还是一律打回；
     客户要求类（内存频率、混插）算「能开机但会被挑毛病」，第三周起可以硬交 */
  const hardBad=bad.filter(c=>c.hard);
  const softBad=bad.filter(c=>!c.hard&&!c.target);
  if(hardBad.length){
    failResult(box,'<b>开不了机</b><br>'+hardBad.map(b=>'· '+b.m).join('<br>'),'开不了机：'+hardBad[0].m);
    return;
  }
  const t=j.target,fails=[];
  if(j.repair){
    const issue=repairIssue(j,'deliver');
    if(issue)fails.push(issue);
  }else{
    if(!isChenmoUpgrade(j)&&sc.ts<t.ts)fails.push((build.gpu1?'显卡':managementDisplay(part('mb'))?'板载显示':'核显')+'性能不足');
    if(sc.cs<t.cs)fails.push('CPU 多核性能不足');
    if(t.ram&&sc.ram<t.ram)fails.push(`内存 ${sc.ram}G 不足 ${t.ram}G`);
  }
  /* 第三周起：不再拦着你交付，改成「客户自己验机」 */
  const _psuNow=part('psu');
  const _powerBad=!!(_psuNow&&_psuNow.w<powerNeed());
  const _missList=fails.slice();
  softBad.forEach(c=>_missList.push(c.m));
  if(_powerBad&&!_missList.some(x=>x.indexOf('电源')>=0))_missList.push('电源 '+_psuNow.w+'W 带不动，实测需要 '+powerNeed()+'W');
  const _missed=_missList.length>0;
  // 维修剧情不能靠后期的抽查概率跳过故障，错误交付不能解锁后续剧情。
  if(j.repair&&fails.length&&(j.story||j.id==='PL1')){
    const d=repState(j.id);d.mistakes=(d.mistakes||0)+1;save();
    failResult(box,'<b>维修还没完成</b><br>'+fails.join('<br>'),fails[0]);
    return;
  }
  const substantial=!j.repair&&(sc.ts<t.ts*.8||sc.cs<t.cs*.8||sc.ram<t.ram);
  if(_missed&&(!repUnlocked()||j.story||j.visit||j.repair||j.grade==='high'||substantial||bad.some(x=>x.contract))){
    if(j.repair){const d=repState(j.id);d.mistakes=(d.mistakes||0)+1;save();}
    failResult(box,'<b>还有要求没满足</b><br>'+_missList.map(f=>'· '+f).join('<br>')+
      (j.repair?'':`<details><summary>店内测试记录</summary>
        Cinebench ${sc.cs.toLocaleString()}${t.ts?'　3DMark '+sc.ts.toLocaleString():''}　内存 ${sc.ram}G</details>`),
      '没达标：'+_missList[0]);return;}
  /* 验机：不达标就有概率被发现；10 单内问题越多越容易被抓 */
  let _caught=false,_repNote='',_tier='',compensation=0;
  /* 维修单：修好就是完美单；但如果换上去的件档次比原来低，就算不合格 */
  if(j.repair&&j.repair.level){
    try{
      const lv=j.repair.level;
      const all=[build.case,build.psu,build.mb,build.cpu,build.cooler,build.gpu1,build.gpu2,
        ...build.rams,...build.m2,...build.sata].filter(Boolean);
      const rank={budget:0,mid:1,high:2,flag:3,ultra:4};
      const downgrade=all.some(function(c){
        const t0=rank[c.part&&c.part.tier];
        const t1=rank[lv];
        return t0!=null&&t1!=null&&t0<t1;
      });
      _tier=downgrade?'fail':'perfect';
      if(downgrade) _caught=true;
    }catch(e){}
  }
  if(repUnlocked()){
    if(j.visit){
      const before=repScore();
      const ample=(!t.ts||sc.ts>=t.ts*1.2)&&(!t.cs||sc.cs>=t.cs*1.2);
      repApply(true,j.repair||ample?'perfect':'basic');
      _repNote='街坊口碑 '+before.toFixed(1)+' → '+repScore().toFixed(1);
    }else if(_missed){
      const p=repCatchChance();
      _caught=Math.random()<p;
      if(_caught){
        const before=repScore();
        repApply(false);
        const after=repScore();
        compensation=Math.round((j.partBudget||0)*.3);
        WCEconomy.post(state,-compensation);
        _repNote='客户评价：「'+reviewFor('fail')+'」'
          +'（不合格单：'+_missList[0]+'，口碑 '+before.toFixed(1)+' → '+after.toFixed(1)+'）';
      }else{
        _repNote='客户没看出来，这次糊弄过去了（但 10 单里问题越多越容易被抓）';
      }
    }else if(_tier==='fail'&&j.repair){
      const before=repScore();
      repApply(false,'fail');
      _repNote='客户评价：「'+reviewFor('fail')+'」（换了比原来档次低的件，口碑 '
        +before.toFixed(1)+' → '+repScore().toFixed(1)+'）';
    }else if(j.repair){
      const before=repScore();
      repApply(true,'perfect');
      _repNote='客户评价：「'+reviewFor('perfect')+'」（维修单修好，口碑 '
        +before.toFixed(1)+' → '+repScore().toFixed(1)+'）';
    }else{
      const before=repScore();
      /* 判定：超出要求 20% 以上算完美单，否则算基本单 */
      let perfect=false;
      try{
        const tg=j.target||{};
        const tsOK=!tg.ts||sc.ts>=tg.ts*1.2;
        const csOK=!tg.cs||sc.cs>=tg.cs*1.2;
        perfect=tsOK&&csOK;
      }catch(e){}
      repApply(true, perfect?'perfect':'basic');
      _repNote='客户评价：「'+reviewFor(perfect?'perfect':'basic')+'」'
        +'（'+(perfect?'完美单':'基本单')+'，口碑 '+before.toFixed(1)+' → '+repScore().toFixed(1)+'）';
    }
  }
  /* 通过 */
  const labor=jobLabor(j);
  const {parts,income,billed,over}=WCEconomy.settlement(j,cost,labor,compensation);
  const snap=JSON.parse(JSON.stringify(build));
  const visitResult=j.visit?WCReturnJobs.result(j,snap,state):'';
  WCJournal.restore(state);
  WCEconomy.post(state,billed);if(j.story)state.todayStory=(state.todayStory||0)+1;
  const notes=[];
  if(j.gpuAdvance)notes.push('已抵扣显卡预付款 '+money(j.gpuAdvance)+(billed<0?'，交机退款 ':'，交机收款 ')+money(Math.abs(billed)));
  if(over&&j.visitMode!=='coupon')notes.push('超出预算，自付 '+money(over));
  state.inv=state.inv.filter(x=>x.owner!==j.id);
  state.jobs=state.jobs.filter(x=>x.id!==j.id);
  /* 剧情结算 */
  let storyAfter='',storyReward='',rewardMoney=0;
  if(j.story){
    const s=storyDef(j.storyId);
    state.story.done[j.storyId]=true;
    if(s){
      if(s.saveTo){
        state.customers[s.saveTo]=state.customers[s.saveTo]||{name:s.saveTo};
        state.customers[s.saveTo].machine=snap;
      }
      const rw=s.reward||{};
      if(!j.atCost&&rw.money){rewardMoney=rw.money;WCEconomy.post(state,rw.money);}

      if(rw.flag){state.story.flags[rw.flag]=true;}
      if(rw.gift){
        (Array.isArray(rw.gift)?rw.gift:[rw.gift]).forEach(g=>{
          addInv({cat:g.cat,part:{n:'坏的 '+(g.name||'零件'),broken:true,from:g.name,sell:g.sell||30},paid:0,shop:'own'});
        });
      }
      storyAfter=s.after||'';
      storyReward=rw.note||'';
    }
  }
  state.tut=state.tut||{done:{},hidden:false};state.tut.done.deliver=true;
  if(compensation)notes.push('已扣除返工赔偿 '+money(compensation));
  if(_repNote)notes.push(_repNote);
  /* 留一份「已完成工单」：装了哪些件、要求是什么、赚了多少，以后能翻 */
  try{
    const _parts=[];
    const _push=x=>{if(x&&x.part&&x.part.n)_parts.push(x.part.n);};
    _push(snap.case);_push(snap.mb);_push(snap.cpu);_push(snap.cooler);_push(snap.psu);
    _push(snap.gpu1);_push(snap.gpu2);
    (snap.rams||[]).forEach(_push);(snap.m2||[]).forEach(_push);(snap.sata||[]).forEach(_push);
    state.done=state.done||[];
    state.done.push({
      day:state.day,date:state.date,id:j.id,client:j.client||'客户',cat:j.cat,name:j.name,sw:j.sw,
      level:j.level,target:{ts:j.target.ts,cs:j.target.cs,ram:j.target.ram},
      work:WCOrders.summary(j),brief:targetBits(j).join(' · '),
      ts:sc.ts,cs:sc.cs,ram:sc.ram,parts:_parts,igpu:!snap.gpu1&&!!snap.cpu?.part.ig,
      repair:!!j.repair,carry:!!j.carry,visit:j.visit,
      cost,budget:parts,partLimit:j.partBudget,atCost:!!j.atCost,labor,income,rewardMoney,compensation,
      missed:_missList.slice(0,3),caught:!!_caught,rep:+repScore().toFixed(1)
    });
    if(state.done.length>60)state.done=state.done.slice(-60);
  }catch(e){console.error(e);}
  const receipt=state.done[state.done.length-1];
  if(receipt?.id===j.id){
    const seals=WCJournal.delivered(state,j,snap,receipt);
    if(seals.length)notes.push('成长簿盖章 · '+seals.join('、'));
  }
  if(state.benches)delete state.benches[j.id];
  dropMachinesOfJob(j.id);
  /* 交付完别把玩家丢回空工作台：还有接了没做的单就直接切过去。
     （以前这里一律 activeId=null，玩家得回列表再点一次「切换」） */
  const _nextTaken=takenJobs()[0];
  if(_nextTaken){
    state.activeId=_nextTaken.id;
    build=state.benches[_nextTaken.id]||newBuild();
  }else{
    state.activeId=null;build=newBuild();
  }
  state.panel='jobs';
  if(isMobile())mViewSet('docs',true);
  box.className='result pass';
  const _finalHTML=`<b>交付成功，工单已关闭</b><br>
    ${j.client} · ${WCOrders.summary(j)}<br>
    成本 ${money(cost)}　配件实收 ${money(parts)}　${workLabel(j)} ${money(labor)}<br>
    <b style="color:#196b54">利润 ${money(income)}</b>${rewardMoney?`　剧情奖励 +${money(rewardMoney)}`:'' }
    ${notes.length?'<br><span style="color:#9c2358">'+notes.join('<br>')+'</span>':''}
    ${storyAfter?`<div style="margin-top:9px;padding:8px 10px;border-radius:9px;background:rgba(238,124,169,.10);border-left:2px solid var(--gold);font-size:12px;color:#6a264e">「${storyAfter}」</div>`:''}
    ${storyReward?`<div style="margin-top:6px;font-size:11.5px;color:var(--gold)">${storyReward}</div>`:''}
    ${_nextTaken?`<div style="margin-top:7px;font-size:11.5px;color:#9c2358" >已自动切到下一单：${_nextTaken.name}</div>`:''}
    <div style="display:flex;gap:6px;margin-top:11px;flex-wrap:wrap">
      <button class="primary" id="btnBackJobs">回工单列表</button></div>
    <div style="font-size:11px;color:var(--dim);margin-top:7px">（已装的部件随单交出，本次工单不再出现在列表里）</div>`;
  // 交机入账与取机剧情共用一个存档断点。即使在结算动画里退出，也只播取机，不重复结款。
  const pickup=isReopeningDay()&&isChenmoUpgrade(j);
  if(pickup){
    state.story.done.c3d1=true;
    state.story.flags.arcStep='pickup';
    state.customers['陈默']={...state.customers['陈默'],name:'陈默',machine:snap};
  }
  window.__GRAMO?.onDelivered(j);
  save();renderAll();
  toast('交付成功 · 利润 '+money(income));
  if(repUnlocked()&&repScore()<REP_BUST){setTimeout(()=>{try{gameOver();}catch(e){}},2600);}
  const spare=Math.max(0,j.partBudget-cost);   /* 计算利润余地：v0.6.0 漏了这个变量，一交付就 ReferenceError */
  const _margin=spare/Math.max(j.partBudget,1);
  const _fb=j.visit?visitResult:_caught?'顾客验出了问题，扣了返工费。':_margin>0.5?'客户很满意，说下次还找你。':(_margin>0.3?'客户挺满意，钱当场就结了。':'客户没多说什么，钱给了。');
  const test={ram:sc.ram,trial:WCOrders.trial(j),missed:_missed,repair:!!j.repair,igpu:!snap.gpu1&&!!snap.cpu?.part.ig,management:!snap.gpu1&&managementDisplay(snap.mb?.part)};
  playHandover(box,_finalHTML,test,()=>{
    modal('交付完成',
      `<div class="receipt">
        <div><strong>${j.client}</strong>${pickup?'的电脑已通过验机':' 已取走电脑'}</div>
        <div class="receipt-task">${WCOrders.summary(j)}</div>
        <div class="receipt-scores">${test.missed?'有项目未达标':j.repair?'故障复测通过':'试机通过'} · ${test.igpu?'核显':'独显'} · 内存 ${sc.ram}G</div>
        <div class="receipt-account">
          <div class="receipt-profit${income<0?' negative':''}">
            <span>本单利润</span><output>${money(income)}</output>
          </div>
          <div class="receipt-items">
            <span>配件实收<b>${money(parts)}</b></span>
            <span>${workLabel(j)}<b>${money(labor)}</b></span>
            <span>${j.repair?'维修成本':'配件成本'}<b>${money(cost)}</b></span>
          </div>
          ${rewardMoney?`<div class="receipt-bonus">剧情奖励<output>+${money(rewardMoney)}</output></div>`:''}
        </div>
        <div class="receipt-quote">${storyAfter?'「'+storyAfter+'」':_fb}</div>
        ${storyReward?`<div class="receipt-note">${storyReward}</div>`:''}
        ${notes.length?`<div class="receipt-note">${notes.join('<br>')}</div>`:''}
        ${_nextTaken?`<div class="receipt-note">已切换到下一单 · ${_nextTaken.name}</div>`:''}
      </div>`,pickup?()=>window.__ARC.resume():j.visit?WCJournal.resume:backToJobs);

    if(storyAfter)WCAudio.speak('after:'+j.storyId,storyDef(j.storyId).who,storyAfter);
    const no=document.getElementById('mNo');if(no)no.style.display='none';
    const yes=document.getElementById('mYes');if(yes)yes.textContent=pickup?'陈默来取机':j.visit?'接着聊':j.storyId==='c1d1'?'准备打烊':'继续接单';
  });
}
/* ================= 剧情弹窗 =================
   剧情单不再只躺在左侧列表里当聊天记录：有新的剧情人物上门时弹出窗口，
   订单自动接取，看完可以直接去工作台。每条剧情只自动弹一次（story.seen 记着），
   之后的对话仍然保留在工单列表里。 */
function playStory(sd,j,onDone){
  if(typeof sceneBusy==='function'&&sceneBusy('storyPop')){return false;}
  const old=document.getElementById('storyPop');
  if(old){WCAudio.stopVoice('order');old.remove();}
  const owner=state;
  const lines=(sd.lines||[]).slice(0,4);
  const ov=document.createElement('div');
  ov.className='story-pop';ov.id='storyPop';
  ov.innerHTML=`<div class="sp-card">
    <div class="sp-hd">${(function(){
      try{
        const _im=(typeof CHAR_AVATAR!=='undefined')&&CHAR_AVATAR[sd.who];
        if(_im){
          const guest=sd.who==='周芹'&&SPRITES[sd.who]?.default;
          return '<div class="sp-av"><img src="'+(guest||_im)+'" alt="" style="object-position:center top"></div>';
        }
      }catch(e){}
      return '<div class="sp-av">'+(sd.av||'客')+'</div>';
    })()}
      <div><div class="sp-who">${sd.who||'客户'}</div><div class="sp-role">${sd.role||''}</div></div>
      <div class="sp-day">${dayLabel().full}</div></div>
    <div class="sp-message"><div class="sp-lines">${lines.map((x,i)=>`<div class="sp-line" style="animation-delay:${(0.04+i*0.09).toFixed(2)}s">${x}</div>`).join('')}</div>
    ${sd.tip?`<div class="sp-tip">${sd.tip}</div>`:''}
    </div>
    <div class="sp-job"><span>${j.status==='taken'?'<em class="story-stamp">已接取</em> ':''}${WCOrders.brief(j)}</span><b>${partsLabel(j)} ${money(j.partBudget)}</b><b>${workLabel(j)} ${money(jobLabor(j))}</b></div>
    <div class="sp-acts">
      <button class="mini" id="spLater">查看工单</button>
      <button class="primary" id="spTake">${j.repair?'去检修':'去装机'}</button>
    </div></div>`;
  // 用现有立绘介绍来店的客人。头像和接单按钮不挤占台词区域。
  const portrait=SPRITES[sd.who]?.default;
  if(portrait){
    const stage=document.createElement('div');
    const guest=new Image();
    guest.alt='';guest.src=portrait;
    guest.onerror=()=>{stage.remove();ov.classList.remove('with-guest');};
    if(sd.who==='某菇')ov.classList.add('guest-mogu');
    stage.className='sp-guest';stage.appendChild(guest);
    ov.prepend(stage);ov.classList.add('with-guest');
    ov.style.setProperty('--guest-bg','url("'+PLOT_CG_PORTRAIT+'")');
  }
  document.body.appendChild(ov);Scene.enter('story');
  requestAnimationFrame(()=>ov.classList.add('on'));
  let closing=false;
  // 工单上的两句一起显示，依次朗读。接单或离开时立刻停止，按钮不等配音。
  async function readOrder(){
    for(const line of lines){
      if(closing||!ov.isConnected)return;
      const speech=WCAudio.speak('order:'+sd.id,sd.who,line);
      if(speech&&!(await speech.done))return;
    }
  }
  readOrder();
  const close=(take)=>{
    if(closing)return;
    closing=true;
    WCAudio.stopVoice('order');
    state.story=state.story||{done:{},flags:{}};
    state.story.seen=state.story.seen||{};
    if(owner!==state){ov.remove();Scene.exit();return;}
    state.story.seen[j.storyId]=true;
    // 首单先淡出陈默和工单，沿用原来的店门背景，到引导排好再淡入商店。
    const intro=tutOn()&&j===openingOrder();
    const still=intro&&reducedMotion();
    let backdrop=null;
    if(intro&&!still&&ov.classList.contains('with-guest')){
      backdrop=document.createElement('div');
      backdrop.className='guide-arrival';
      backdrop.style.setProperty('--guest-bg',ov.style.getPropertyValue('--guest-bg'));
      ov.before(backdrop);
    }
    ov.classList.add('out');
    setTimeout(()=>{
      ov.remove();
      Scene.exit();
      if(typeof onDone==='function')onDone();
      if(backdrop){
        backdrop.classList.add('out');
        setTimeout(()=>backdrop.remove(),260);
      }
    },still?0:backdrop?190:240);
    if(take||intro)acceptJob(j.id);
    else{
      receiveStoryOrders();
      state.panel='jobs';
      if(isMobile())mViewSet('docs',true);
      save();renderAll();
      const button=[...document.querySelectorAll('[data-resume]')].find(b=>b.dataset.resume===j.id);
      button?.closest('.job')?.scrollIntoView({block:'center',behavior:'instant'});
    }
  };
  ov.querySelector('#spTake').onclick=()=>close(true);
  ov.querySelector('#spLater').onclick=()=>close(false);
  ov.onclick=e=>{if(e.target===ov)close(false);};
  return true;
}
let _storyRetry=0;
/* 开局用：有未看过的剧情就先播剧情，播完（或没有剧情）再继续下一步。
   以前 startNew 里先弹「欢迎来到旺财装机店」，剧情只能等它关掉才挤出来，顺序反了。 */
/* 开局黑场：1.4 秒浮出画面 */
function bootFadeIn(){
  try{
    let el=document.getElementById('bootFade');
    if(!el){el=document.createElement('div');el.id='bootFade';document.body.appendChild(el);}
    el.classList.remove('out');
    el.style.opacity='1';
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      el.classList.add('out');
      setTimeout(()=>{try{el.remove();}catch(e){}},2200);
    }));
  }catch(e){}
}
/* ===== 场景顺序：串行 await，一次只播一个 =====
   以前是「回调里递归调用自己 + 令牌/闸门/链标记」那套，点快了会把微信跳过、
   点慢了链会断在某一环导致引导不出来。现在改成线性顺序：
   每一步 await 到场景真正关闭才走下一步，全部走完一定调用 onDone。 */
function _playScene(starter){
  /* 把「播一个场景」包成 Promise：场景关闭时 resolve(true)；
     打不开（有别的场景占着）就每 300ms 重试，最多约 12 秒。 */
  return new Promise(function(resolve){
    var tries=0;
    function attempt(){
      var r=false;
      try{ r=starter(function(){resolve(true);}); }catch(e){ r=false; }
      if(r===false){
        tries++;
        if(tries<40){ setTimeout(attempt,300); return; }
        resolve(false); return;
      }
    }
    attempt();
  });
}
function _seqWait(ms){return new Promise(function(r){setTimeout(r,ms);});}
/* ===== 开局顺序（唯一一条线）=====
   屏幕上只有五种层：剧情 / 游戏底页 / 引导 / 页面锁 / 加载页。
   1 开头剧情  2 加载页  3 陈默微信  4 接单卡
   5 撤加载页 → 底页 + 「开始干活」+ 页面锁
   6 点开始干活 → 引导框 + Live2D
*/
/* 点完「开始新游戏」立刻调用；runBootIntro 里再调用一次也只是复用同一张加载页。 */
/* ===== 启动唯一的中间层：底图 =====
   顺序只有三段：CG → 底图 → 开始界面（标题页）。
   底图就是那张 9:20 店门口，撤掉之后不再回来。 */
function showBootStill(){
  try{
    if(window.__bootStillDone) return;
    var exists=document.getElementById('bootStill');
    if(exists){ try{exists.classList.add('on');}catch(e){} return; }
    var el=document.createElement('div');
    el.id='bootStill';
    document.body.appendChild(el);
    requestAnimationFrame(function(){ try{el.classList.add('on');}catch(e){} });
  }catch(e){}
}
function hideBootStill(){
  try{
    if(window.__bootStillDone) return;
    window.__bootStillDone=true;
    var el=document.getElementById('bootStill');
    if(!el) return;
    el.classList.remove('on');
    setTimeout(function(){ try{el.remove();}catch(e){} },420);
  }catch(e){}
}
try{ if(document.body) showBootStill(); else document.addEventListener('DOMContentLoaded',showBootStill,{once:true}); }catch(e){}
function showBootLoad(){
  try{
    if(window.__bootLoadDone) return;        /* 加载页只允许出现一次：撤掉之后不再回来 */
    if(document.getElementById('startLoad'))return;
    const el=document.createElement('div');
    el.id='startLoad';
    el.innerHTML='<div class="sl-bg"></div><div class="sl-veil"></div>'+
      '<div class="sl-inner"><div class="sl-logo">旺财装机店</div>'+
      '<div class="sl-sub">电脑带来吧，我先看看。</div>'+
      '<div class="sl-bar"><i></i></div><div class="sl-tip">正在生火开张…</div></div>';
    document.body.appendChild(el);window.__loadAt=Date.now();
  }catch(e){}
}
function hideBootLoad(){
  try{
    window.__bootLoadDone=true;              /* 线性：撤掉就结束，不再创建第二次 */
    const el=document.getElementById('startLoad');if(!el)return;
    el.style.opacity='0';setTimeout(()=>{try{el.remove();}catch(e){}},420);
  }catch(e){}
}
/* 开局只由这一条流程推进。每个节点在玩家完成后记下，重启可从下一步接上。 */
async function runBootIntro(){
  if(window.__booting)return;
  const owner=state;
  const flags=state.story.flags;
  const seen=state.story.seen||(state.story.seen={});
  window.__booting=true;
  flags.introPending=1;
  save();
  coachHide();
  window.__bootLoadDone=false;
  showBootLoad();
  try{
    Scene.begin();
    try{
      if(!seen.plot_opening){
        if(await _playScene(done=>playPlotEvent('opening',done))){
          seen.plot_opening=1;flags.opening=true;
          save();
        }
      }
      if(owner!==state)return;
      if(!seen.chat_chat_chenmo_d1&&typeof playChatScene==='function'){
        if(await _playScene(done=>playChatScene('chat_chenmo_d1',done))){
          seen.chat_chat_chenmo_d1=1;
          save();
        }
      }
    }finally{
      document.body.classList.remove('story-mode');
      Scene.end();
    }
    if(owner!==state)return;
    const welcome=maybeOnboard();
    hideBootLoad();
    await welcome;
    if(owner!==state)return;
    const j=state.jobs.find(x=>x.story&&x.status==='open');
    if(j&&!seen[j.storyId]){
      const sd=storyDef(j.storyId);
      if(sd)await _playScene(done=>playStory(sd,j,done));
    }
    delete flags.introPending;
    save();
  }catch(error){
    console.error('开局流程异常',error);
  }finally{
    window.__booting=false;
    if(!window.__bootLoadDone)hideBootLoad();
    if(owner===state)coachRefresh(true);
  }
}

function maybeStoryPopup(){
  if(window.WCRhythm?.active)return;
  /* 第一天：先看微信，再弹接单卡，别反过来 */
  try{
    if(state.day===1&&state.story&&state.story.seen&&!state.story.seen['chat_chat_chenmo_d1']&&
       typeof CHAT_SCENES!=='undefined'&&CHAT_SCENES.chat_chenmo_d1&&!state.tut?.guideOff)return;
  }catch(e){}
  try{
    if(!state||!state.jobs)return;
    if(!window.__inGame||_daySwitching||window.__booting||_storyChain||state.story?.flags?.arcStep)return;   /* 换天过场没结束，剧情一律等 */

    const visit=pendingVisit(),j=unseenStoryJob();
    if((!visit&&!j&&!state.journal?.pending)||document.getElementById('storyPop'))return;
    /* 被别的弹窗挡住时（开局说明、交付、打烊结算、新一天过场）稍后再试，
       否则那一下 renderAll 正好撞在弹窗上，剧情就永远不弹了 */
    const blocked=()=>{
      return _benchDemoOn||document.querySelector('.mask.on,#smask.on,#setSheet,#chatPop,#diffPick,.dayopen,#tbMask.on')||document.getElementById('hoOverlay')||
             document.getElementById('dayOverlay')||document.getElementById('dayOpen')||
             document.getElementById('storyPop')||document.getElementById('plotEvent');
    };
    if(blocked()){
      if(!_storyRetry)_storyRetry=setTimeout(()=>{_storyRetry=0;maybeStoryPopup();},1400);
      return;
    }
    const scr=document.getElementById('titleScr');
    if(scr&&!scr.classList.contains('hide'))return;
    /* 第一天的开张（墨桀）还没开始播之前，陈默的剧情一律往后排 */
    if(state.day===1&&state.story&&state.story.flags&&!state.story.flags.opening)return;
    if(state.journal?.pending)WCJournal.resume();
    else if(visit)playVisit(visit);
    else playStory(storyDef(j.storyId),j);
  }catch(e){}
}/* ================= 新一天：日期大字过场 =================
   打烊结算卡收尾之后紧接着一张「第 N 天 / 日期」，1.5 秒后自动淡出，
   点一下也能跳过。只在「翻到新一天」时用，开局那次不弹。 */
function weekdayCn(dateStr){
  const wd=['周日','周一','周二','周三','周四','周五','周六'];
  try{return wd[new Date(dateStr+'T12:00:00').getDay()]||'';}catch(e){return '';}
}
/* 打烊后有剧情：先把游戏页面盖住，剧情起来后再淡出 */
function dayCurtainOn(){
  try{
    let el=document.getElementById('dayCurtain');
    if(!el){el=document.createElement('div');el.id='dayCurtain';document.body.appendChild(el);}
    el.style.display='block';el.style.opacity='1';
    const off=()=>{try{el.style.opacity='0';setTimeout(()=>{if(el)el.style.display='none';},360);}catch(e){}};
    let done=false;
    const tryOff=()=>{if(done)return;done=true;try{obs.disconnect();}catch(e){}setTimeout(off,240);};
    window.__dayCurtainOff=tryOff;
    const obs=new MutationObserver(()=>{if(document.getElementById('plotEvent')||document.getElementById('storyPop'))tryOff();});
    obs.observe(document.body,{childList:true,subtree:false});
  }catch(e){}
}
function playDayOpen(info,onDone){
  let done=false;
  const finish=()=>{
    if(done)return;done=true;
    const o=document.getElementById('dayOpen');if(o)o.remove();
    if(typeof onDone==='function')onDone();
  };
  /* 系统关了动画也照样显示这一页，只是不做淡入淡出：
     换天的日期对玩家是信息，不该因为「减少动态效果」就整个跳过。 */
  const reduce=reducedMotion();
  if(document.getElementById('dayOpen')){finish();return;}
  const ov=document.createElement('div');
  ov.className='dayopen';ov.id='dayOpen';
  const md=(info.date||'').slice(5).replace('-',' / ');
  ov.innerHTML=`<div class="do-inner">
      <div class="do-k">${info.label||("第 "+info.day+" 天")}</div>
      <div class="do-date">${md}</div>
      <div class="do-y">${(info.date||'').slice(0,4)}　${weekdayCn(info.date)}</div>
      <div class="do-line"></div>
      <div class="do-sub">今日工单 <b>${info.jobs||0}</b> 单</div>
      ${info.fanChange?`<div class="do-sub">B 站粉丝 <b>${info.fanChange>0?'+':''}${info.fanChange}</b></div>`:''}
    </div>`;
  document.body.appendChild(ov);
  if(reduce||typeof requestAnimationFrame!=='function'){
    ov.classList.add('static','on');
    setTimeout(finish,1500);
    ov.onclick=finish;
    return;
  }
  requestAnimationFrame(()=>ov.classList.add('on'));
  const t1=setTimeout(()=>{ov.classList.add('out');},1500);
  const t2=setTimeout(finish,1960);
  ov.onclick=()=>{clearTimeout(t1);clearTimeout(t2);finish();};
}/* ================= 打烊结算动画 =================
   点「打烊」先把今天对一遍账（交付/拒绝/剧情/进账/支出/净赚），再翻到第二天。
   数字从 0 滚到实际值，最后一拍打上「第 N 天」。关灯收工的感觉，比直接切天舒服。 */
function nextDateOf(dateStr){
  const d=new Date(dateStr+'T12:00:00');d.setDate(d.getDate()+1);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function playDaySummary(st,onDone){
  let done=false;
  const finish=()=>{if(done)return;done=true;try{const x=document.getElementById('dayOverlay');if(x)x.remove();}catch(e){}onDone();};
  const instant=reducedMotion()||typeof requestAnimationFrame!=='function';

  const ov=document.createElement('div');
  ov.className='ho-overlay';ov.id='dayOverlay';
  ov.innerHTML='<div class="ho-card day-card" id="dayCard"></div>';
  document.body.appendChild(ov);
  const card=document.getElementById('dayCard');
  const net=Math.round(st.cash-st.start);
  const nextDay=st.day+1,nextDate=nextDateOf(st.date);
  const firstNight=st.day===1&&!state.story.flags.robbery;
  const pickup=state.story.flags.arcStep==='closing';
  const nextLabel=firstNight?'开业当晚':pickup?'明早九点 · 自由接单':
    state.story.flags.reopen&&state.story.flags.reopenDay?'重开第 '+(gday()+1)+' 天':'第 '+nextDay+' 天';
  const action=firstNight?'锁门回家':pickup?'次日开门':'开始'+nextLabel;
  if(pickup){
    ov.classList.add('after-pickup');
    ov.style.setProperty('--close-shop','url("'+PLOT_ARTS.locked+'")');
  }
  const rows=[];
  rows.push(`<div class="day-row" style="animation-delay:.10s"><span>交付</span><b>${st.delivered} 单</b></div>`);
  if(st.rejected>0)rows.push(`<div class="day-row" style="animation-delay:.20s"><span>拒绝</span><b>${st.rejected} 单</b></div>`);
  if(st.expired>0)rows.push(`<div class="day-row" style="animation-delay:.25s"><span>逾期 ${st.expired} 单 · 赔付已计入支出</span><b class="out">−${money(st.penalty)}</b></div>`);
  if(st.story>0)rows.push(`<div class="day-row story" style="animation-delay:.30s"><span>剧情</span><b>推进 ${st.story} 段</b></div>`);
  rows.push(`<div class="day-row" style="animation-delay:.40s"><span>进账</span><b class="in">＋${money(st.inSum)}</b></div>`);
  rows.push(`<div class="day-row" style="animation-delay:.50s"><span>支出</span><b class="out">−${money(st.outSum)}</b></div>`);
  if(st.side&&st.side.income>0){
    rows.push(`<div class="day-row" style="animation-delay:.60s"><span>额外订单（伙计代做 ${st.side.orders} 单）</span><b class="in">＋${money(st.side.income)}</b></div>`);
  }
  if(repUnlocked()){
    rows.push(`<div class="day-row" style="animation-delay:.70s"><span>口碑</span><b>${repLabel()}</b></div>`);
  }
  card.innerHTML=`<div class="day-h"><span class="dot"></span>${dayLabel().full} · 收工</div>
    <div class="day-date">${st.date}</div>
    <div class="day-rows">${rows.join('')}</div>
    <div class="day-net"><span>今日净赚</span><b id="dayNet" class="${net<0?'neg':''}">¥0</b></div>
    <div class="day-cash">现金 ${money(st.start)} → ${money(st.cash)}</div>
    <div class="ho-bar"><i id="dayBar"></i></div>
    <div class="day-next" id="dayNext"><span>${nextLabel}</span><em>${firstNight?st.date:nextDate}</em></div>
    <div class="day-acts">
      <button class="mini" id="daySkip">跳过</button>
      <button class="primary" id="dayGo">${action}</button>
    </div>`;

  const netEl=document.getElementById('dayNet');
  const bar=document.getElementById('dayBar');
  const t0=performance.now(),dur=1150;
  const tick=t=>{
    const k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,3);
    if(netEl)netEl.textContent=(net<0?'−¥':'+¥')+Math.abs(Math.round(net*e)).toLocaleString('zh-CN');
    if(bar)bar.style.width=(k*100).toFixed(1)+'%';
    if(k<1){requestAnimationFrame(tick);}
    else{
      if(netEl)netEl.textContent=(net<0?'−¥':'+¥')+Math.abs(net).toLocaleString('zh-CN');
      const nx=document.getElementById('dayNext');if(nx)nx.classList.add('on');
      /* 不再自动翻页：结算看完，由玩家自己点「开始第 N 天」 */
      const goBtn=document.getElementById('dayGo');
      if(goBtn)goBtn.classList.add('ready');
    }
  };
  if(instant)tick(t0+dur);
  else requestAnimationFrame(tick);
  const skip=document.getElementById('daySkip');if(skip)skip.onclick=finish;
  const go=document.getElementById('dayGo');if(go)go.onclick=finish;
  ov.onclick=e=>{if(e.target===ov)finish();};
}
document.getElementById('btnMute').onclick=WCAudio.toggleMute;
/* ================= 设置页 ================= */
function openSettings(replayGuide=false){
  if(document.getElementById('setSheet'))return;
  WCAudio.stopVoice();
  const ov=document.createElement('div');ov.id='setSheet';
  ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');
  ov.setAttribute('aria-labelledby','setTitle');
  const row=(key,label)=>`<div class="setRow">
    <label for="vol_${key}">${label}</label>
    <output for="vol_${key}" id="setVal_${key}"></output>
    <input type="range" id="vol_${key}" min="0" max="100" value="${Math.round(VOL[key]*100)}" data-vol="${key}">
    <button type="button" data-preview="${key}" aria-label="试听${label}">
      <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M3 2Q3 0 5 1L14 7Q15 8 14 9L5 15Q3 16 3 14Z"/></svg>试听
    </button>
  </div>`;
  const shell=(function(){
    try{
      var m=/WCShell\/(\d+)/.exec(navigator.userAgent||'');
      if(m) return m[1];
      if(window.__SHELL_BUILD) return String(window.__SHELL_BUILD);
    }catch(e){}
    return '—';
  })();
  ov.innerHTML=`<div class="setCard">
    <div class="setHd">
      <b id="setTitle"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4"/></svg>声音设置</b>
      <button type="button" id="setMute"></button>
    </div>
    ${row('music','音乐')+row('sfx','音效')+row('voice','语音')}
    <label class="setVersion">游戏动效
      <select id="setMotion" style="color:inherit;font:inherit;padding:6px;background:#fff7fa;border:1px solid #eeb8cc;border-radius:10px">
        <option value="system">跟随系统（${motionSystem.matches?'已关闭':'已开启'}）</option>
        <option value="on">始终开启</option><option value="off">关闭</option>
      </select>
    </label>
    <div class="setVersion">
      <div>内容 ${APP_BUILD}　客户端 ${shell}</div>
      <button type="button" id="setCheckUpd">检查更新</button>
      <span role="status" id="setUpdMsg"></span>
    </div>
    <details class="audio-credits"><summary>配乐与音源</summary>
      <b>风铃偏爱晴天</b>　营业时播放<br>
      <b>猫步慢三秒</b>　不是阿妈的出场曲
      <p>木吉他来自 University of Iowa，收录于 Nicholaus P. Brosowsky 的
      tonejs-instruments，已剪辑、变调及混音。<br>
      github.com/nbrosowsky/tonejs-instruments<br>
      CC BY 3.0 · https://creativecommons.org/licenses/by/3.0/</p>
      电钢琴 jRhodes3d · 钢琴 Osiris Piano<br>
      贝斯 Karoryfer Black and Blue Basses<br>
      弦乐、管乐与打击乐 VSCO 2 Community Edition、VCSL<br>
      二胡 AliExpress Erhu · 低音提琴 Karoryfer Meatbass<br>
      电吉他 Karoryfer Shinyguitar · 萨克斯 Karoryfer Weresax（以上新增音源均为 CC0）<br>
      鼓 Virtuosity Drums · 拟音 Kenney<br>
      机械开关录音由 humi74、handygaber、UberBosser 提供，收录于 Mechanify（CC0）
    </details>
    <div class="setActs"><button class="primary" id="setOk">完成</button></div>`+
    (function(){
      var t=document.getElementById('titleScr');
      var onTitle=!!t && !t.classList.contains('hide');
      if(onTitle) return '';                       /* 标题页的设置不显示这两个 */
      return '<div class="setActs" style="margin-top:8px">'+
        '<button class="mini" id="setToTitle">返回主菜单</button>'+
        '<button class="mini bad" id="setQuit">退出游戏</button></div>';
    })()+'</div>';
  document.body.appendChild(ov);
  requestAnimationFrame(()=>ov.classList.add('on'));
  const mute=ov.querySelector('#setMute');
  const motion=ov.querySelector('#setMotion');
  motion.value=motionChoice;
  motion.onchange=()=>{
    motionChoice=motion.value;
    applyMotion();
    try{localStorage.setItem('wcMotion',motionChoice);}catch{toast('本次生效，无法保存动效设置');}
  };
  function refresh(){
    mute.textContent=WCAudio.muted?'解除静音':'全部静音';
    mute.setAttribute('aria-pressed',String(WCAudio.muted));
    ov.querySelectorAll('[data-vol]').forEach(inp=>{
      const k=inp.dataset.vol;
      const value=Math.round(VOL[k]*100)+'%';
      inp.style.setProperty('--fill',value);
      inp.setAttribute('aria-valuetext',value);
      ov.querySelector('#setVal_'+k).textContent=value;
      ov.querySelector('[data-preview="'+k+'"]').disabled=WCAudio.muted||!VOL[k];
    });
  }
  mute.onclick=()=>{WCAudio.toggleMute();refresh();};
  ov.querySelectorAll('[data-vol]').forEach(inp=>{
    inp.oninput=()=>{WCAudio.setVolume(inp.dataset.vol,Number(inp.value)/100);refresh();};
  });
  ov.querySelectorAll('[data-preview]').forEach(b=>b.onclick=()=>WCAudio.preview(b.dataset.preview));
  refresh();
  const cu=document.getElementById('setCheckUpd');
  if(cu)cu.onclick=()=>{
    const msg=document.getElementById('setUpdMsg');
    if(msg)msg.textContent='检查中…';
    fetch('../apk/version.json?t='+Date.now(),{cache:'no-store'})
      .then(r=>r.json())
      .then(o=>{
        const shellNow=(function(){try{return WCBridge.shellVersion()|0;}catch(e){return 0;}})();
        const contentNow=(typeof APP_BUILD!=='undefined')?APP_BUILD:'';
        const remoteC=o.content||'';
        let text='';
        if(shellNow>0&&o.code>shellNow){
          text='发现新壳 '+o.name;
          if(msg)msg.textContent=text;
          setTimeout(()=>{ if(typeof window.__WC_SHOW_UPDATE==='function') window.__WC_SHOW_UPDATE(o); },300);
          return;
        }
        /* 只认「比现在新」。version.json 的 content 是线上最新内容版本，
           页面自己有可能是更新的构建（本地/缓存），绝不能把它往回退到旧版本。 */
        const _vn=function(v){const n=parseInt(String(v||'').replace(/\D/g,''),10);return isNaN(n)?0:n;};
        if(remoteC&&_vn(remoteC)>_vn(contentNow)){
          if(msg)msg.textContent='正在更新到 '+remoteC+'…';
          setTimeout(function(){
            const u=new URL(location.href);
            u.searchParams.set('v',remoteC);
            u.searchParams.set('t',String(Date.now()));
            location.replace(u.toString());
          },400);
          return;
        }
        text='已是最新'+(contentNow?'（'+contentNow+'）':'');
        if(msg)msg.textContent=text;
      })
      .catch(()=>{ if(msg)msg.textContent='检查失败，请检查网络'; });
  };
  function closeSettings(){
    if(!ov.classList.contains('on'))return;
    WCAudio.stopPreview();
    ov.classList.remove('on');
    setTimeout(()=>{
      ov.remove();
      const step=replayGuide===true&&document.querySelector('#tutGal.on')&&coachStep();
      if(step){
        coachSay._lastKey='';
        coachSay(step.k,step.text);
      }
    },210);
  }
  ov.querySelector('#setOk').onclick=closeSettings;
  const toTitle=document.getElementById('setToTitle');
  if(toTitle)toTitle.onclick=()=>{
    closeSettings();
    modal('返回主菜单',
      '<div style="font-size:12.5px;line-height:1.9;color:#794764">'
      +'要回到标题画面吗？<br><span style="color:#794764;font-size:11.5px">进度是自动存的，随时能继续。</span></div>',null);
    setTimeout(()=>{
      const y=document.getElementById('mYes'), n=document.getElementById('mNo');
      if(y){ y.textContent='回标题'; y.onclick=()=>{ saveOnLeave(); setTimeout(()=>{ location.reload(); },120); }; }
      if(n){ n.textContent='再想想'; n.onclick=()=>{ try{closeMask(document.getElementById('mask'));}catch(e){} }; }
    },30);
  };
  const quit=document.getElementById('setQuit');
  if(quit)quit.onclick=()=>{
    closeSettings();
    modal('退出游戏',
      '<div style="font-size:12.5px;line-height:1.9;color:#794764">'
      +'要关掉旺财装机店吗？<br><span style="color:#794764;font-size:11.5px">进度是自动存的，下次进来接着干。</span></div>',null);
    setTimeout(()=>{
      const y=document.getElementById('mYes'), n=document.getElementById('mNo');
      if(y){ y.textContent='退出'; y.onclick=()=>{ saveOnLeave();
        try{ WCBridge.exitApp(); }catch(e){} setTimeout(()=>{ try{window.close();}catch(e){} },300); }; }
      if(n){ n.textContent='再等等'; n.onclick=()=>{ try{closeMask(document.getElementById('mask'));}catch(e){} }; }
    },30);
  };
  ov.onclick=e=>{if(e.target===ov)closeSettings();};
}
document.getElementById('btnSet').onclick=openSettings;
document.getElementById('debtTxt').onclick=repayDebt;
document.getElementById('btnLife').onclick=openLife;
document.getElementById('btnHistory').onclick=openHistory;
document.getElementById('btnToJobs').onclick=()=>{state.panel='jobs';if(isMobile())mViewSet('docs',true);save();renderAll();};
/* 结算卡只预览，确认进入次日才写账。关页再开不会多装一轮或重复领钱。 */
function planBulkWork(){
  return state.jobs.filter(j=>j.bulkQty&&j.status==='taken').map(j=>{
    const progress=Math.min(j.bulkQty,(j.bulkDone||0)+3+Math.floor(Math.random()*3));
    const complete=progress===j.bulkQty;
    const cost=j.bulkUnitCost*j.bulkQty;
    const pay=complete?Math.max(0,Math.round(j.partBudget-cost+j.labor)):0;
    return {j,progress,complete,cost,pay};
  });
}
function settleBulkWork(work){
  for(const {j,progress,complete,cost,pay} of work){
    j.bulkDone=progress;
    if(!complete)continue;
    j.status='done';
    WCEconomy.post(state,pay);
    repApply(true,'perfect');
    const receipt={
      day:state.day,date:state.date,id:j.id,client:j.client,cat:j.cat,name:j.name,sw:j.sw,
      target:j.target,bulkQty:j.bulkQty,cost,budget:j.partBudget,labor:j.labor,
      income:pay,rep:+repScore().toFixed(1)
    };
    WCJournal.restore(state);
    const seals=WCJournal.delivered(state,j,null,receipt);
    state.done.push(receipt);
    if(state.done.length>60)state.done.shift();
    setTimeout(()=>toast('批量单交完了，进账 '+money(pay)+(seals.length?' · 成长簿盖章 '+seals.join('、'):'')),1200);
  }
}
document.getElementById('btnClose').onclick=()=>{
  if(_daySwitching||_storyChain||document.querySelector('#dayOverlay,#hoOverlay,#mask.on,#smask.on'))return;
  if(state.story.flags.arcStep){window.__ARC.resume();return;}
  if(state.journal?.pending){WCJournal.resume();return;}
  const main=openingOrder();
  if(main){
    const taken=main.status==='taken';
    const first=state.day===1;
    modal(first?'陈默还在等电脑':'陈默的显卡还没换好',
      first?'他今晚要交片子。先把剪辑机交给他，再锁门吧。':
            '这台旧机今天得交。装好显卡、验机通过后收店，明早就能自由接单。',()=>{
      if(!taken){acceptJob(main.id);return;}
      state.activeId=main.id;
      build=state.benches[main.id]||build;
      if(isMobile())mViewSet('bench',true);
      save();renderAll();
    });
    document.getElementById('mYes').textContent=taken?'回工作台':'接陈默的单';
    return;
  }
  closeBusinessDay();
};
function closeBusinessDay(){
  const owner=state,closing=WCEconomy.closing(state),rated=repUnlocked();
  const side=repSideBusiness();
  const work=planBulkWork();
  const bulkPay=work.reduce((sum,w)=>sum+w.pay,0);
  const st={
    side:side,
    day:state.day,date:state.date,cash:state.cash+side.income+bulkPay-closing.penalty,
    start:(typeof state.dayStartCash==='number'?state.dayStartCash:state.cash),
    rejected:state.jobs.filter(j=>j.status==='rejected').length,
    expired:closing.expired.length,penalty:closing.penalty,
    /* 「交付」要把拒绝掉的扣掉，否则拒绝的单会同时显示成拒绝和交付 */
    delivered:work.filter(w=>w.complete).length+Math.max(0,closedCount()-state.jobs.filter(j=>j.status==='rejected').length),
    story:state.todayStory||0,
    inSum:(state.todayIn||0)+bulkPay,
    outSum:(state.todayOut||0)+closing.penalty,
  };
  /* 点「打烊」就把教程最后一步记完成，不能等结算页的「开始第 2 天」——
     那个按钮本身会被新手点击锁拦住，形成死局。 */
  try{state.tut=state.tut||{done:{},hidden:false};state.tut.done.close=true;save();}catch(e){}
  try{if(typeof coachHide==='function')coachHide();}catch(e){}
  /* 第 1 天的新手布局（藏任务条、藏筛选）到此为止：第 2 天恢复商店正常样子 */
  setGuideLayout(null);
  playDaySummary(st,()=>{
  if(owner!==state||state.day!==st.day)return;
  if(state.story.flags.arcStep==='closing')delete state.story.flags.arcStep;
  saveBench();
  settleBulkWork(work);
  WCEconomy.post(state,side.income);
  state.extraIncome=(state.extraIncome||0)+side.income;
  dayCurtainOn();   /* 一进结算就盖住，避免闪出游戏页面 */
  const d=new Date(state.date+'T12:00:00');d.setDate(d.getDate()+1);
  const next=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  state.date=next;state.day+=1;
  // 隔夜新增的关注也算进今天的订单数，读档或预览明天的工单不结算。
  const fanChange=WCVideoPost.nextDay(state);
  // 询价不算承诺。接下来的单子才保留工作台、计算违约；结清账单后按可用资金派单。
  const _nextDay=state.day,_carry=closing.carry.filter(j=>j.status!=='done');
  for(const j of closing.expired){
    // 剧情客户不会带走半修的机器再每天送回来。首次逾期照常结算，保留原台面继续做。
    if(requiredStoryOrder(j)&&j.status==='taken'){
      j.overdue=true;j.dueDay=null;
      _carry.push(j);
    }else if(state.benches[j.id])returnBenchParts(state.benches[j.id]);
  }
  for(const j of _carry)if(j.status==='taken'&&!j.bulkQty&&!storyOrder(j)){
    j.acceptedDay=j.acceptedDay||j.bornDay||state.day-1;
    j.status='open';
  }
  if(closing.expired.length){
    WCEconomy.post(state,-closing.penalty);
    if(rated){
      repApply(false);
      if(repScore()<REP_BUST)setTimeout(()=>{if(state===owner)gameOver();},1500);
    }
  }
  state.dayStartCash=state.cash;state.todayIn=0;state.todayOut=0;state.todayStory=0;
  const showIncome=window.__ARC.settleDay();
  debtDue();
  const _fresh=makeJobs(next,_nextDay);
  const held=state.afterChenmo;
  delete state.afterChenmo;
  state.jobs=_carry.concat(_fresh);
  state.dayTotal=state.jobs.length;
  state.activeId=held?.activeId||null;
  /* 只保留未完工与被顺延的工作台。 */
  const _keep=new Set(_carry.concat(held?.jobs||[]).map(j=>j.id));
  const _nb={};for(const k in (state.benches||{})){if(_keep.has(k))_nb[k]=state.benches[k];}
  state.benches=_nb;state.panel='jobs';build=_nb[state.activeId]||newBuild();
  for(const id of Object.keys(state.diag))if(!_keep.has(id))delete state.diag[id];
  state.inv=state.inv.filter(x=>!x.owner||_keep.has(x.owner));
  /* 未完工的整机仍在对应工作台，不能同时出现在仓库。 */
  for(const id of Object.keys(state.benchMachines)){
    if(!_keep.has(id))delete state.benchMachines[id];
  }
  const mounted=new Set(Object.values(state.benchMachines));
  state.machines=state.machines.filter(m=>m.jobId?_keep.has(m.jobId):(!m.onBench||mounted.has(m.mid)));
  state.tut=state.tut||{done:{},hidden:false};state.tut.done.close=true;
  if(isMobile())mViewSet('docs',true);
  receiveStoryOrders();
  queueVisit(DAY_VISITS[gday()]);
  window.__GRAMO?.onDay(state.day);
  save();renderAll();
  /* 结算卡关掉之后再来一张「新的一天」：大字日期压上来，比底部一条 toast 更有翻篇感 */
  // 第一夜直接进入监控画面。次日先报警，整段剧情不显示营业页或“今日 0 单”。
  if(state.day===2&&!state.story.flags.robbery&&!state.story.flags.reopen){
    window.__ARC.resume();
    return;
  }
  _daySwitching=true;
  playDayOpen({day:state.day,label:dayLabel().full,date:next,jobs:state.jobs.length,fanChange},()=>{
    _daySwitching=false;
    if(window.__ARC.resume())return;
    if(showIncome)showIncome();
    /* 过场收掉之后，让页眉的日期再闪一次，玩家才看得见「换天了」 */
    try{animPulse(document.getElementById('dateTxt'),'dateFlip',760);
        animPulse(document.getElementById('dayTxt'),'dateFlip',760);}catch(e){}
    setTimeout(()=>{
      let shown=false;
      try{
        maybeStoryPopup();
        shown=!!document.querySelector('#storyPop,#plotEvent');
      }catch(e){}
      if(!shown)setTimeout(()=>{
        if(!document.querySelector('#plotEvent,#storyPop')){try{window.__dayCurtainOff&&window.__dayCurtainOff();}catch(e){}}
      },420);
    },260);
    /* 零元购这条线不弹「第 X 天 · 今日 N 单」的小框：剧情链里只留剧情 */
    try{
      const _f=(state.story&&state.story.flags)||{};
      const _curt=document.getElementById('storyCurtain');
      const _quiet=(state.day===2&&!_f.robbery)||(_f.robbery&&!_f.reopen)||
        !!document.querySelector('#plotEvent,#storyPop,#chatPop')||
        !!(_curt&&_curt.classList.contains('on'));
      if(!_quiet)toast(dayLabel().full+' · 今日 '+state.jobs.length+' 单，挑一单开工');
    }catch(e){ try{toast(dayLabel().full+' · 今日 '+state.jobs.length+' 单，挑一单开工');}catch(e2){} }
  });
  });
}
function syncHd(){
  const h=document.querySelector('header');
  if(h)document.documentElement.style.setProperty('--hd',h.offsetHeight+'px');
}
/* ==================== v6 布局控制：桌面 / 手机两套壳的切换逻辑 ====================
   断点只有一个：1160px。桌面是三栏（左单据 / 中工作台 / 右检查），页面不滚、各栏自滚；
   手机一次一屏，单据和商店共用左栏，工作台和检查各一栏。
   所有和布局有关的判断都走 isMobile()，不再散落 innerWidth<=1040。 */
const MQ_MOBILE=(typeof window!=='undefined'&&window.matchMedia)?window.matchMedia('(max-width: 1159px)'):null;
function isMobile(){return MQ_MOBILE?MQ_MOBILE.matches:(typeof window!=='undefined'&&window.innerWidth<1160);}
const MVIEWS=['docs','bench','checks'];
let mView='docs';
let _lastUserNav=0;
let _viewTok=0,_viewPending=false,_lastViewSwitchAt=0;
function viewPanelEl(v){
  return document.getElementById(v==='bench'?'panelMid':(v==='checks'?'panelRight':'panelLeft'));
}
function markMNav(){
  const key=mView==='docs'&&state.panel==='shop'?'shop':mView;
  document.querySelectorAll('#mNav [data-view]').forEach(button=>{
    const selected=button.dataset.view===key;
    button.classList.toggle('on',selected);
    if(selected)button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  });
}
function clearViewFade(){
  document.querySelectorAll('main .viewOut').forEach(el=>el.classList.remove('viewOut'));
}
function mViewSet(v,silent){
  if(!isMobile())return false;
  if(MVIEWS.indexOf(v)<0)v='docs';
  const changed=(v!==mView);
  /* 点商店或引导跳页时，撤销上一次切页的回调，防止它随后把画面切走。 */
  if(silent){
    if(_viewPending){_viewTok++;_viewPending=false;clearViewFade();}
    mView=v;document.body.dataset.view=v;markMNav();
    if(changed)_lastViewSwitchAt=performance.now();
    return changed;
  }
  if(!changed)return false;

  /* 玩家点页签：先让旧页淡出（110ms），再换页、新页淡入（280ms）。
     只用透明度、不加位移，所以整列不会被“推”一下。 */
  _lastUserNav=Date.now();
  const tok=++_viewTok;
  const oldEl=viewPanelEl(mView);
  const newEl=viewPanelEl(v);
  mView=v;_viewPending=true;markMNav();
  /* 连点页签时先把上一次的淡出状态清干净，别把某栏永久留在透明 */
  clearViewFade();
  if(oldEl)oldEl.classList.add('viewOut');
  setTimeout(()=>{
    if(tok!==_viewTok)return;
    clearViewFade();
    _viewPending=false;
    document.body.dataset.view=v;
    try{window.scrollTo(0,0);}catch(e){}
    if(newEl){
      newEl.classList.remove('viewIn');
      void newEl.offsetWidth;
      newEl.classList.add('viewIn');
      setTimeout(()=>{try{newEl.classList.remove('viewIn');}catch(e){}},320);
    }
  },110);
  return true;
}
function renderMNav(){
  const nav=document.getElementById('mNav');if(!nav)return;
  if(!isMobile()){document.body.dataset.view='';return;}
  /* 切页动画进行中：不要在这里改 dataset.view，
     否则中途的一次 renderAll 会提前把页面换掉，看起来像「多切了一页」 */
  if(_viewPending)return;
  document.body.dataset.view=mView;
  markMNav();
  const j=state.activeId?job():null;
  const open=state.jobs.filter(x=>x.status==='open').length;
  const bad=j?inspection(j).filter(c=>!c.ok&&!c.soft).length:0;
  const nd=document.getElementById('navDocs');
  if(nd){nd.textContent=open||'';nd.className='cnt';}
  const nc=document.getElementById('navChecks');
  if(nc){nc.textContent=j?(bad||'✓'):'';nc.className='cnt'+(bad?' bad':'');}
  const nb=nav.querySelector('[data-view="bench"]');
  if(nb)nb.classList.toggle('off',!j);
  const nk=nav.querySelector('[data-view="checks"]');
  if(nk)nk.classList.toggle('off',!j);
}
function bindMNav(){
  const nav=document.getElementById('mNav');if(!nav||nav.dataset.bound)return;
  nav.dataset.bound='1';
  nav.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
    const v=b.dataset.view;
    if(v==='docs'||v==='shop'){
      _lastUserNav=Date.now();
      selectLeftPanel(v==='shop'?'shop':'jobs');
      return;
    }
    if(!state.activeId){toast('先在「单据」里接一单');return;}
    mViewSet(v);
  });
}
/* 布局切换：只在真的跨过断点时重排，避免手机地址栏伸缩时反复重绘 */
let _layoutMobile=null;
function applyLayoutShell(force){
  const m=isMobile();
  document.body.classList.toggle('layout-mobile',m);
  document.body.classList.toggle('layout-desktop',!m);
  if(m){bindMNav();if(force||_layoutMobile!==m)mView=mView||'docs';document.body.dataset.view=mView;}
  else{document.body.dataset.view='';}
  _layoutMobile=m;
  syncHd();
}
/* 元素滚进可视区：只滚「页面」和真正能滚的祖先，不碰 overflow:hidden/clip 的卡片
   （scrollIntoView 会把那种盒子的内容滚走，且没有滚动条能拉回来） */
function scrollElIntoView(el,opt){
  const instant=!!(opt&&opt.instant);
  if(!el||typeof el.getBoundingClientRect!=='function')return;
  const center=!opt||opt.center!==false;
  let r;try{r=el.getBoundingClientRect();}catch(e){return;}
  if(!r||(!r.width&&!r.height))return;
  let node=el.parentElement;
  while(node&&node!==document.body&&node!==document.documentElement){
    let cs=null;try{cs=getComputedStyle(node);}catch(e){}
    const oy=cs?cs.overflowY:'';
    if((oy==='auto'||oy==='scroll')&&node.scrollHeight>node.clientHeight+2){
      const nr=node.getBoundingClientRect();
      const want=center?((nr.height-r.height)/2):(nr.height-r.height-16);
      node.scrollTop+=Math.round((r.top-nr.top)-want);
      try{r=el.getBoundingClientRect();}catch(e){}
      break;
    }
    node=node.parentElement;
  }
  const vh=window.innerHeight||700;
  const limit=(opt&&opt.bottom)?opt.bottom:(vh-84);
  if(r.top<74||r.bottom>limit){
    const top=(opt&&opt.bottom)
      ? (r.bottom+window.scrollY-limit)
      : (center?(r.top+window.scrollY-(vh-r.height)/2):(r.bottom+window.scrollY-vh+90));
    if(instant){try{window.scrollTo(0,Math.max(0,Math.round(top)));}catch(e){}}
    else{try{window.scrollTo({top:Math.max(0,Math.round(top)),behavior:'smooth'});}catch(e){try{window.scrollTo(0,Math.max(0,top));}catch(e2){}}}
  }
}
/* 保险：每次渲染后，把卡片内部被滚动的位置复位（历史存档 / 旧路径留下的脏状态） */
function resetCardScrolls(){
  document.querySelectorAll('.job,.chat,.item,.case').forEach(el=>{
    if(el&&el.scrollTop)el.scrollTop=0;
    if(el&&el.scrollLeft)el.scrollLeft=0;
  });
}
function onViewportChange(){
  const m=isMobile();
  if(m!==_layoutMobile){applyLayoutShell(true);try{renderAll();}catch(e){}}
  syncHd();
}
window.addEventListener('resize',onViewportChange);
window.addEventListener('orientationchange',onViewportChange);
/* ================= 关掉页面时自动存档 =================
   平时的 save() 都跟在具体操作后面；但玩家可能是「装到一半直接把浏览器叉掉」，
   或者手机上划掉微信，这时候最后一次操作可能没写盘。
   这里在页面真正离开前再兜一次：先把当前工作台存进 benches，再整体写一次档。 */
let _lastLeaveSave=0;
function saveOnLeave(){
  if(window.WCRhythm?.active)return WCRhythm.store();
  try{
    if(restarting||!state)return;        /* 还没开档（停在标题页）就别写 */
    if(document.getElementById('titleScr')&&!document.getElementById('titleScr').classList.contains('hide'))return;
    saveBench();
    save();
    _lastLeaveSave=Date.now();
  }catch(e){}
}
window.addEventListener('pagehide',saveOnLeave);
window.addEventListener('beforeunload',saveOnLeave);
/* 微信/手机浏览器切后台时 pagehide 不一定触发，补一条可见性兜底（节流 3 秒） */
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState!=='hidden')return;
  if(Date.now()-_lastLeaveSave<3000)return;
  saveOnLeave();
});
document.getElementById('tbMask').onclick=e=>{if(e.target.id==='tbMask'){const o=state.tb;if(o){o.closed=true;save();}tbRender();}};
document.getElementById('tbMini').onclick=()=>{
  const owner=state,o=state.tb;
  if(!tbCurrent(o)||Scene.busy()||sceneBusy())return;
  const show=()=>{
    if(owner!==state||!tbCurrent(o))return;
    state.story.flags.catCafeIntro=1;
    o.closed=false;
    save();
    tbRender();
  };
  if(!state.story.flags.catCafeIntro){
    playTempPlot([
      '不是阿妈：你问我那批旧电脑？等会儿，猫压着我手机了。',
      '不是阿妈：行了，名片发你了。城里清出来的货，整箱走，不拆卖。',
      '不是阿妈：知道坏了的会给你标出来，剩下的你自己挑。价钱找他谈啊。'
    ],show,{
      musicAt:[[0,'cafe']],
      shots:{0:{pose:'phone'},1:{pose:'phone'},2:{pose:'phone'}}
    });
  }else show();
};
try{const vm=document.getElementById('verMark');if(vm){vm.textContent=APP_VER_TXT;vm.style.display='none';}}catch(e){}
/* 标题页花瓣：26 片，随机位置/速度/大小 */
try{
  (function(){
    const box=document.getElementById('tPetals');
    if(!box)return;
    let html='';
    for(let i=0;i<26;i++){
      const l=(Math.random()*100).toFixed(1);
      const dur=(7+Math.random()*7).toFixed(1);
      const delay=(-Math.random()*12).toFixed(1);
      const sz=(6+Math.random()*7).toFixed(1);
      const op=(0.45+Math.random()*0.5).toFixed(2);
      html+='<i style="left:'+l+'%;width:'+sz+'px;height:'+(sz*0.8).toFixed(1)+'px;animation-duration:'+dur+'s;animation-delay:'+delay+'s;opacity:'+op+'"></i>';
    }
    box.innerHTML=html;
  })();
}catch(e){}
function maybeOnboard(){
  if(state.tut.guideOff||state.tut.onboarded)return Promise.resolve();
  return new Promise(resolve=>{
    modal('欢迎来到旺财装机店',
      `<div class="welcome">
        <b>第一单，旺财陪你装。</b>
        <p>先接下陈默的工单，再跟着粉色边框买配件、装上、涂硅脂，最后检查并交付。</p>
        <p>普通单赚配件差价和人工费。标有「配件按实收」的熟人单按配件成本结账，只赚手工费。超预算的部分要自己补。</p>
        <small>想自己试试，随时可以点引导卡上的「跳过引导」。</small>
      </div>`,
      ()=>{
        state.tut.onboarded=1;
        save();
        resolve();
      });
    document.getElementById('mNo').style.display='none';
    document.getElementById('mYes').textContent='开始干活';
  });
}

function hideTitle(){window.__inGame=true;const t=document.getElementById('titleScr');if(t)t.classList.add('hide');try{document.body.classList.remove('title-open');}catch(e){}}
let _titleFirst=true;
function showTitle(){
  const t=document.getElementById('titleScr');if(!t)return;
  try{ document.documentElement.classList.add('ready'); }catch(e){}
  /* 顺序：CG → 底图露出（停留一会儿）→ 开始界面，底图再撤 */
  if(_titleFirst){
    _titleFirst=false;
    setTimeout(function(){
      try{ hideBootStill(); }catch(e){}
      try{ showTitle(); }catch(e){}
    },1300);
    return;
  }
  try{document.body.classList.add('title-open');}catch(e){}
  const ver=document.getElementById('tVer');if(ver)ver.textContent=APP_VER_TXT;
  const hint=document.getElementById('tSaveHint');
  if(hint){
    try{
      const raw=localStorage.getItem(SAVE);
      const data=autoSaveData();
      if(data){const d=data.state;hint.textContent=`经营存档：${d.date} · ${dayLabel(d).full}（读档可继续）`;}
      else hint.textContent=raw?'经营自动存档无法读取，可选择手动存档或新开局':'';
    }catch(e){hint.textContent='';}
  }
  WCRhythm.updateTitle();
  t.classList.remove('hide');
  WCAudio.start();
}
(function stampVer(){
  document.title='旺财装机店 '+APP_FULL;
  const t=document.getElementById('verTag');if(t)t.textContent=APP_VER_TXT;
  const m=document.getElementById('verLine');if(m)m.textContent='当前版本 '+APP_FULL;
})();
(function initGame(){
  /* 损坏的自动档不能挡住标题页和手动读档，也不要用空白局覆盖原档。 */
  const data=autoSaveData();
  if(data){
    restoringSave=true;
    try{
      applyState(data.state,data.build);
      applyLayoutShell();renderAll();
      return;
    }catch(e){console.warn('自动存档无法初始化',e);}
    finally{restoringSave=false;}
  }
  newGame(true);
  applyState(state,build);
  applyLayoutShell();renderAll();
})();
(function bindTitle(){
  const st=document.getElementById('tStart'),ld=document.getElementById('tLoad');
  const startNew=(mode)=>{
    /* 先盖加载页，再动标题/底页；否则会闪出一帧没有 UI 的游戏页面。 */
    try{ window.__bootLoadDone=false; hideBootStill(); showBootLoad(); }catch(e){}
    try{
      /* 先把自动存档清掉再开新局，避免任何残留被下一次 load 读回来 */
      try{localStorage.removeItem(SAVE);}catch(e){}
      document.body.classList.add('story-mode');
      newGame();
      try{window.__gameNo=(window.__gameNo||0)+1;}catch(e){}
      /* 引导模式：跟着走 = 全程只能用高亮处的操作；自己玩 = 不弹引导 */
      state.tut=state.tut||{done:{},hidden:false};
      state.tut.guideOff=(mode==='free');
      state.panel='jobs';if(isMobile())mViewSet('docs',true);renderAll();
      try{window.scrollTo(0,0);}catch(e){}

    }catch(err){
      try{toast('开新局出错：'+(err&&err.message||err));console.error(err);}catch(e){}
    }finally{
      hideTitle();
      try{
        const m=document.querySelector('main');
        if(m){m.classList.remove('bootIn');void m.offsetWidth;m.classList.add('bootIn');
          setTimeout(()=>{try{m.classList.remove('bootIn');}catch(e){}},700);}
      }catch(e){}
      runBootIntro();
    }
  };
  const begin=(mode)=>{
    let hasSave=false;
    try{hasSave=!!localStorage.getItem(SAVE);}catch(e){}
    if(!hasSave){startNew(mode);return;}
    modal('开始新游戏',
      `<div class="warnBox">
         <div class="warnMain">⚠️ 当前自动存档会被覆盖</div>
         <div class="warnSub">手动存档位不受影响</div>
       </div>
       <div class="warnTip">想接着玩旧进度，请返回点「读档」。</div>`,
      ()=>startNew(mode));
    const no=document.getElementById('mNo');if(no){no.style.display='';no.textContent='取消';}
    const yes=document.getElementById('mYes');if(yes)yes.textContent='开始新游戏';
  };
  if(st)st.onclick=()=>WCRhythm.chooseMode(()=>begin('guided'));
  const ts=document.getElementById('tSet');
  if(ts)ts.onclick=(e)=>{e.stopPropagation();openSettings();};

  if(ld)ld.onclick=()=>openSave('title');
  WCAssets.ready.then(showTitle);
  watchModals();
})();

/* ==================== 留声机系统（GRAMO） ====================
   爸爸留下的留声机 + 两套唱片：
     · 传奇碟片「0_0000%」—— 重开第 3 天起初遇，修好某菇的电脑后可回电购买，¥1500
     · 7co 典藏集（28 首）—— 重开第 6 天起，替某菇修好资料机后可在生活里购买
   收到礼物就能选店内配乐，唱片列表只显示已买到的曲目。
   ============================================================ */
(function(){
  var SEVEN=[];
  for(var i=2;i<=29;i++){
    var n=(i<10?'0':'')+i;
    SEVEN.push('m'+n+((i===10||i===28)?'.ogg':'.mp3'));
  }
  var DISCS={
    legend:{id:'legend',name:'传奇碟片「0_0000%」',price:1500,tracks:['m01.mp3'],
      desc:'唱片上没写歌名。还装在那只折了两折的纸袋里。'},
    seven:{id:'seven',name:'7co 典藏集（28 首）',price:2200,tracks:SEVEN,
      desc:'某菇珍藏的现场录音，封套里夹着一张合影。'}
  };
  function markGift(g){
    g.intro=1;
    g.introV=4;
    state.life=state.life||{car:null,house:null};
    state.life.pc=state.life.pc||{id:'dad_pc',name:'爸爸的旧电脑',note:'放在柜台后面，用来上网接单、剪视频。'};
  }
  function G(){
    if(!state.gramo) state.gramo={own:{},intro:0,day3:0,boughtLegend:0,order5:0,shop7:0,phone:0,orderDay:0};
    var g=state.gramo;
    if(g.own==null)g.own={}; if(g.intro==null)g.intro=0; if(g.day3==null)g.day3=0;
    if(g.boughtLegend==null)g.boughtLegend=0; if(g.order5==null)g.order5=0; if(g.shop7==null)g.shop7=0;
    if(g.orderDay==null)g.orderDay=0;
    // 旧档在初遇时就置了 phone。见过她、买过单曲都不代表已经修好电脑。
    if(g.phone)g.day3=1;
    g.phone=g.shop7=(state.story?.done?.g5||g.shop7||g.order5||g.own.seven)?1:0;
    // 已经重开张或拿到唱片的旧存档，补回礼物，不重播剧情、不覆盖已有电脑。
    const f=state.story?.flags;
    if((!g.intro||!state.life?.pc)&&(g.intro||g.own.legend||g.own.seven||g.phone||g.day3||g.shop7||
        (f?.reopen&&f.arcStep!=='reopen')))markGift(g);
    return g;
  }
  function owned(){ var g=G(),a=[]; for(var k in g.own) if(g.own[k]&&DISCS[k]) a.push(k); return a; }
  function allow(){ var a=[],o=owned(); for(var i=0;i<o.length;i++) a=a.concat(DISCS[o[i]].tracks); return a; }
  function sync(){
    const g=G();
    const finished=state.journal?.completed;
    WCAudio.setShopTrack(g.intro?g.bgm:null,!!finished?.night,!!finished?.encore);
    window.MusicPlayer?.setAllow(allow(),!!g.intro);
  }
  function receiveGift(){
    markGift(G());
    sync();
  }
  function chooseMusic(key){
    const g=G();
    if(!window.__inGame||!g.intro)return;
    WCAudio.setShopTrack(key);
    g.bgm=WCAudio.shopTrack;
    save();
  }
  function buy(id){
    var d=DISCS[id]; if(!d) return;
    if(window.WCRhythm?.active)d={...d,price:WCRhythmLife.discPrices[id]};
    var g=G(); if(g.own[id]){ toast('这张碟你已经有了'); return; }
    if(!g.intro||!g.phone)return;
    var cash=state.cash||0;
    if(cash<d.price){ toast('钱不够，还差 ¥'+(d.price-cash)); return; }
    WCEconomy.post(state,-d.price);g.own[id]=1;
    if(id==='legend'){ g.boughtLegend=1; g.orderDay=(state.day||1)+2; }
    try{renderAll();}catch(e){} try{save();}catch(e){} sync();
    toast('「'+d.name+'」已收入留声机');
  }

  /* ---- 弹窗：统一用游戏自带的 modal 风格 ---- */
  function discCard(d,ownedFlag){
    return '<div class="rowbox" style="margin:10px 0;padding:10px 12px;border:1px solid #f0cdd6;border-radius:12px;background:#fffafd">'
      + '<div style="font-weight:700;color:#9c2358">'+d.name+'</div>'
      + '<div style="font-size:11.5px;color:#794764;margin:4px 0 6px;line-height:1.6">'+d.desc+'</div>'
      + '<div style="display:flex;justify-content:space-between;align-items:center">'
      +   '<b style="color:#9c2358">¥'+d.price+'</b>'
      +   (ownedFlag?'<span style="font-size:11px;color:#8fb98f">已拥有</span>':'')
      + '</div></div>';
  }

  function askForRecord(id){
    const original=DISCS[id];
    const g=G();
    if(!original||!g.intro||!g.phone||g.own[id])return;
    const soft=window.WCRhythm?.active;
    const disc=soft?{...original,price:WCRhythmLife.discPrices[id]}:original;
    const cash=state.cash||0;
    const body=id==='legend'?(soft?'「还是那张，封套也在。要的话我给你送去。」':'「还是那张，一千五。要的话我给你送去。」'):
      '「契约写在封套背面了。……就是价签。」';
    modal('某菇的电话',body+discCard(disc,false)+
      '手头现金 '+money(cash)+(cash<disc.price?'，还差 '+money(disc.price-cash):''),()=>buy(id));
    const yes=document.getElementById('mYes');
    yes.textContent='买下唱片';yes.disabled=cash<disc.price;
    document.getElementById('mNo').textContent='再想想';
  }

  function makeSevenJob(day){
    const j=buildStoryJob({...SEVEN_STORY,day});
    return {...j,id:'GR5',dueDay:null,deadline:1,startOnAccept:true};
  }

  /* ---- 刘警官的第一单：修她家里的旧电脑（重开张后四五天） ----
     只赚五十块，但她在最后一句里给所里的三台老机器留了话。 */
  function makePoliceFixJob(day){
    return {
      id:'PL1', client:'刘警官', cat:'办公机', tier:0,
      name:'维修单 · 刘警官家的旧电脑（开机五分钟）',
      sw:'能开机就行', swList:'能开机就行', level:'m',
      target:{ts:0,cs:0,ram:8}, newOnly:false, tight:false, ultra:false, gpuPref:null,
      partBudget:80, labor:50, atCost:true,
      extra:['开机一次要等五分钟','五十元工钱，配件另算'],
      repair:{fault:'disk', clues:[
        '开机要五分钟，进了系统还得再等一会儿',
        '硬盘灯一直亮着不灭，机器像在喘气',
        '机箱是老式铁壳的，里面还是一块 3.5 寸机械盘'
      ]},
      status:'open', deadline:3, dueDay:null, startOnAccept:true, bornDay:day||1,
      hideScore:true, minMhz:0, bornAt:day
    };
  }

  /* ---- 派出所的三台办公机：接了她那台旧电脑之后才有的后续 ----
     和随机批量单同一种：接了就每天装 3~5 台，装完一起结。 */
  function makePoliceBulkJob(day){
    var unitCost=1200;
    var qty=3;
    return {
      id:'PL2', cat:'办公机', tier:0, baseCost:unitCost,
      name:'批量单 · 派出所的三台办公机',
      client:'刘警官', clientRole:'派出所', sw:'Office', swList:'Office', level:'m',
      target:{ts:0,cs:0,ram:8}, newOnly:false, tight:false, ultra:false, gpuPref:null,
      extra:['所里的老机器一起换，一次三台','配件按成本结算，每台手工费 ¥100'],
      status:'open', deadline:null, dueDay:null, bornDay:day,
      hideScore:true, minMhz:0, assembly:true, grade:'low',
      ...WCEconomy.bulkTerms(unitCost,qty,true)
    };
  }

  function addJob(j){
    if(state.jobs.some(x=>x.id===j.id))return false;
    state.jobs.push(j);
    state.dayTotal=(state.dayTotal||0)+1;
    receiveStoryOrders();
    return true;
  }

  /* 只有整段对白结束后才发单。重新读档、返回和连点不会再加一份。 */
  function finishVisit(id){
    const g=G();
    if(id==='legendOffer'){
      g.day3=1;
    }else if(id==='police1'){
      g.policeJob=1;g.policeFixId='PL1';
      addJob(makePoliceFixJob(state.day));
      renderAll();
      toast('刘警官把电脑留在店里了，维修单已放进工单列表');
    }else if(id==='policeBulk'){
      g.policeBulk=1;
      addJob(makePoliceBulkJob(state.day));
      renderAll();
      toast('新批量单 · 派出所的三台办公机');
    }
  }
  function onDay(day){
    const flags=state.story.flags;
    if(!flags.reopen||!flags.reopenDay)return;
    const g=G(),n=gday();
    if(n>=3&&!g.day3&&!g.own.legend&&!g.phone)queueVisit('legendOffer');
    else if(n>=4&&flags.policeDone&&!g.policeJob&&!g.policeBulkDay&&!g.policeBulk)
      queueVisit('police1');
    if(g.policeBulkDay&&!g.policeBulk&&day>=g.policeBulkDay)queueVisit('policeBulk');
    if(n>=6&&!g.order5&&!state.story.done.g5&&!state.jobs.some(j=>j.id==='GR5'))addJob(makeSevenJob(day));
  }
  function onDelivered(job){
    if(job.id==='PL1'&&!G().policeBulkDay)G().policeBulkDay=state.day+2;
    if(job.storyId==='g5'){
      const g=G();g.order5=g.shop7=g.phone=1;
    }
  }

  function addShelf(body){
    if(!body)return;
    const g=G();
    if(!g.intro)return;
    const shelf=document.createElement('div');
    shelf.className='disc-shelf';
    let html='';
    if(g.own.legend)html+=discCard(DISCS.legend,true);
    else if(g.phone)html+='<button class="mini" data-gramo="legend">联系某菇 · 传奇碟片 · ¥1,500</button>';
    if(g.own.seven)html+=discCard(DISCS.seven,true);
    else if(g.shop7)html+='<button class="mini" data-gramo="seven">7co 典藏集 · ¥2,200</button>';
    // 唱片和联系方式只在玩家亲自遇到之后出现。
    shelf.innerHTML='<b>留声机 · 唱片</b>'+(html||'<p>唱片架还空着，先听听店内配乐吧。</p>');
    body.appendChild(shelf);
    shelf.querySelectorAll('[data-gramo]').forEach(button=>{
      button.onclick=()=>{
        window.MusicPlayer?.close();
        askForRecord(button.dataset.gramo);
      };
    });
  }

  window.__GRAMO={G,allow,owned,buy,askForRecord,sync,DISCS,onDay,finishVisit,onDelivered,addShelf,receiveGift,chooseMusic};

})();

/* 自动检查可能在启动、恢复网络或选存档时返回。只有空闲的标题页允许切换版本。 */
function canAutoUpdate(){
  return !window.__inGame && !document.querySelector('.mask.on,#setSheet,#diffPick,#storyPop,#plotEvent,#chatPop');
}

/* 启动页的更新说明只响应点击。进店和读档共用同一个确认框，定时弹出会覆盖它的回调。 */
(function bindReleaseNotes(){
  const badge=document.getElementById('runModeBadge');
  if(!badge)return;
  const BUILD_NOTES={
    '01470':['42 首乐曲重写旋律、和声和节奏。试试《心跳漏两拍》《六点，隔窗见》和《十七路，不散场》。选曲时能看到曲目难度、拍号和 BPM。','旺财档保留原落点。墨桀加上甩，某菇加定时松手，486 加跨轨滑。操作见节奏设置。旧谱成绩保留，后三档重新记分。','第 6、8、18 话换上新故事。茶水狐在街角闯了祸，惠晴的马戏团却有了转机。新收录两张纪念照。老玩家可在「回忆」按顺序补看，原来的三篇移到街坊番外。'],
    '01469':['节奏物语的 42 首曲子重新配器和混音。听听《糖人的第四面》的二胡、《六点的玻璃》的萨克斯，还有《十七路进站》的电吉他。','给前奏、间奏和尾奏添了不同的乐器应答。四档谱面和判定不变，原有成绩、解锁和存档都保留。'],
    '01468':['《开门之前》有了自己的钢琴开场和尾奏。连同《店门口的风》《猫压着我手机了》和 34 首委托曲，共改编 37 首。','曲目页的「随机一首」会在当前筛选里轮一遍再重复，切换演奏难度不重置。','旺财档的按法和成绩不变。34 首委托曲的另三档跟随新编曲调整，原来的成绩标为「旧谱」。'],
    '01467':['节奏物语新增 34 首原创曲和 136 张谱面，42 话各有一首曲子。已通关的章节直接解锁对应整曲。','曲目页点封面试听，点曲名进入演奏。可以按曲目难度筛选，也可以随机挑一首。','倒数、判定和长按跟随每首曲子的节拍。换曲前的成绩保留为旧曲记录。'],
    '01466':['修复尚未完成手办合影时街坊番外打不开的问题。','设置中可将游戏动效设为始终开启。显卡加速不可用时，动态立绘会切换到软件绘制。'],
    '01465':['旺财的剧情头像露出双耳，保留每句对白对应的神态。'],
    '01464':['某菇和神秘人的 60 句对白换成日语配音，台词仍然显示中文。','手办铺、街坊番外和短片《再来两遍》同步更新，可以在「回忆」中重温。'],
    '01463':['四档恢复原有菱形标记，曲名旁单独标注整首歌的难度。','同一首歌在剧情和自由演奏里共用评级。谱面、判定和成绩保持不变。'],
    '01462':['每段谱面都有独立等级，选曲和结算都能看到。','旺财档不变。墨桀、某菇、486 重新编谱，过关要接住 50%、65%、80% 的音符，新旧成绩分开保存。','三首较安静的歌加入演奏专用打击乐。','修好电脑后某菇才留下电话。初遇的三句暂用字幕。'],
    '01461':['「节奏物语」新增 524 句配音。','送走陈默，陪旺财记下开店第一笔账。想重看第一晚，进「回忆」找第一话《卷帘门又开了》。','第二话接回旺财买二手显卡的经历。旧存档可在「回忆」里重看《六百二的显卡》。','「不是阿妈」新增坐姿，前后爪跟随脸部左右分色。坐姿和四足形态都能舔爪，不用重复购买。','某菇「夜曲」调整了手腕和袖口，连续切换动作时会先收手。'],
    '01460':['「拍短片」过场切到后台会暂停，回到游戏后接着放。播放中退出游戏，再进时会从短片开头重播。','在「回忆」中标出了微信联系人。看过开业第一晚后，可以在第一话《卷帘门又开了》里找到零元购剧情。'],
    '01459':['「回忆」新增故事连读。按原来的选择，连着看已完成的话数，来信和小店手记也穿插在里面。','旧存档能按顺序补看漏掉的小店手记。接回开店第一晚，补上半张传单、周姨的微信和街口那串钥匙的后续。'],
    '01458':['节奏物语每话先读故事，再选难度演奏。陈默的微信提示音和聊天过场回来了。','小店手记随主线依次播放，读到一半也能续上。旧存档可以在回忆里按顺序补看。','节奏物语的手办铺上架旺财和不是阿妈，不是阿妈有站姿和四足两种造型。收齐两只能同框，还有两篇合影番外。'],
    '01457':['软核故事续到第 42 话。回忆里新增九篇街坊番外，已经读过对应章节的存档直接解锁。'],
    '01456':['开始新游戏时选「软核模式」，直接看剧情、玩音游，无需装机。已有节奏存档可在标题页点「继续物语」。','新增生活页，买过的车和住处可以自由更换。两种模式的生活里都能买到红拖拉机。'],
    '01455':['标题页加入「节奏物语」。用 8 首曲子、4 档谱面完成委托，打得越准报酬越高。','剧情、照片、唱片与手办跟着委托解锁。节奏进度单独保存，原来的经营存档照常使用。'],
    '01454':['剧情工单自动接取并在单据页高亮，维修单可直接查看故障线索。','CPU、主板和散热器能按插槽筛选了，新增 sTR5 散热与小机箱下压风冷。','修正部分报价、商品图和套条、硬盘位、旧机拆件的判断。'],
    '01453':['陈默带旧机回来，只要加一张能流畅玩《英雄联盟》的独显。','软件库分开列出《英雄联盟》和《CS2》。当前工单用到的档位会标出「本单」。','多项用途分别查档，各项要求取最高值。'],
    '01452':['某菇《只招待两位》的结尾加入了短片《再来两遍》。','读过这封信后，打开「记录 → 人物」就能找某菇重看。旧存档也可以。','工单写明使用档位，软件库只列需求，配件自己挑。'],
    '01451':['客人按实际用途提需求，交机也按用途试机。','新剧情单的配件按成本收，只赚手工费。普通单的差价和工费也收窄了一些。','底栏商店按产品线筛选，旗舰单和性价比单会标出指定档位。','对白换成了整张樱花信纸，轻触「回看」可重读上一句。'],
    '01450':['自由装机也有俯视特写了。每装一件，工作台就跟着变。轻触可以收起特写。','某菇的手办铺上新了「夜曲」。收藏后有 12 个动作和一段小演出。试着碰一下她的耳机。'],
    '01449':['《盒子里的墨桀》有配音了。认识某菇后，从「生活」去她的手办铺。','看过开盒剧情的，可以点「记录 → 人物 → 某菇」重温。'],
    '01448':['点「记录 → 人物」，看看谁给你留了信。接下委托可以跨天做，重温故事不重复花钱。','剧情里的「看图」会收起花框，轻触回到原句。手账里的照片可以设成店内电脑桌面。','认识某菇后，去「生活」看看她带来的盒子。买下喜欢的墨桀手办，收下某菇写的收藏卡。把手办摆到店内电脑桌面，轻触就能和她互动。'],
    '01447':['重开后，点「记录」看成长簿和街坊回访。原来的交机明细留在「工单」里。','重开第 4 天起，工单里会有街坊来信。等你有空再接，不催单。','老顾客会带着你亲手配的电脑回来。每周有两个小目标，做完盖章，不做也没关系。'],
    '01446':['四档难度重新调过了，客户会按在售配件给预算。先接哪一单，由你来挑。','没有接的询价不扣钱。点「生活」看下次账单，现金紧张时可接维修单周转。','原有配件的新旧售价都保留。'],
    '01445':['工作台和仓库同步更新。装拆遇到限制时，会提示下一步该做什么。','微信来信时手机会亮屏响一声，轻触就能查看。','旺财多了两种表情，递奶茶时换了新配音。精简了 B 站和唱片架的提示。'],
    '01444':['陈默和旺财拍第一条装机视频时的五句对白都配好音了。','交机并发过视频后，点「电脑」→「B站」→「回看拍摄剧情」就能重听。回看不消耗素材。','发视频会显示播放量。更新勤、口碑好，更容易涨粉，偶尔还能上推荐。第二天开店时也可能收到新关注。','游戏里超过一周没更新视频，偶尔有人取关。关掉游戏不计时。'],
    '01443':['收到爸爸的留声机后，点底栏「留声机」就能换六首店内配乐。原有唱片和存档保留。','给陈默换完显卡，可以跟他一起拍第一条视频。以后点「电脑」里的「B站」就能再拍。','剧情和微信旁白只显示文字。爸爸亲自念了纸条，落款不念。','不是阿妈送奶茶时的三句台词都有了配音。','移除顶部动效开关。短片随时可以点右上角跳过。'],
    '01442':['新手引导中，确认购买后会直接高亮刚买到的配件。','安装特写会显示配件型号，轻触即可继续。关闭动效可直接进入下一步。'],
    '01441':['开业到陈默换卡交机的剧情、微信、工单和新手引导加入配音。','自动阅读会等这一句说完。点「上一句」可以重听，在声音设置里可以调整语音音量。'],
    '01440':['开业那天，墨桀问起饭钱时，旺财多回了一句。'],
    '01439':['旺财记东西时会一直举着本子。修好了耳尖缺角、工具箱和鞋边冒黑块的问题。','难度选择页的最后一项改名为「486难度」，玩法和数值保持不变。'],
    '01438':['剧情和微信右上角新增「自动阅读」。轻触画面就能暂停，遇到选择或接单会自动停下。','猫咖老板「不是阿妈」换上黑白猫头像，新增递奶茶、抱臂聊天和小橘压手机三张立绘。','新增六首配乐。营业时听《店门口的风》，不是阿妈来访时听《猫压着我手机了》。','装机时只保留内存、显卡、机箱和开机声。买配件、聊天和翻页都安静了。音乐、音效、引导语音可分别试听和调整。','报案时补回店门口的插画和旺财含泪接电话、查看监控的动作。重开张时能收到爸爸寄来的留声机，旧存档保留唱片。'],
    '01437':['重写剧情和委托对白，放大竖屏角色，补上刘警官的立绘。点樱花框左下角的「上一句」就能回看。','开业当晚店里失窃，次日报警。重开当天只给陈默换显卡，交机后有取机剧情，次日开放自由接单。','修复快速读档点不动、切回游戏立绘消失、引导遮挡、还款漏播和维修误判。重开张后可遇到刘警官和某菇的委托。'],
    '01436':['修复第一天接单后商店被粉色幕布挡住的问题，剧情结束就能买主板','统一横竖屏引导，降低立绘渲染开销'],
    '01435':['客户端首次启动下载资源，后续更新复用已校验的文件','统一樱花粉界面，提高读档和操作按钮对比度'],
    '01434':['修复安卓启动卡在店门口的问题，图片和立绘按需加载，弱网可重试'],
    '01433':['批量单每天自动推进，跨天保留维修记录和工作台进度','修复内存套条重复拆装、读档和重新开张时的存档问题，避免游戏中自动刷新'],
    '01432':['不是阿妈头像（用户给的图，256×256 webp）'],
    '01431':['剧情开场前先盖幕布：第2天换天/加载、单场破案/刘警官/重开张都不再先闪一帧游戏底页'],
    '01430':['剧情/幕布期间藏掉右下角「在线 01425」运行角标，不再漏出游戏底页'],
    '01429':['调试面板加「完成新手引导（测试）」按钮：跳过教程、拼好陈默旧机、跳到第2天'],
    '01428':['剧情之间补衔接旁白：报警后、三天后破案、当天下午敲门、关店半个月、重开张后收拾旧机'],
    '01427':['破案后续加旁白润色：敲门、刘警官押人上门、案子有说法'],
    '01426':['零元购剧情链里不再弹「第 X 天 · 今日 N 单，挑一单开工」那个小框'],
    '01425':['被抢到重开张之前的剧情背景换成「被洗劫过的店」；旺财有头像了（与主角共用）'],
    '01424':['刘警官头像接进剧情（用户确认的生成图，256×256 webp，方形裁切不压扁）'],
    '01423':['工单页剧情卡用上特殊 NPC 头像（陈默/周芹/墨桀/我），没图的才退回文字色块'],
    '01422':['零元购→刘警官→破案→重开张→加显卡 连成一条剧情链：中间不回到游戏页，幕布盖住底页'],
    '01421':['第 2 天工单页不再显示陈默「加张卡」那张旧剧情卡（抢劫前和停业期都不显示）'],
    '01420':['第 2 天未抢之前也不播「陈默到店」：重进游戏时不会再先放一段 CG 再跳零元购'],
    '01419':['第 2 天先走零元购：墨桀的二手课不抢在前面，工单也不先派（不再一进来就 3 单）'],
    '01418':['陈默的第二单从 4K 剪辑改成《英雄联盟》加显卡：ts 2400 / cs 2000 / 8G，预算 550，旧机加张卡就行'],
    '01417':['猫咖老板（淘宝货源）第一场也改成整屏剧情；临时剧情用唯一 key，避免和别的场次互相覆盖'],
    '01416':['破案（不是阿妈/刘警官/收名片）和半个月后重开张也改成整屏剧情，一直连到重开张接加显卡'],
    '01415':['零元购/刘警官改成开场那种整屏剧情（有 CG、对白、轻触继续），不再弹在游戏底图上'],
    '01414':['先马 趣造2 商店略缩图补上（用户图，256×256 webp）——7 个缺图的机箱全部补齐'],
    '01413':['爱国者 星璨 岚商店略缩图补上（用户紫色背景图，裁掉免责声明，256×256）'],
    '01412':['鱼巢 S5MAX 商店略缩图补上（用户图，256×256 webp）'],
    '01411':['利民 A70 商店略缩图补上（用户图裁掉 logo/型号字，256×256 webp）'],
    '01410':['全部部件略缩图从 96×96 提到 256×256（webp），商店/工作台/图鉴都更清楚',
             '用户提供的机箱源图统一按 70% 内容留白重做'],
    '01409':['九尾狐 T13 海景房商店略缩图补上（用户白底图裁机箱，96×96 webp）'],
    '01408':['九尾狐 U1 商店略缩图补上：从用户参数图里裁出机箱（去 logo/参数表），96×96 webp'],
    '01407':['鑫谷 拉克斯商店略缩图换成用户给的白底图（青色风扇，96×96 webp）'],
    '01406':['硕一 鲲鹏 CH9L 商店略缩图补上（用户给的白底图，96×96 webp，70% 内容留白）'],
    '01405':['被抢停业期间不播「陈默到店」那场戏，避免和刘警官的弹窗叠在一起',
             '刘警官弹窗藏掉多余的「取消」，剧情层没收完就先等一收'],
    '01404':['引导最后一步「打烊」弹 2.6 秒就收：连点击锁一起消失，直接进自由模式'],
    '01403':['交付后引导又从头走一遍：步骤完成改回按「按过的记录」判断（交付后 build 会清空）',
             '买错/装错的拦截放在记录写入那一刻：不是点名的那件，不记 bought/parts'],
    '01402':['引导买件/装件按型号核对：买错 4G 内存不会再被当成 8G 那步完成',
             '购买确认里再拦一次：引导步骤没点名的那件，不扣钱也不入库',
             '装机检查把工单目标内存也算进去，4G 顶 8G 会亮红叉'],
    '01401':['被抢之后到重开张之前不再派单：陈默加显卡的第 2 天剧情单不会再顶掉刘警官看现场',
             '报警当天刘警官就来；旧存档里遗留的剧情单在进店时清掉'],
    '01400':['打烊步骤真正解锁：除了点击锁，滚动守卫里还有第二道拦截，这次一起放行'],
    '01399':['超频三 青鸟四高度改成真实的 57mm（下压），不再写 125mm',
             '工作台槽位改 minmax(0,1fr)：长型号名不会把右边那列顶出屏幕',
             '打烊那一步不再锁点击，单做完可以先看别的地方'],
    '01398':['手机上的电脑桌面图标改成两列（5×2），最后一个图标不再被任务栏切掉'],
    '01397':['卷帘门（零元购）弹窗的配图限高 38vh，按钮不会再被顶到屏幕外'],
    '01396':['修回来：引导装件/涂硅脂的全屏展示恢复；装电源和 SATA 盘时弹的是机箱内景，不再是主板照片'],
    '01395':['新手引导期间不再弹全屏装机照片（装件、涂硅脂都不弹），装完直接回工作台继续下一步'],
    '01394':['装电源 / SATA 硬盘时不再盖主板照片，工作台停在机箱视图（M.2 还是主板图）',
             'ITX 整机图明确按「有没有装独显」切换，不看 CPU 有没有核显'],
    '01393':['ITX 整机图分两张：核显单（没装显卡）用无显卡实拍，装了独显用带显卡那张'],
    '01392':['ITX 机箱图换成用户给的核显实拍（切掉左上角水印），纯 ITX 机箱的工作台图更新'],
    '01391':['修工作台机箱图：只有纯 ITX 机箱才用 ITX 套图；九尾狐 U1 这类 MATX/ITX 兼用的便宜箱子，',
             '显示的是便宜档机箱内景，不再是那个迷你 ITX 箱'],
    '01390':['青鸟四缩略图四周补 15% 白边（内容占 70%）：和其他配件缩略图一样大，不再顶满格子'],
    '01389':['超频三 青鸟四的商店缩略图换成用户给的官方渲染图（蓝灯下吹，PCCOOLER 标）'],
    '01388':['超频三 青鸟四换回真实产品图（蓝灯下吹 127mm），之前误配成利民的黑色单塔',
             '新手引导那张线性步骤表就此固定，除用户明确要求外不再改动'],
    '01387':['引导「滚到屏幕中间」从瞬移改成逐帧平滑滚动：easeInOutCubic，420~760ms，',
             '光圈每帧贴着目标走；时间曲线驱动，120Hz 屏就是 120 帧，60Hz 屏自动 60 帧'],
    '01386':['买件/装件步也改成「目标出安全区才居中」：真机商品卡比无头浏览器高，',
             '「装上」压在引导卡下面时现在会把整张卡滚上来，不会再让你点一个看不见的按钮'],
    '01385':['新手引导改成一张写死的线性步骤表：按表一步步走，不再每步探测 DOM / 猜滚动',
             '买件一律列表回顶、装件只在需要时居中一次；去掉自己算滚动容器的逻辑，「滚反」从根上没了',
             '引导期收起新手任务条和商店筛选，第一件货必然落在页眉下面，不会被底部卡片压住',
             '散热器固定型号先验兼容性：65W 下压不再钉给要 71W 的 i5-4590',
             '仓库里刚买的那件置顶，不会指到开局存货里的另一件'],
    '01384':['引导定位改成交给浏览器 scrollIntoView：不再自己猜滚动容器，方向不会再反'],
    '01383':['引导定位改成按目标当前位置算差值：该往上滚就往上，方向不会再反'],
    '01382':['只有一件货时目标仍然会被定位到（瞬移，不做滑动动画）'],
    '01381':['引导换页时把列表拉回顶部：筛到只剩一件时不会再继承上一页的滚动位置'],
    '01380':['开局：欢迎卡在加载页底下就摆好，揭幕时和店铺一起出现，不再晚一步弹出来'],
    '01379':['货架只剩一件时不做滚动动画，引导直接扣框'],
    '01378':['引导用的配件固定成具体型号（i5-4590 / H81M-K / DDR3 8G…），货架只显示这一件，不会再点错'],
    '01377':['引导卡弹出后重新量一次目标位置：被卡片压住的「装上」会自动滚上来'],
    '01376':['引导卡被收掉时点击锁跟着松开：不会再出现「屏幕上没提示、点什么都弹先跟着旺财走」',
             '引导目标一时量不到时不再永久消失，会自己回来；引导出现得更快'],
    '01375':['引导卡不再挡住列表末尾：被高亮的「装上/买下」能滚到卡片上面来'],
    '01374':['修「检查更新」把自己往旧版本退的 bug：只认比现在新，不再回退'],
    '01373':['重开张当作第 1 天：墨桀、章节、还债、卖碟、某菇、刘警官全按「重开第 N 天」算',
             '页眉、每日开场、提示条统一显示「重开第 N 天」，不再出现两个天数'],
    '01372':['被抢之后不再空转半个月：案子一结，日历直接跳到重开张那天',
             '跳过的第 5~16 天剧情单不会丢，重开张之后按原顺序一天一场补上',
             '陈默加显卡挪到重开张当天（原来第 13 天，店还没开就先来了）'],
    '01371':['刘警官的私单：重开张后第 20 天傍晚上门，修她家那台旧电脑（只收五十）',
             '修好两天后，派出所三台办公机的批量单会来电话'],
    '01370':['工作站的 128G 内存配得出来了：套条按两槽、容量×2 算',
             '128G 工作站以前是无解单（既给不出预算，也装不出来）'],
    '01369':['顶配单和工作机的预算改成按「最低可行成本」算',
             '以前 4K 顶配单保底 66000、双卡工作站按参考机报价，一张白赚两三万'],
    '01368':['某菇那单件费 900→350：维修单只换一颗 CPU，不是整机','整机单件费余量 45%→20%，跟普通单对齐'],
    '01367':['某菇那单人工费降到 300（原来 600，比别的维修单高一倍）'],
    '01366':['检测卡接进维修单：买过卡就能在单子上插卡看跑码',
             '电脑桌面加了「故障码纸条」：完整的 POST 代码表',
             '某菇的单子改成维修单：七八年前的客户机，CPU 烧了',
             '8/9 代平台（1151）补齐散热器兼容，以前配不到散热'],
    '01365':['七段码加字间距、减辉光，更好认'],
    '01364':['检测卡代码改为 SVG 七段码动态绘制'],
    '01363':['检测卡改成真实照片显示'],
    '01362':['散热故障不靠检测卡（听风扇/看温度）'],
    '01361':['电源故障=检测卡不亮'],
    '01360':['新增故障检测卡：店铺发展买（80），维修单可看跑码'],
    '01359':['某菇改为男性'],
    '01358':['某菇改成台式机、CPU坏'],
    '01357':['7co 追的年头改为五六年'],
    '01356':['7co剧情改到第21天：某菇的笔记本数据抢救'],
    '01355':['卖碟剧情改成幽默对话'],
    '01354':['神秘人卖碟改第18天，买/不买都留名片'],
    '01353':['衔接剧情改成打游戏卡顿'],
    '01352':['爸爸的电脑→旺财升级显卡之间加了衔接剧情'],
    '01351':['陈默加显卡不再做二选一，放开了自己配'],
    '01350':['新增旺财自己淘1060 3G踩坑剧情（爸爸包裹之后、陈默之前）'],
    '01349':['收下爸爸包裹后等2秒再弹陈默微信'],
    '01348':['加显卡时间回到第16天，与重开张/爸爸包裹串联播放'],
    '01347':['陈默加显卡改到重开张第二天；买全新/二手踩坑两条剧情落实'],
    '01346':['爸爸改成老顽童口吻'],
    '01345':['爸爸字条改为「留着店里办公用，账记明白」'],
    '01344':['批量单不设交期'],
    '01343':['批量单：变成多天进度（每天3~5台，显示进度），出现概率随口碑最高10%'],
    '01342':['批量单改为单位出件费，赚采买差价+人工'],
    '01341':['新增批量单（6~10台，客户供件，只赚人工），需要口碑≥4.2且粉丝≥3000'],
    '01340':['B站只增加单量，不产生现金收入'],
    '01339':['被动收入上调：师傅每天900/人，B站按粉丝3%结算'],
    '01338':['新增被动收入：B站广告（粉丝≥5000）、长期雇师傅（每人3万，每天自动装一台）'],
    '01337':['盘下店铺价格改为100万'],
    '01336':['店铺发展里可以50万盘下这家店（之后不用交房租）'],
    '01335':['月支出按难度：水电全交，房租只有中/困难，困难房租15000+税2000'],
    '01334':['重开张按难度分四段文案；房租水电回到5000/1000'],
    '01333':['刘警官台词删掉「一年总得有这么几回」'],
    '01332':['报警后警察第2天到场，不再是当场来'],
    '01331':['不是阿妈台词精简到一句「你打算怎么着」'],
    '01330':['不是阿妈不再提警局，保持神秘'],
    '01329':['删掉不是阿妈那句自夸的台词'],
    '01328':['不是阿妈设定为黑白两道都有关系'],
    '01327':['不是阿妈语气改为中立慵懒乐子人'],
    '01326':['第4天对话改成美丽国设定，选项润色并去掉心理活动'],
    '01325':['难度选项改成旺财陈述现状（不是直白的四选一）'],
    '01324':['第4天改成与不是阿妈的对话，难度在对话里选'],
    '01323':['破案时间修正到第4天；难度决定刘警官的台词'],
    '01322':['难度改到第4天刘警官来电时选（四选一，分支台词按剧本）'],
    '01321':['每箱坏件改为正态分布（均值7，标差2.2，4~14件）'],
    '01320':['货源人定名「不是阿妈」，他只给联系方式不参与买卖'],
    '01319':['周货改为隔壁猫咖老板的渠道；每箱坏件 4~14 件（少则常见）'],
    '01318':['利润率回调到温和区间（小单18~30%，旗舰6~10%）；坏件率12%'],
    '01317':['预算越高利润率越低（小单14~24%，大单2~5%）；人工费率同样递减'],
    '01316':['经济收紧：预算按最低成本定（6~16%余量）、房租15000+水电3000、二手坏件18%、退单/返工要赔钱'],
    '01315':['修复旗舰单生成时崩溃（pref 常量赋值）'],
    '01314':['重开张后天数显示为「重开第 N 天」'],
    '01313':['电脑页改成显示器画面（外壳+屏幕+扫描线）'],
    '01312':['新增电脑桌面页：工单/商店/仓库/软件库/生活/存档/发展/B站/设置'],
    '01311':['交付时显示客户评价；维修单修好=完美，换低档件=不合格'],
    '01310':['单量增长放慢；超出5单只记数字；口碑分完美/基本/不合格三档'],
    '01309':['单量随口碑/粉丝增长（前期少）；每天最多自己做 5 台；B站拍视频涨粉；贷款改年化5%'],
    '01308':['开始新游戏先选难度：旺财/墨桀/某菇/486'],
    '01307':['爸爸那台机器改为工作电脑（上网接单），不进仓库'],
    '01306':['爸爸寄留声机挪到重开张之后'],
    '01305':['神秘人卖碟挪到第 20 天后；加刘警官第一单（占位）'],
    '01304':['第 1 天不许卖货，旺财会拦着（这批是给顾客装机的）'],
    '01303':['零元购恢复为第 1 天夜里（设计如此：开局赚不到钱）'],
    '01302':['零元购推迟到第 4 天（首单做完之后），开局货能用上'],
    '01301':['开局补 DDR5 平台；重开张接陈默加显卡剧情与二手/全新引导'],
    '01300':['开局库存走中段价位，内存按套条进货'],
    '01299':['开局这批货算旺财自己进的（按进价记成本）'],
    '01298':['开局库存改为每类十来件（共 80 余件）'],
    '01297':['零元购 CG 换成自家店门口实景夜戏'],
    '01296':['开局仓库送一批新货；新增零元购→报警→刘警官→半月重开张剧情'],
    '01295':['剧情卡只认按钮，防止手滑闪页'],
    '01294':['切到后台自动暂停音乐，回来继续'],
    '01293':['开场全程用加载页当背景；游戏页面延后到接单后再显示'],
    '01292':['加载页盖到留声机第一页出现，不留空隙'],
    '01291':['加载页只在切场时出现；剧情画面底图统一用店门口那张'],
    '01290':['加载页盖到整段开场结束；剧情卡背景改用店门口图'],
    '01289':['开始新游戏改回加载页（图+标题+进度条）再接剧情'],
    '01288':['先创建剧情 CG 再撤底图，消除中间空隙'],
    '01287':['开始新游戏后底图盖到剧情 CG 上场，不再先露游戏页面'],
    '01286':['底图停留 1.3 秒再进标题页，顺序：CG→底图→开始界面'],
    '01285':['底图改为静态元素，第一帧就有图；修复底图背景失效'],
    '01284':['启动重排：CG → 底图 → 开始界面，去掉加载页与页面锁'],
    '01283':['启动阶段不显示页面底图，避免同一张图闪两次'],
    '01282':['剧情卡期间屏蔽引导与点击锁；字体统一'],
    '01281':['留声机三页改用独立剧情卡（不再被上一幕顶掉）'],
    '01280':['剧情框内边距留够，文字不再压花边'],
    '01279':['剧情框高度砍掉三分之一（212→142）'],
    '01278':['旁白与台词统一字号（之前旁白小一号）'],
    '01277':['留声机弹窗字号 15.5px；补回漏字「打电话」'],
    '01276':['留声机弹窗字号统一到 14.5px'],
    '01275':['删除引导卡「自愈」定时器（会凭空把框弹回来）'],
    '01274':['加载页只出现一次，不再二次闪现'],
    '01273':['修复留声机中间页一闪而过'],
    '01272':['剧情字号调小到 14.5px'],
    '01271':['引导只保留一个立绘，去掉隐藏式补丁'],
    '01270':['修复引导出现时残留剧情立绘（两个旺财）'],
    '01269':['留声机弹窗按返回不再卡住；剧情文字统一字号'],
    '01268':['留声机剧情插进真正的开局流程 runBootIntro'],
    '01267':['修复留声机剧情没出现（等上一幕关掉再弹，防误触）'],
    '01266':['爸爸的旧整机改用真实零件（i3-10100/B460/8G×2/512G NVMe/750Ti/500W）'],
    '01265':['留声机剧情回归并加长（爸爸送的旧整机）；仓库新增整机栏；微信点一次一句'],
    '01264':['留声机挪到陈默剧情前+手机消息提示；微信剧情改点击推进；顶栏贴顶'],
    '01263':['剧情 CG 绝对定位铺满，彻底消除黑边'],
    '01262':['退出游戏/返回主菜单只在游戏内设置里出现'],
    '01261':['CG恢复铺满；加载页恢复背景；设置里加退出游戏/返回主菜单；返回键只在标题页生效'],
    '01260':['更新直接一步到最新版本；同一版本不再重复弹窗'],
    '01259':['APK 内开场 CG 改由原生播放器播放'],
    '01258':['修复启动动画不播放（改用 DOM 设 src，无播放键）'],
    '01257':['App 一打开就播动画（只播这一次，点一下可跳过）'],
    '01256':['开机页换成动画：旺财挥手、开箱、拿螺丝刀、指主机'],
    '01255':['标题页排版下移，标题/按钮间距更舒展'],
    '01254':['页面底色奶油覆盖彻底去掉，原图显示'],
    '01253':['页面底色的奶白覆盖降到 12%，图基本原色显示'],
    '01252':['开机加载屏改纯色底（不再用图）；页面底色奶白层 90%→45%'],
    '01251':['开头所有遮罩层全部关闭（startVeil/奶油蒙版/暗角）'],
    '01250':['开场 CG 去掉淡入与奶油蒙版；加载页背景修复'],
    '01249':['右下角标注运行模式（在线/离线副本）'],
    '01248':['加载页彻底去掉奶白遮罩层'],
    '01247':['加载页去掉半透明，文字上移到天空区'],
    '01246':['换上你扩好的 9:20 背景'],
    '01245':['撤销本地扩图，恢复原始 9:16 背景'],
    '01244':['背景扩成 9:20，手机全屏无留白'],
    '01243':['背景改挂到 html 上，彻底铺满屏幕'],
    '01242':['背景图直接内嵌，不再先旧后新地闪一下'],
    '01241':['背景换成旺财立绘版（店门口高清竖图）'],
    '01240':['重新生成的高清背景（加载页与页面底色都用它）'],
    '01239':['检查到内容不是最新时自动更新，不用手动点'],
    '01238':['页面底色彻底换成店门口那张（去掉工具桌）'],
    '01237':['启动自动校验内容版本，旧缓存会被强制刷新'],
    '01236':['设置里加了「检查更新」按钮，能看内容/壳是否最新'],
    '01235':['游戏底色换成店门口那张（原来是工具桌）'],
    '01234':['恢复「已涂硅脂 / 工作区」标签，只去掉档位标签'],
    '01233':['引导卡片：立绘不再上下跳','去掉实时模糊，滚动更丝滑','便宜机箱提亮'],
    '01232':['去掉装机照片上的档位标签','便宜机箱换成写实内部照片'],
    '01231':['剧情 CG 改成完整显示＋模糊垫底，竖屏不再硬裁'],
    '01230':['开场留声机剧情加了特写插图'],
    '01229':['「清空工作台」按钮改成浅色樱花风'],
    '01228':['开场留声机剧情改为单按钮，确认后接着走陈默的单'],
    '01227':['开局加载页换成旺财图','BGM 起播延后，开头不再卡一下'],
    '01226':['返回键改为游戏内确认框（再等等 / 退出）'],
    '01225':['更新提示和下载进度搬到游戏内，以后不用再装壳'],
    '01224':['设置页可以看内容版本和壳版本'],
    '01223':['右下角不再显示版本号','内容更新改为游戏风弹窗提示'],
    '01222':['留声机开场改成加载结束后弹出','没有碟时角落不再出现音符','标题页 BGM 自动播放'],
    '01221':['留声机系统上线（碟片解锁）','神秘人上门卖碟、可留号码改天再买','某菇的救命单与 7co 典藏集'],
    '01219':['全屏适配修复','更新下载显示体积与速度']
  };
  const mode=/^https?:/.test(location.protocol)?'在线':'离线副本';
  badge.textContent=mode+' '+APP_BUILD+' · 更新说明';
  badge.onclick=()=>{
    if(!document.body.classList.contains('title-open') || !canAutoUpdate())return;
    const notes=BUILD_NOTES[APP_BUILD] || ['已安装最新内容'];
    modal('内容更新','<div class="build-notes"><strong>旺财装机店 · '+APP_BUILD+'</strong><ul>'
      +notes.map(line=>'<li>'+line+'</li>').join('')+'</ul></div>');
    document.getElementById('mNo').style.display='none';
    document.getElementById('mYes').textContent='知道了';
  };
})();


/* ==================== 应用更新（网页实现，壳只负责装包） ====================
   · 更新检查、弹窗、进度条全在网页里，样式跟着游戏走
   · 壳通过 WCBridge 提供 shellVersion() 和 installApk(url)
   · 进度由壳回调 window.__apkProgress(pct, got, total, bps)
   ==================================================================== */
(function(){
  function shellVer(){
    try{ if(window.WCBridge&&WCBridge.shellVersion) return WCBridge.shellVersion()|0; }catch(e){}
    try{ var m=/WCShell\/(\d+)/.exec(navigator.userAgent||''); if(m) return parseInt(m[1],10)||0; }catch(e){}
    return 0;
  }
  function fmt(b){
    b=+b||0;
    if(b>=1048576) return (b/1048576).toFixed(1)+' MB';
    if(b>=1024) return Math.round(b/1024)+' KB';
    return b+' B';
  }
  function spd(bps){
    bps=+bps||0;
    if(bps>=1048576) return (bps/1048576).toFixed(1)+' MB/s';
    if(bps>=1024) return Math.round(bps/1024)+' KB/s';
    return bps? bps+' B/s':'--';
  }

  /* ---- 进度遮罩（网页自己做，样式跟游戏一致） ---- */
  var progEl=null, progBar=null, progTxt=null, progSub=null;
  function progressUI(){
    if(progEl) return;
    progEl=document.createElement('div');
    progEl.style.cssText='position:fixed;inset:0;z-index:9800;background:rgba(20,16,18,.55);display:flex;'
      +'align-items:center;justify-content:center;backdrop-filter:blur(2px)';
    progEl.innerHTML='<div style="width:min(320px,86vw);background:linear-gradient(170deg,#fffafd,#fff3f4);'
      +'border:2px solid #f2c3cc;border-radius:20px;padding:20px 18px 18px;box-shadow:0 18px 42px -14px rgba(195,75,130,.5)">'
      +'<div style="text-align:center;color:#9c2358;font-weight:700;font-size:15px">正在下载更新</div>'
      +'<div id="__apkSub" style="text-align:center;color:#794764;font-size:11.5px;margin:6px 0 12px">连接中…</div>'
      +'<div style="height:7px;border-radius:99px;background:#f6dfe3;overflow:hidden">'
      +'<div id="__apkBar" style="height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#ffc2ce,#ff8fa8);transition:width .2s"></div>'
      +'</div></div>';
    document.body.appendChild(progEl);
    progBar=progEl.querySelector('#__apkBar');
    progSub=progEl.querySelector('#__apkSub');
  }
  function hideProgress(){ if(progEl){ try{progEl.remove();}catch(e){} progEl=null; } }

  window.__apkProgress=function(p,got,total,bps){
    try{
      progressUI();
      if(progBar) progBar.style.width=Math.max(0,Math.min(100,p|0))+'%';
      if(progSub){
        if(got<0) progSub.textContent='下载完成，正在调起安装…';
        else progSub.textContent=(got&&total? fmt(got)+' / '+fmt(total)+'   '+spd(bps) : '连接中…');
      }
      if(p>=100){ setTimeout(hideProgress,1200); }
    }catch(e){}
  };
  window.__apkFailed=function(msg){
    hideProgress();
    try{ toast('更新下载失败：'+(msg||'网络问题')); }catch(e){}
  };

  /* ---- 检查 + 弹窗 ---- */
  function showUpdate(o){
    modal('发现新版本',
      '<div style="font-size:12.5px;line-height:1.9;color:#794764">'
      + '<div style="color:#9c2358;font-weight:800;font-size:14px">'+(o.name||('版本 '+o.code))+'</div>'
      + '<div style="color:#794764;font-size:11.5px;margin-top:2px">当前壳版本 '+shellVer()
      + ' → 最新 '+((o.name)||o.code)+'　更新包 '+fmt(o.size)+'</div>'
      + '<div style="color:#794764;font-size:11px;margin-top:6px">直接更新到最新版，不需要逐版本升级</div>'
      + (o.note?'<div style="margin-top:10px">'+o.note+'</div>':'')
      + '</div>', null);
    var y=document.getElementById('mYes'), n=document.getElementById('mNo');
    if(y){
      y.textContent='立即更新';
      y.onclick=function(){
        try{closeMask(document.getElementById('mask'));}catch(e){}
        progressUI();
        try{
          if(window.WCBridge&&WCBridge.installApk) WCBridge.installApk(o.url);
          else window.open(o.url,'_blank');
        }catch(e){ hideProgress(); }
      };
    }
    if(n) n.onclick=function(){ markSkip(o.code); try{closeMask(document.getElementById('mask'));}catch(e){} };
    if(n) n.textContent='以后再说';
  }

  function skipped(){ try{ return (localStorage.getItem('wc_upd_skip')|0)||0; }catch(e){ return 0; } }
  function markSkip(code){ try{ localStorage.setItem('wc_upd_skip',String(code|0)); }catch(e){} }

  /* 一次到位：直接读线上最新 version.json，装最大那个 code 的包（不做逐版本升级） */
  function fetchLatest(){
    return fetch('../apk/version.json?t='+Date.now(),{cache:'no-store'})
      .then(function(r){ return r.json(); })
      .then(function(o){
        if(!o||!o.code) return null;
        return o;                      /* version.json 永远指向最新一版 */
      });
  }

  function checkOnce(force){
    var sv=shellVer(); if(!sv) return;                 /* 不是 APK（浏览器打开）就不查 */
    fetchLatest().then(function(o){
      if(!o) return;
      if((o.code|0) <= sv) return;                     /* 已经是最新，什么都不做 */
      if(!force && (!canAutoUpdate() || (o.code|0) === skipped())) return;
      showUpdate(o);
    }).catch(function(){});
  }
  /* 标题页出来之后再查，别和开场的弹窗撞 */
  setTimeout(checkOnce,2500);

  window.__WC_UPDATE={check:function(){ checkOnce(true); },shellVer:shellVer};
  window.__WC_SHOW_UPDATE=showUpdate;
})();


/* ==================== 返回键：游戏风退出确认 ==================== */
(function(){
  var asking=false;
  function closeTopLayer(){
    try{
      const skip=document.getElementById('postSkip');
      if(skip){skip.click();return true;}
      const photo=document.getElementById('photoView');
      if(photo){photo.remove();return true;}
      const viewing=document.querySelector('#plotEvent.view-art');
      if(viewing){viewing.classList.remove('view-art');return true;}
      if(window.WCFigure?.close())return true;
      const desktop=document.getElementById('pcDesk');
      if(desktop&&!desktop.classList.contains('leaving')){
        desktop.querySelector('#pdClose').click();
        return true;
      }
      if(_benchDemoOn){document.getElementById('buildFlash').click();return true;}
      var m=document.getElementById('mask');
      if(m&&m.classList.contains('on')){
        /* 欢迎页的确认会唤醒开局流程。直接隐藏会让首单永远等在这里。
           交付后的返回等价于回到工单列表。任何购买、读档确认仍由返回键取消。 */
        if(!m.__closing && state.story?.flags?.arcStep==='videoPost'&&m.querySelector('.post-card')){
          const no=document.getElementById('mNo');
          (no.style.display==='none'?document.getElementById('mYes'):no).click();
        }else if(!m.__closing && (m.classList.contains('welcome-open')||m.classList.contains('receipt-open'))){
          document.getElementById('mYes').click();
        }else closeMask(m);
        return true;
      }
      if(document.querySelector('#smask.on')){ closeSave();return true; }
      var ss=document.getElementById('setSheet');
      if(ss){ ss.querySelector('#setOk').click();return true; }
      if(window.MusicPlayer?.state.open){MusicPlayer.close();return true;}
    }catch(e){}
    return false;
  }
  window.__WC_BACK=function(){
    if(window.WCRhythm?.closePicker())return 'closed';
    const film=document.querySelector('#plotEvent.in-film .encore-cinema');
    if(film){
      film.querySelector(film.classList.contains('paused')?'.encore-leave':'.encore-toggle').click();
      return 'closed';
    }
    const wake=document.getElementById('wxWake');
    if(wake){wake.click();return 'closed';}
    if(StoryReader.stop())return 'closed';
    /* 有弹窗/面板开着：先收掉，不退出 */
    if(closeTopLayer()) return 'closed';
    if(window.WCRhythm?.active){WCRhythm.back();return 'closed';}
    /* 只有在标题（开始）页面才弹退出确认；游戏内返回键不退出 */
    var t=document.getElementById('titleScr');
    var onTitle=!!t && !t.classList.contains('hide');
    if(!onTitle) return 'ignored';
    if(asking) return 'asking';
    asking=true;
    modal('退出游戏',
      '<div style="font-size:12.5px;line-height:1.9;color:#794764">'
      + '要关掉旺财装机店吗？<br>'
      + '<span style="color:#794764;font-size:11.5px">进度是自动存的，下次进来接着干。</span>'
      + '</div>', null);
    var y=document.getElementById('mYes'), n=document.getElementById('mNo');
    if(y){ y.textContent='退出'; y.onclick=function(){ try{ WCBridge.exitApp(); }catch(e){} }; }
    if(n){
      n.textContent='再等等';
      n.onclick=function(){ asking=false; try{closeMask(document.getElementById('mask'));}catch(e){} };
    }
    /* 用户点了空白处关掉时也要复位 */
    var t=setInterval(function(){
      var m=document.getElementById('mask');
      if(!m||!m.classList.contains('on')){ asking=false; clearInterval(t); }
    },600);
    return 'asking';
  };
})();

/* 七段数码管：纯 SVG 绘制，带辉光 */
function segSvg(code){
  const MAP={'0':'abcdef','1':'bc','2':'abged','3':'abgcd','4':'fgbc','5':'afgcd',
             '6':'afgecd','7':'abc','8':'abcdefg','9':'abcdfg','C':'adef','A':'abcefg',
             'F':'aefg','H':'bcefg','L':'def','P':'abefg','U':'bcdef','-':'g'};
  const W=64,H=110,T=8,GAP=14;
  const P={
    a:[[T,0],[W-T,0],[W-2*T,T],[2*T,T]],
    g:[[T,H/2],[W-T,H/2],[W-2*T,H/2+T],[2*T,H/2+T]],
    d:[[T,H],[W-T,H],[W-2*T,H-T],[2*T,H-T]],
    f:[[0,T],[T,2*T],[T,H/2-T],[0,H/2]],
    b:[[W,T],[W-T,2*T],[W-T,H/2-T],[W,H/2]],
    e:[[0,H/2],[T,H/2+T],[T,H-2*T],[0,H-T]],
    c:[[W,H/2],[W-T,H/2+T],[W-T,H-2*T],[W,H-T]]
  };
  const str=String(code||'').toUpperCase();
  const n=str.length||1, TW=W*n+GAP*(n-1);
  let out='';
  str.split('').forEach(function(ch,i){
    const on=MAP[ch]||'';
    Object.keys(P).forEach(function(k){
      const pts=P[k].map(function(q){return (q[0]+i*(W+GAP))+','+q[1];}).join(' ');
      const lit=on.indexOf(k)>=0;
      out+='<polygon points="'+pts+'" fill="'+(lit?'#ff629c':'#3b2039')+'" '
        +(lit?'filter="url(#glow)"':'')+' opacity="'+(lit?1:.55)+'"/>';
    });
  });
  return '<svg width="'+TW+'" height="'+H+'" viewBox="0 0 '+TW+' '+H+'">'
    +'<defs><filter id="glow"><feGaussianBlur stdDeviation="2.5" result="b"/>'
    +'<feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'
    +'<rect x="0" y="0" width="'+TW+'" height="'+H+'" rx="8" fill="#1e1420"/>'
    +out+'</svg>';
}

/* ================= 电脑桌面 =================
   点顶栏「💻 电脑」打开：壁纸 + 桌面图标 + 任务栏。
   图标都是入口，点了就开对应的窗口/面板，不复制逻辑。 */
(function(){
  const ICONS=[
    {k:'jobs',   ic:'📋', n:'工单',   act:function(){ closePcDesk(); setPanel('jobs'); }},
    {k:'shop',   ic:'🛒', n:'商店',   act:function(){ closePcDesk(); setPanel('shop'); }},
    {k:'inv',    ic:'📦', n:'仓库',   act:function(){ closePcDesk(); setPanel('inv'); }},
    {k:'soft',   ic:'💾', n:'软件库', act:function(){ closePcDesk(); setPanel('soft'); }},
    {k:'life',   ic:'🏠', n:'生活',   act:function(){ closePcDesk(); try{openLife();}catch(e){} }},
    {k:'save',   ic:'💽', n:'存档',   act:function(){ closePcDesk(); try{document.getElementById('btnSave').click();}catch(e){} }},
    {k:'dev',    ic:'🏭', n:'店铺发展', act:function(){ devWin(); }},
    {k:'post',   ic:'📝', n:'故障码纸条', act:function(){ closePcDesk(); postSheet(); }},
    {k:'bili',   ic:'<svg aria-hidden="true" width="29" height="29" viewBox="0 0 28 28" fill="none" stroke="#c63275" stroke-width="2.2" stroke-linecap="round"><path d="M8 3l4 4m8-4-4 4"/><rect x="2" y="7" width="24" height="17" rx="5"/><path d="M9.5 14v3m9-3v3"/></svg>', n:'B站',    act:function(){ closePcDesk(); try{window.__ARC.videoUI();}catch(e){} }},
    {k:'set',    ic:'⚙',  n:'设置',  act:function(){ closePcDesk(); try{openSettings();}catch(e){} }}
  ];
  let el=null;

  /* 故障码纸条：检测卡负责「看得到代码」，这张纸条负责「看得懂」。
     和维修手册一样是工具书，不算提示——代码停在哪一步，就是哪一步没过。 */
  function postSheet(){
    const rows=[
      ['--','无供电','检查电源或主板供电模块'],
      ['00','不跑码','CPU 或主板没起来'],
      ['C1 / 2A','内存不过','内存条或插槽'],
      ['25','显卡','卡在显卡初始化'],
      ['A2','硬盘','检查存储设备和数据线'],
      ['9C','系统','卡在引导阶段，检查启动项'],
      ['A0','自检通过','开机后仍有异常时，检查散热和负载']
    ].map(r=>'<tr>'
        +'<td style="padding:6px 4px;text-align:center;font-family:ui-monospace,Menlo,monospace;'
        +'font-weight:800;color:#9c2358;letter-spacing:1px;white-space:nowrap">'+r[0]+'</td>'
        +'<td style="padding:6px 4px;color:#794764;white-space:nowrap">'+r[1]+'</td>'
        +'<td style="padding:6px 4px;color:#794764;font-size:12.5px">'+r[2]+'</td>'
      +'</tr>').join('');
    modal('故障码纸条',
      '<div style="font-size:13px;line-height:1.8;color:#794764;margin-bottom:8px">'
      +'一张夹在维修手册里的便条，字迹是自己的。</div>'
      +'<table style="width:100%;border-collapse:collapse;'
      +'border-top:1px solid #f0dfe4;border-bottom:1px solid #f0dfe4">'+rows+'</table>'
      +'<div style="font-size:12px;color:#794764;line-height:1.8;margin-top:9px">'
      +'数码管不亮，先量电源；有代码就按代码找。代码停在那儿不动，就是卡在那一步。</div>',null);
    setTimeout(function(){
      const y=document.getElementById('mYes'),n=document.getElementById('mNo');
      if(y)y.textContent='收起来';
      if(n)n.style.display='none';
    },30);
  }

  function setPanel(k){
    try{
      state.panel=k;
      if(k==='shop'||k==='inv'){ /* 保持当前分类 */ }
      renderAll();
    }catch(e){}
  }

  function devWin(){
    const box=el.querySelector('.pd-win');
    if(box){
      box.innerHTML='<div class="pd-bar"><span>店铺发展</span><span class="pd-x">✕</span></div>'
        +'<div class="pd-body">'
        +WCEconomy.ledger(state)
        +'<b style="color:#9c2358">请师傅（外包）</b><br>'
        +'今天接不完的单可以交给师傅做：拿 <b>四成</b> 人工费，不用自己装。<br>'
        +'<span style="color:#794764;font-size:12px">外包单数：'+(state.overflowJobs||0)+' 单</span><br><br>'
        +'<button class="mini" id="pdHire" style="'+(state.overflowJobs?'':'opacity:.5')+'">交一单给师傅</button><br><br>'
        +'<b style="color:#9c2358">雇师傅（长期）</b><br>'
        +'<span style="color:#794764;font-size:12px">每人 ¥30,000，工位上限 '+WCEconomy.hireLimit+' 人。按目前口碑，新师傅每天可赚 '+money(WCEconomy.dailyRate(state))+'。</span><br>'
        +'<span style="color:#794764;font-size:12px">已雇 '+(state.hireN||0)+' 人 · 每天进账 '+money(WCEconomy.hiredIncome(state))+'</span> '
        +((state.hireN||0)>=WCEconomy.hireLimit?'工位已满':'<button class="mini" id="pdHireLong" style="margin-left:6px">雇一个</button>')+'<br><br>'
        +'<b style="color:#9c2358">故障检测卡</b><br>'
        + (state.hasDiagCard
            ? '<span style="color:#7a9a5a;font-size:12px">已在工具箱里。维修单可以插卡检测。</span>'
            : '<span style="color:#794764;font-size:12px">一块 POST 卡，¥80。插上能看到跑码到哪一步。</span>'
              +'<button class="mini" id="pdBuyDiag" style="margin-left:6px;'+(state.cash>=80?'':'opacity:.5')+'">买一张</button>')
        +'<br><br>'
        +'<b style="color:#9c2358">盘下这家店</b><br>'
        + (state.ownShop
            ? '<span style="color:#7a9a5a;font-size:12px">这家店是你的了，不用再交房租。</span>'
            : '<span style="color:#794764;font-size:12px">房东开价 <b>¥1,000,000</b>。买下来就不用再交房租。</span><br>'
              +'<button class="mini" id="pdBuyShop" style="margin-top:6px;'
              +((state.cash||0)>=1000000?'':'opacity:.5')+'">'
              +((state.cash||0)>=1000000?'盘下来':'钱不够')+'</button>')
        +'</div>';
      box.querySelector('.pd-x').onclick=function(){ box.style.display='none'; };
      const dg=box.querySelector('#pdBuyDiag');
      if(dg) dg.onclick=function(){
        if((state.cash||0)<80){ try{toast('钱不够');}catch(e){} return; }
        WCEconomy.post(state,-80);state.hasDiagCard=1;
        try{save();renderAll();}catch(e){}
        try{toast('检测卡到手，维修单里可以用');}catch(e){}
        try{devWin();}catch(e){}
      };
      const hl=box.querySelector('#pdHireLong');
      if(hl) hl.onclick=function(){
        if((state.hireN||0)>=WCEconomy.hireLimit)return;
        if((state.cash||0)<30000){ try{toast('钱不够');}catch(e){} return; }
        WCEconomy.post(state,-30000);
        if(state.earlyStaff==null)state.earlyStaff=state.hireN||0;
        state.hireN=(state.hireN||0)+1;
        try{ save(); renderAll(); }catch(e){}
        try{ toast('师傅来了，明天开始上工'); }catch(e){}
        try{ devWin(); }catch(e){}
      };
      const bs=box.querySelector('#pdBuyShop');
      if(bs) bs.onclick=function(){
        if(state.ownShop) return;
        if((state.cash||0)<1000000){ try{toast('钱不够，还差 '+Math.round(1000000-(state.cash||0)));}catch(e){} return; }
        WCEconomy.post(state,-1000000);
        state.ownShop=1;
        if(state.rent) state.rent.month=0;
        try{ save(); renderAll(); }catch(e){}
        try{
          modal('这家店是你的了',
            '<div style="font-size:14.5px;line-height:1.9;color:#794764">'
            +'钥匙、房本、还有柜台底下那个铁盒子，房东一样一样交给你。<br>'
            +'从此不用再交房租。<br><br>'
            +'<span style="color:#794764;font-size:12.5px">'
            +'（开店那天想着：什么时候能把这块牌子买下来。）</span></div>',null);
          setTimeout(function(){ const y=document.getElementById('mYes'); if(y)y.textContent='收起来'; },30);
        }catch(e){}
        try{ devWin(); }catch(e){}
      };
      const hb=box.querySelector('#pdHire');
      if(hb) hb.onclick=function(){
        if(!(state.overflowJobs>0)){ try{toast('今天没有多出来的单');}catch(e){} return; }
        const pay=Math.round(250*0.4);
        state.overflowJobs--;
        WCEconomy.post(state,pay);
        try{save();renderAll();}catch(e){}
        try{toast('师傅装完一单，进账 '+pay);}catch(e){}
        devWin();
      };
      box.style.display='';
    }
  }

  function closePcDesk(){
    const desk=el;
    if(!desk||desk.classList.contains('leaving'))return;
    desk.classList.remove('on');
    desk.classList.add('leaving');
    desk.inert=true;
    setTimeout(()=>{
      desk.remove();
      if(el===desk)el=null;
    },reducedMotion()?0:230);
  }
  window.closePcDesk=closePcDesk;

  window.openPcDesk=function(guide=null){
    if(el?.classList.contains('leaving')){el.remove();el=null;}
    if(el){closePcDesk();return;}
    const desk=el=document.createElement('div');
    desk.id='pcDesk';
    const wallpaper=WCPeople.wallpaper(state);
    if(wallpaper)desk.style.setProperty('--pc-wall','url("'+wallpaper+'")');
    el.innerHTML='<div class="pd-monitor"><div class="pd-screen"><div class="pd-icons">'
      + ICONS.map(function(x){
          return '<div class="pd-ic" data-k="'+x.k+'"><div class="pd-badge">'+x.ic+'</div><span>'+x.n+'</span></div>';
        }).join('')
      + '</div>'
      + '<div class="pd-win" style="display:none"></div>'
      + '<div class="pd-task"><span class="pd-start">开始</span>'
      + '<span id="pdDay">第 1 天</span><span id="pdCash"></span>'
      + '<button class="pd-close" id="pdClose">关闭</button></div>'
      + '</div></div><div class="pd-stand"></div>';
    document.body.appendChild(el);
    requestAnimationFrame(()=>{if(!desk.inert)desk.classList.add('on');});
    try{
      el.querySelector('#pdDay').textContent=dayLabel().full;
      el.querySelector('#pdCash').textContent='现金 ¥'+Math.round(state.cash||0);
    }catch(e){}
    const close=desk.querySelector('#pdClose');
    if(!guide)window.WCFigure?.decorate(desk,state);
    if(guide){
      desk.classList.add('film-guide');
      close.textContent='先收工';
      const app=desk.querySelector('[data-k=bili]');
      app.insertAdjacentHTML('beforeend','<div class="pd-hint"><b>第一条装机视频</b>点「B站」开始拍。<br>下次从「电脑」进来。</div>');
    }
    function choose(callback){
      if(el!==desk||desk.classList.contains('leaving'))return;
      closePcDesk();
      callback();
    }
    desk.querySelectorAll('.pd-ic').forEach(ic=>{
      if(guide&&ic.dataset.k!=='bili'){
        ic.setAttribute('aria-disabled','true');
        return;
      }
      ic.setAttribute('role','button');
      ic.tabIndex=0;
      ic.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();ic.click();}};
      ic.onclick=()=>{
        if(el!==desk||desk.classList.contains('leaving'))return;
        if(guide)choose(guide.shoot);
        else ICONS.find(x=>x.k===ic.dataset.k)?.act();
      };
    });
    close.onclick=guide?()=>choose(guide.later):closePcDesk;
    desk.onclick=e=>{if(!guide&&e.target===desk)closePcDesk();};
  };

  const btn=document.getElementById('btnPC');
  if(btn) btn.onclick=function(){ window.openPcDesk(); };
})();
