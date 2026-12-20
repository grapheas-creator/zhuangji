/* 商品照片按实际型号绑定。原图库里有些抓取结果是另一种硬件、广告或包装上的其它规格。
 * 这份清单只影响展示，不改商品表，也不把缩略图写进存档。键必须用完整型号，手机和电脑的下标不同。 */
window.WCCatalogArt=(()=>{
  'use strict';
  const photos=window.PART_PHOTO||{};
  // 部分英特尔和 AMD 的缺图商品被批量填成这两张有别的型号丝印的照片。
  const cpuFillers=new Set([photos['Intel Core i3-2100'],photos['AMD FX-6300']]);
  const exclude=new Set([
    // CPU 印字不符、两颗混拍或促销图。
    'Intel Core i7-3770','Intel Core i7-6700','Intel Core i3-10105F',
    'Intel Core i9-10900K','Intel Xeon E5-2696 v3','AMD Ryzen 7 9800X3D',
    'AMD Ryzen 9 9950X',
    // 主板背面、接口不符、包装和型号不符或多块主板拼图。
    '华硕 P8B75-M','微星 H97M-G43','华硕 Z97-A',
    '华硕 PRIME Z370-A','铭瑄 MS-挑战者 H410M','华擎 H410M-ITX/ac',
    '铭瑄 MS-挑战者 B460M','微星 B460M PRO-VDH WIFI','微星 MPG Z490 GAMING PLUS',
    '华硕 ROG STRIX Z790-I GAMING WIFI','铭瑄 MS-eSport H810M WIFI ICE','七彩虹 BATTLE-AX B860M-PLUS S WIFI7 V20',
    '华南 X99-P4T','华南 X99-4MF PLUS','华南 X99M-F',
    '华南 X99-T8 GAMING V6.0','精粤 A520M-H','精粤 B550M GAMING ARGB',
    '微星 MPG X570 GAMING EDGE','华硕 A620M-AYW WIFI','华硕 B650M-AYW WIFI',
    '华硕 ROG ZENITH II EXTREME','微星 TRX40 PRO','华硕 PRIME X299-DELUXE',
    '华硕 K14PA-U12','华擎 970 Pro3','七彩虹 战斧C.A970 X5 V14',
    '微星 760GM-P23 (FX)',
    // 跨品牌显卡、问号占位、裸 PCB、散热片、包装盒和其它品类。
    'NVIDIA GeForce GT 430','NVIDIA GeForce GT 705','NVIDIA GeForce GTX 275',
    'NVIDIA GeForce GTX 280','NVIDIA GeForce GTX 285','NVIDIA GeForce GTX 295',
    'NVIDIA GeForce GTX 470','NVIDIA GeForce GTX 480','NVIDIA GeForce GTX 560',
    'NVIDIA GeForce GTX 570','NVIDIA GeForce GTX 580','NVIDIA GeForce GTX 745',
    'NVIDIA GeForce GTX 750 Ti','NVIDIA GeForce GTX 760 Ti','NVIDIA GeForce GTX 1070 Ti',
    'NVIDIA GeForce GTX 1080','NVIDIA GeForce GTX 1650 GDDR6','NVIDIA GeForce GTX 1650 Super',
    'NVIDIA GeForce GTX 1660','NVIDIA GeForce RTX 2060 Super','NVIDIA GeForce RTX 3060 8G',
    'NVIDIA GeForce RTX 4070 Ti','NVIDIA GeForce RTX 4090 D','NVIDIA GeForce RTX 5060',
    'NVIDIA GeForce RTX 5060 Ti','NVIDIA GeForce RTX 5070 Ti','NVIDIA GeForce RTX 5090 D',
    'AMD Radeon HD 4350','AMD Radeon HD 4650','AMD Radeon HD 5850',
    'AMD Radeon HD 6790','AMD Radeon HD 6870','AMD Radeon R9 290',
    'AMD Radeon RX 460','AMD Radeon RX 470','AMD Radeon RX 480',
    'AMD Radeon RX 560','AMD Radeon RX 570','AMD Radeon RX 590',
    'AMD Radeon RX 5500','AMD Radeon RX 5600','AMD Radeon RX 5700',
    'AMD Radeon RX 5700 XT','AMD Radeon RX 6600 XT','AMD Radeon RX 6900 XT',
    'AMD Radeon RX 7600 XT','Intel Arc A750',
    // 散热器被抓成单个风扇、其它扣具、广告或参数表。
    '原装散热 Intel 下压','利民 PA120','九州风神 玄冰400',
    '超频三 蜂鸟H3','雅浚 B3','采融 风神AQ',
    '大镰刀 无限5','利民 水冷 240','九州风神 冰堡垒360',
    '瓦尔基里 E360','恩杰 Kraken 240','先马 XW240',
    '几何未来 M360','酷冷至尊 暴雪T520','LGA2011 专用风冷',
    // 机箱错型、拆解图和参数广告。
    '九尾狐 U1','巧美 mini ITX 17×17','积至 家悦X1',
    '爱国者 星璨 岚/小岚','联力 L216 中塔','酷冷至尊 MF400 Mesh',
    '瓦尔基里 VK03M 曲面','微星 碉堡 海景房','分形工艺 Epoch',
    '酷冷至尊 TD500 Mesh','先马 鲁班1','银欣 FARA R1',
    '大水牛 追风者','NAS 12 盘位机箱','8 盘位工作站塔',
  ]);
  // 台式机不展示笔记本短条、跨代的套装和带其它容量/价格的广告。
  // 以图片为键，同图的其它容量、频率和套条也不能绕过检查。
  const wrongMemory=new Set([
    '金士顿 DDR4 3200 32G 单条','金士顿 DDR5 5600 32G 单条','金士顿 DDR5 6000 32G 单条',
    '威刚 DDR4 3000 8G 单条','威刚 DDR4 3200 8G 单条','威刚 DDR4 3000 16G 单条',
    '威刚 DDR4 3600 32G 单条','威刚 DDR5 6000 32G 单条','威刚 DDR5 6000 64G 单条',
    '海盗船 DDR4 2666 8G 单条','海盗船 DDR4 3200 8G 单条','海盗船 DDR4 3200 16G 单条',
    '海盗船 DDR5 6000 16G 单条','芝奇 DDR3 1333 4G 单条','芝奇 DDR4 3000 8G 单条',
    '芝奇 DDR4 3200 8G 单条','芝奇 DDR4 3000 16G 单条','芝奇 DDR4 3200 16G 单条',
    '芝奇 DDR4 3200 32G 单条','芝奇 DDR4 3600 32G 单条','芝奇 DDR5 6000 16G 单条',
    '芝奇 DDR5 6000 32G 单条','光威 DDR4 3200 8G 单条','光威 DDR4 3200 16G 单条',
    '光威 DDR5 6000 16G 单条','英睿达 DDR4 3000 16G 单条','英睿达 DDR4 3200 16G 单条',
    '英睿达 DDR4 3200 32G 单条','英睿达 DDR5 6000 16G 单条','英睿达 DDR5 5600 32G 单条',
    '金百达 DDR4 2666 8G 单条','金百达 DDR4 3000 8G 单条','金百达 DDR4 3000 16G 单条',
    '金百达 DDR4 3600 32G 单条','金百达 DDR5 6000 16G 单条','金百达 DDR5 6000 32G 单条',
    '金百达 DDR5 6000 64G 单条','影驰 DDR4 3200 8G 单条','宇瞻 DDR3 1333 4G 单条',
    '宇瞻 DDR3 1600 4G 单条','宇瞻 DDR4 3000 8G 单条','宇瞻 DDR4 3200 8G 单条',
    '宇瞻 DDR4 3200 16G 单条','宇瞻 DDR4 3600 32G 单条','十铨 DDR4 3200 8G 单条',
    '十铨 DDR5 6000 16G 单条','阿斯加特 DDR4 2666 8G 单条','阿斯加特 DDR4 3200 8G 单条',
    '阿斯加特 DDR4 3200 16G 单条','阿斯加特 DDR4 3200 32G 单条','阿斯加特 DDR5 6000 16G 单条',
    '阿斯加特 DDR5 6000 32G 单条','朗科 DDR4 2666 8G 单条','朗科 DDR4 3000 8G 单条',
    '朗科 DDR5 6000 16G 单条','玖合 DDR4 3000 8G 单条','玖合 DDR4 3200 8G 单条',
    '玖合 DDR5 6000 16G 单条','玖合 DDR5 5600 32G 单条','金泰克 DDR3 1333 4G 单条',
    '金泰克 DDR4 2666 8G 单条','金泰克 DDR4 3000 8G 单条','金泰克 DDR5 5600 32G 单条',
    '协德 DDR3 1333 4G 单条','协德 DDR3 1600 8G 单条','协德 DDR4 3000 16G 单条',
    '协德 DDR5 6000 16G 单条','金士顿 DDR5 6400 32G×2 套条','威刚 DDR4 3600 16G×2 套条',
    '威刚 DDR5 5600 16G×2 套条','威刚 DDR5 6400 32G×2 套条','金百达 DDR5 6400 32G×2 套条',
  ].map(n=>photos[n]).filter(Boolean));
  // 电源和硬盘的包装常印有功率、容量或接口，按核对过的条目逐个放行。
  const powerPhotos=new Set([
    '海韵 PRIME 650W','海韵 PRIME 750W','海韵 PRIME 850W',
    '海韵 PRIME 1000W','海韵 PRIME 1200W','海韵 PRIME 1600W',
    '海韵 FOCUS GX 550W','海韵 FOCUS GX 650W','海韵 FOCUS GX 750W',
    '海韵 FOCUS GX 850W','海韵 FOCUS GX 1000W','全汉 MEGA 200W',
    '全汉 MEGA 250W','全汉 MEGA 300W','全汉 MEGA 350W',
    '全汉 MEGA 400W','全汉 MEGA 450W','全汉 MEGA 500W',
    '全汉 MEGA 550W','全汉 MEGA 650W','全汉 MEGA 750W',
    '全汉 MEGA 850W','全汉 MEGA 1000W','全汉 MEGA 1200W',
    '全汉 MEGA 1600W','振华 卓凌 450W','振华 卓凌 650W',
    '微星 MAG 200W','微星 MAG 250W','微星 MAG 300W',
    '微星 MAG 350W','微星 MAG 400W','微星 MAG 450W',
    '微星 MAG 500W','微星 MAG 550W','微星 MAG 650W',
    '微星 MAG 750W','微星 MAG 850W','安钛克 NE 650W',
    '安钛克 NE 750W','安钛克 NE 850W','安钛克 NE 1200W',
    '长城 GX+ 750W','长城 GX+ 850W','鑫谷 GM 850W',
    '酷冷至尊 MWE 450W','酷冷至尊 MWE 550W','酷冷至尊 MWE 650W',
    '酷冷至尊 MWE 750W','酷冷至尊 MWE 850W','航嘉 MVP 200W',
    '航嘉 MVP 250W','航嘉 MVP 300W','航嘉 MVP 350W',
    '航嘉 MVP 400W','航嘉 MVP 450W','航嘉 MVP 500W',
    '航嘉 MVP 550W','航嘉 MVP 650W','航嘉 MVP 850W',
    '航嘉 MVP 1000W','航嘉 MVP 1200W','利民 TR 450W',
    '利民 TR 750W','利民 TR 1000W','利民 TR 1200W',
    '爱国者 ES 200W','爱国者 ES 250W','爱国者 ES 300W',
    '爱国者 ES 350W','航嘉 WD 400W','航嘉 WD 450W',
    '航嘉 WD 750W','Tt SMART 500W','Tt SMART 550W',
    'Tt SMART 650W','Tt SMART 750W','Tt SMART 850W',
  ]);
  const drivePhotos=new Set([
    '三星 SATA SSD 240G','三星 SATA SSD 480G','三星 SATA SSD 960G',
    '西部数据 SATA SSD 480G','西部数据 SATA SSD 4T','金士顿 SATA SSD 120G',
    '金士顿 SATA SSD 240G','金士顿 SATA SSD 480G','金士顿 SATA SSD 2T',
    '铠侠 SATA SSD 120G','铠侠 SATA SSD 240G','铠侠 SATA SSD 480G',
    '铠侠 SATA SSD 960G','英睿达 SATA SSD 120G','英睿达 SATA SSD 240G',
    '英睿达 SATA SSD 480G','光威 SATA SSD 120G','光威 SATA SSD 2T',
    '梵想 SATA SSD 120G','梵想 SATA SSD 240G','梵想 SATA SSD 480G',
    '梵想 SATA SSD 960G','雷克沙 SATA SSD 120G','雷克沙 SATA SSD 240G',
    '雷克沙 SATA SSD 480G','雷克沙 SATA SSD 960G','影驰 SATA SSD 480G',
    '影驰 SATA SSD 960G','海康威视 SATA SSD 240G','海康威视 SATA SSD 480G',
    '联想 SATA SSD 120G','联想 SATA SSD 480G','惠普 SATA SSD 120G',
    '惠普 SATA SSD 240G','惠普 SATA SSD 480G','惠普 SATA SSD 960G',
    '东芝 SATA SSD 120G','东芝 SATA SSD 240G','东芝 SATA SSD 480G',
    '东芝 SATA SSD 960G','建兴 SATA SSD 120G','建兴 SATA SSD 240G',
    '建兴 SATA SSD 480G','建兴 SATA SSD 960G','建兴 SATA SSD 2T',
    '建兴 SATA SSD 4T','闪迪 SATA SSD 480G','闪迪 SATA SSD 960G',
    '闪迪 SATA SSD 2T','三星 NVMe 2T','三星 NVMe 4T',
    '三星 NVMe 8T','西部数据 NVMe 1T','西部数据 NVMe 2T',
    '西部数据 NVMe 4T','西部数据 NVMe 8T','致态 NVMe 256G',
    '致态 NVMe 2T','致态 NVMe 4T','铠侠 NVMe 1T',
    '铠侠 NVMe 2T','金士顿 NVMe 1T','金士顿 NVMe 4T',
    '英睿达 NVMe 256G','英睿达 NVMe 512G','英睿达 NVMe 1T',
    '英睿达 NVMe 2T','光威 NVMe 1T','光威 NVMe 4T',
    '雷克沙 NVMe 256G','雷克沙 NVMe 512G','雷克沙 NVMe 1T',
    '西部数据 HDD 4T','希捷 HDD 4T',
  ]);
  const seen=new Set(),reused=new Set();
  for(const src of Object.values(photos)){
    if(seen.has(src))reused.add(src);
    else seen.add(src);
  }
  seen.clear();

  // 旧接口代表图上的 i5-9400F、i7-10700K 和 5600X 字样会误导选购。只使用无字顶盖。
  function cpu(packageName){
    const key=packageName==='AM4'?'AM3+':/^(LGA1151(V2)?|LGA1200)$/.test(packageName)?'LGA1155':packageName;
    return window.CPU_SOCK_IMG?.[key]||'';
  }
  function sample(p){
    const art=id=>WCAssets.url('assets/bench/'+id+'.webp');
    if(p.cs!=null)return cpu(p.s);
    if(p.dimm)return window.BENCH_IMG?.[benchFam(p)]?.empty;
    if(p.mhz)return art(p.mult>1?'kit':'stick');
    if(p.w)return art('psu');
    if(p.tbp)return art(p.tbp<=75||p.len<180?'pico':p.len>=285?'large':'mid');
    if(p.kind==='sata'||p.kind==='m2'||p.kind==='hdd')return art(p.kind==='sata'?'ssd':p.kind);
    if(Array.isArray(p.ff))return art(p.ff.length===1&&p.ff[0]==='ITX'?'mini':'chassis');
    if(Array.isArray(p.s)){
      if(p.rad)return photos[p.rad>=360?'利民 水冷 360':'酷冷至尊 ML240L']||art('rad');
      return art(p.h<=85?'stock':'tower');
    }
    return '';
  }
  function lookup(p){
    if(!p||!p.n)return {src:'',sample:true};
    let src=photos[p.n];
    if(p.mhz&&p.mult===2&&!src)src=photos[p.n.replace('G×2 套条','G 单条')];
    if(!src||exclude.has(p.n)||p.cs!=null&&cpuFillers.has(src)||
        p.mhz&&wrongMemory.has(src)||p.w&&!powerPhotos.has(p.n)||p.kind&&!drivePhotos.has(p.n)){
      return {src:sample(p),sample:true};
    }
    return {src,sample:reused.has(src)||!photos[p.n]};
  }
  return {lookup,cpu};
})();
