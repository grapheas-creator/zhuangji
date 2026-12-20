/* 装机俯视图。工作台和安装特写都从当前槽位绘制，存档不另存图片状态。
 * 面板原图宽 900。每组依次为板边矩形、CPU 中心、内存槽区、首个 PCIe 槽中线。
 * 内存槽区的第 5 项 -1 表示横向，正数是另一排槽的起点。 */
window.WCAssembly=(()=>{
  'use strict';
  const layouts={
    '115x':  [[182,169,531,578],[409,395],[546,183,95,388],590],
    '115x_2':[[267,132,362,429],[445,293],[540,135,49,292],444],
    am3:     [[108,99,687,688],[420,347],[587,116,126,475],664],
    am3_2:   [[128,122,647,657],[423,380],[598,152,75,522],719],
    b760:    [[148,99,600,700],[450,310],[576,138,89,340],519],
    b550m:   [[239,126,418,404],[449,273],[543,135,60,259],435],
    z790:    [[192,144,512,609],[457,324],[552,185,78,273],508],
    x870:    [[246,113,397,460],[448,255],[528,146,65,213],384],
    x99:     [[136,137,625,626],[465,369],[602,169,102,382,200],584],
    trx40:   [[213,79,469,536],[468,261],[549,99,74,284,254],398],
    itx:     [[203,135,490,395],[462,293],[600,171,44,275],489],
    itx_am4: [[140,128,651,626],[475,391],[661,151,57,540],732],
    itx_115x:[[116,144,675,609],[479,347],[668,158,56,512],709],
    itx_am5: [[114,110,670,669],[480,399],[665,143,62,541],755],
    itx_x99: [[119,131,665,638],[449,407],[273,192,480,61,-1],741],
    itx_b560:[[35,53,838,818],[493,407],[724,91,73,703],842],
    itx_z790:[[90,75,733,728],[496,401],[693,121,57,598],788],
    itx_z890:[[90,75,733,728],[496,401],[693,121,57,598],788]
  };
  const art=k=>WCAssets.url('assets/bench/'+k+'.webp');
  const compact=cs=>cs?.ff?.length===1&&cs.ff[0]==='ITX';
  // ITX 只说明主板尺寸。保留旧档「巧美 1U」的竖长电源位，
  // 其余小箱展示较短的电源侧板。示意图不改变可安装条件和商品价格。
  const slimPSU=(cs,psu)=>/\b(?:1U|Flex[ -]?ATX)\b/i.test([psu.formFactor,psu.n,cs?.n].join(' '));
  const rounded=v=>Math.round(v*10)/10;
  const picture=(url,x,y,w,h,attrs='')=>
    `<image href="${url}" x="${rounded(x)}" y="${rounded(y)}" width="${rounded(w)}" height="${rounded(h)}" preserveAspectRatio="none" ${attrs}/>`;
  const tile=(name,...args)=>picture(art(name),...args);
  const cable=(d,w=5)=>`<path d="${d}" fill="none" stroke="#070809" stroke-width="${w}" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="#393b40" stroke-width="${w*.24}" transform="translate(0 -1)"/>`;
  function grease(x,y,s){
    return `<g class="board-paste" transform="translate(${x},${y}) rotate(-28) scale(${s})">
      <ellipse cx="-1" cy="3" rx="17" ry="10" fill="#27272c" opacity=".58"/>
      <path d="M-17 0 Q-16 -12 0 -9 Q11 -8 21 -5 Q12 8 -2 9 Q-16 9 -17 0" fill="#878b94" stroke="#656b74"/>
      <path d="M-15 -2 Q-12 -13 17 -5 Q6 2 -5 3 Q-14 3 -15 -2" fill="#bcc1c7"/>
      <path d="M-11 -5 Q-5 -9 5 -6" fill="none" stroke="#fafbfd" stroke-width="2.4" stroke-linecap="round"/>
    </g>`;
  }

  // 只截取主板本身。AM3 空板和两套 ITX 空板的照片原本缩放、偏移不同。
  function boardImage(fam,src,rect,box){
    let [x,y,w,h]=rect;
    const [left,top,width,height]=box;
    let originalHeight=['115x_2','b550m','x870','trx40','itx'].includes(fam)?675:900;
    if(src===BENCH_IMG[fam].empty){
      if(fam==='am3'){
        originalHeight=675;x=x*.75+92;y=y*.75-1.5;w*=.75;h*=.75;
      }else if(fam==='itx_z790'||fam==='itx_z890'){
        x=x*1.19-98;y=y*1.19-78;w*=1.19;h*=1.19;
      }
    }
    const crop=[y/originalHeight,(900-x-w)/900,(originalHeight-y-h)/originalHeight,x/900]
      .map(t=>Math.max(0,t*100).toFixed(3)+'%').join(' ');
    return picture(src,left-x*width/w,top-y*height/h,900*width/w,originalHeight*height/h,
      `style="clip-path:inset(${crop} round 2px) fill-box"`);
  }

  function scene(b,fam,tag,placed){
    const cs=b.case?.part,mb=b.mb?.part,mini=compact(cs),psu=b.psu?.part;
    const cooling=b.cooler?.part,ram=b.rams;
    const frame=cs?art(mini?'mini':'chassis'):null;
    const set=BENCH_IMG[fam];
    if(!cs&&!psu&&!mb)return null;
    const out=[];
    let focus=[362,271],base=frame||art('psu');
    const add=(key,slot,x,y,markup)=>{
      const hot=placed?.cat===key&&(placed.uid==null||slot?.uid===placed.uid);
      if(hot)focus=[x,y];
      out.push(`<g data-piece="${key}"${hot?' class="fitting"':''}>${markup}</g>`);
    };
    if(cs)add('case',b.case,362,271,picture(frame,0,0,724,543));
    if(psu){
      let shape;
      let centerY=264;
      if(mini&&slimPSU(cs,psu))shape=tile('flex',467,113,80,293);
      else if(mini){
        centerY=207;
        shape=tile('supply',0,0,165,80,'transform="translate(547 124) rotate(90)"');
        for(const dx of [475,538])for(const dy of [133,280]){
          shape+=`<circle cx="${dx}" cy="${dy}" r="2.7" fill="#121316" stroke="#53565d"/>
            <path d="M${dx-1.6} ${dy}h3.2" stroke="#77787a" stroke-width=".7"/>`;
        }
        for(let i=0;i<6;i++)shape+=cable(`M${491+i*5} 289 V${314+i*5} Q${491+i*5} ${333+i*5} 469 ${336+i*4}`,4.5);
      }
      else if(cs){
        shape=tile('supply',155,381,166,93);
        for(let i=0;i<5;i++)shape+=cable(`M321 ${419+i*4} Q${364+i*4} ${419+i*4} ${364+i*4} 390 V365`,4);
      }
      else shape=tile('psu',32,320,113,119);
      add('psu',b.psu,mini?504:cs?235:90,mini?centerY:402,shape);
    }
    if(mb&&set&&layouts[fam]){
      const [rect,center,sockets,pci]=layouts[fam];
      const [x,y,w,h]=rect;
      const scale=mini?Math.min(238/w,235/h):cs?Math.min(255/w,269/h):Math.min(366/w,380/h);
      const width=w*scale,height=h*scale;
      const left=mini?202:cs?172:341-width/2;
      const top=mini?133:cs?101:252-height/2;
      const right=left+width;
      const X=xx=>rounded(left+(xx-x)*scale),Y=yy=>rounded(top+(yy-y)*scale);
      const cx=X(center[0]),cy=Y(center[1]);
      const size=Math.min(width,height);
      const box=[left,top,width,height];
      // 同一块底板始终保持相机和边框。硅脂留在 CPU 上，只有散热器覆盖它。
      const pressed=b.cpu&&b.paste&&!cooling;
      const stock=cooling&&!cooling.rad&&cooling.h<=85;
      base=!b.cpu?set.empty:stock&&set.cool?set.cool:
        pressed&&PASTE_IMG[fam]?PASTE_IMG[fam]:set.cpu;
      const key=placed?.cat==='cpu'?'cpu':pressed&&PASTE_IMG[fam]?'paste':stock&&set.cool?'cooler':'mb';
      if(key!=='mb'&&placed?.cat===key){
        out.push(boardImage(fam,key==='cpu'?set.empty:set.cpu,rect,box));
      }
      add(key,key==='mb'?b.mb:key==='cooler'?b.cooler:b.cpu,cx,cy,boardImage(fam,base,rect,box));
      if(pressed&&!PASTE_IMG[fam])add('paste',null,cx,cy,grease(cx,cy,scale*(fam==='am3_2'?1.4:1)));

      // 内存、硬盘、显卡分别按槽位落图，拆中间一根不会把相邻内存挪走。
      const [sx,sy,sw,sh,other]=sockets;
      const across=other===-1,split=other>0;
      const count=Math.max(1,split?Math.ceil(mb.dimm/2):mb.dimm);
      const pitch=(across?sh:sw)/count;
      ram.forEach((slot,i)=>{
        if(!slot)return;
        const u=i%count+.5,bar=Math.max(1.1,Math.min(14,pitch*.70)*scale);
        const xx=X(across?sx:((split&&i>=count)?other:sx)+u*pitch);
        const yy=Y(sy+(across?u*pitch:0));
        const length=(across?sw:sh)*scale;
        const image=across?tile('dimm',-bar/2,-length,bar,length,`transform="translate(${xx} ${yy}) rotate(90)"`):
          tile('dimm',xx-bar/2,yy,bar,length);
        add('ram',slot,across?xx+length/2:xx,across?yy:yy+length/2,image);
      });
      const gpuY=Y(pci);
      b.m2.forEach((slot,i)=>{
        if(!slot)return;
        const len=Math.min(width*.37,88),deep=len*.268;
        const tx=left+width*.18+(i%2)*width*.4;
        const ty=gpuY-deep-6-Math.floor(i/2)*(deep+3);
        add('disk',slot,tx+len/2,ty+deep/2,tile('m2',tx,ty,len,deep));
      });
      if(cooling){
        const fanWidth=Math.min(size*.44,(X(sx)-cx)*1.94);
        if(cooling.rad){
          const radius=size*.136,rw=Math.min(cooling.rad*.83,mini?224:300);
          const rx=mini?211:cs?195:345-rw/2,ry=mini?81:cs?44:14;
          const hoses=[0,1].map(i=>cable(`M${cx+radius*.55} ${cy+i*10} C${cx+80} ${cy+34+i*14} ${rx+rw-12+i*11} ${cy+9} ${rx+rw-12+i*11} ${ry+14}`,8)).join('');
          const fans=Math.max(1,Math.round(cooling.rad/120)),pitch=rw/fans;
          const radiator=Array.from({length:fans},(_,i)=>tile('rad',rx+pitch*i,ry,pitch*2,39,
            'style="clip-path:inset(0 50% 0 0) fill-box"')).join('');
          add('cooler',b.cooler,cx,cy,hoses+radiator+tile('pump',cx-radius,cy-radius,radius*2,radius*2));
        }else if(!stock||!set.cool){
          const max=across?size*.36:fanWidth;
          const fw=Math.min(size*.42,max),fh=stock?fw:fw*1.15;
          add('cooler',b.cooler,cx,cy,tile(stock?'stock':'tower',cx-fw/2,cy-fh/2,fw,fh,
            stock?'style="clip-path:circle(49%) fill-box"':''));
        }
      }
      if(cs&&psu){
        const wireY=top+height*.35,rail=mini?467:435;
        for(let i=0;i<5;i++){
          const end=(mini?wireY+20:183)+i*3;
          out.push(cable(`M${right-5} ${wireY+i*3} C${right+14} ${wireY+i*3} ${rail-12} ${end} ${rail} ${end}`,3.5));
        }
      }
      [b.gpu1,b.gpu2].forEach((slot,i)=>{
        if(!slot)return;
        const p=slot.part,short=p.len<=190||p.tbp<=65;
        const kind=short?'short':p.len>=285||p.tbp>220?'dual':'long';
        const len=Math.min(mini?251:cs?350:465,(cs?.mg?Math.min(1,p.len/cs.mg):Math.min(1,p.len/330))*(mini?253:cs?345:460));
        const thick=short?25:kind==='long'?37:44;
        const tx=left-8,ty=gpuY-3+i*48;
        const end=mini?467:435;
        const feed=p.tbp>75&&psu&&cs?cable(`M${tx+len*.87} ${ty+thick-4} C${tx+len*.92} ${ty+thick+26} ${end-17} ${mini?372:325} ${end} ${mini?349:309}`,8):'';
        add('gpu',slot,tx+len/2,ty+thick/2,feed+tile(kind,tx,ty,len,thick));
      });
    }
    b.sata.forEach((slot,i)=>{
      if(!slot)return;
      const hdd=slot.part.kind==='hdd',size=mini?36:hdd?92:79;
      const x=mini?439:cs?468:567,y=(mini?308:cs?306:312)-(i%3)*(mini?42:97);
      const dx=x+Math.floor(i/3)*5;
      const wire=cs&&!mini&&psu?cable(`M${dx+25} ${y+size-6} q0 16 -14 16 H439 V${i%3===2?190:309}`):'';
      add('disk',slot,dx+size*.32,y+size/2,wire+
        tile(hdd?'hdd':'ssd',0,-size*.64,size,size*.64,`transform="translate(${dx} ${y}) rotate(90)"`));
    });
    return {src:base,focus,tag,markup:`<svg class="board-layers" aria-hidden="true" viewBox="0 0 724 543">${out.join('')}</svg>`};
  }
  // 旧图库存在同一张图跨接口、跨品类复用的情况。仍保留原始图库和报价。
  const mismatched={
    sata:{
      致态:'960G 120G 240G 2T 4T 480G',三星:'4T 120G 2T',东芝:'2T 4T',影驰:'240G 2T 4T',
      惠普:'2T 4T',梵想:'2T 4T',海康威视:'2T 960G 4T',联想:'2T 4T 960G',
      英睿达:'960G 2T 4T',西部数据:'2T 120G 240G 960G',金士顿:'4T 960G',铠侠:'2T',
      闪迪:'120G 240G 4T',雷克沙:'2T'
    },
    m2:{三星:'256G 512G',光威:'256G 2T 512G 8T',英睿达:'4T 8T',西部数据:'512G',
      金士顿:'256G 2T 512G',铠侠:'256G 512G 4T'}
  };
  function preview(p,photo){
    if(p.kind==='hdd'){
      if(photo&&['希捷 HDD 4T','西部数据 HDD 4T'].includes(p.n))return photo;
      return art('hdd');
    }
    if(p.kind==='m2'||p.kind==='sata'){
      const words=p.n.split(' ');
      if(!photo||mismatched[p.kind][words[0]]?.split(' ').includes(words[words.length-1]))return art(p.kind==='m2'?'m2':'ssd');
    }
    if(photo)return photo;
    if(p.w)return art('psu');
    if(p.dimm)return BENCH_IMG[benchFam(p)]?.empty;
    if(p.cap&&p.m)return art(p.mult>1?'kit':'stick');
    if(p.tbp)return art(p.tbp<=65?'pico':p.len>=285?'large':'mid');
    return '';
  }
  return {scene,preview};
})();
