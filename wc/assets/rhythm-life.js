/* 演奏所得只用来收藏。出行和住处都可随时换回，绝不影响通关。 */
window.WCRhythmLife=(()=>{
  'use strict';
  const figurePrices={pilot:9800,lantern:15800,vr:23800,lamp:38800,nocturne:29800,wangcai:36800,ama:42800};
  const discPrices={legend:680,seven:1280};
  const groups={
    car:[
      ['bike','电动车',2800,'下坡的时候我没拧把手，风还是把围巾吹到了耳朵上。路过早餐铺，顺手给墨桀捎了两个包子。'],
      ['fit','二手飞度',12800,'副驾有张前车主忘带走的碟。我还没听出歌名，墨桀已经跟着唱到了第二段。'],
      ['tractor','红拖拉机',22800,'我把耳机往下挪了一点。突、突突、突。开到麦田尽头，正好合上最后一拍。'],
      ['suv','城市 SUV',49800,'她们说只带一点东西。掀开后备厢，六把折叠椅，一块幕布，还有一整箱汽水。'],
      ['coupe','轿跑',88800,'某菇慢吞吞地绕车走了一圈，最后贴了张小纸条。上面写着「副驾已预订」。']
    ],
    house:[
      ['rent','楼上小屋',0,'楼下拉卷帘门，楼上就知道该起床了。今天赖了三分钟，正好听完一首歌。'],
      ['flat','小两居',98000,'空房间还没买床，先搬进来两只坐垫。吃完夜宵，我们坐在地上听雨。'],
      ['shop','临街铺面',158000,'挑招牌的时候争了一下午。挂上去才发现，街坊还是习惯喊这里「旺财那儿」。'],
      ['villa','联排小院',288000,'草籽才撒下去，院子里就排满了脚印。我们索性顺着脚印，铺了条通往秋千的小路。']
    ]
  };
  const all=Object.values(groups).flat();
  let group,id,pending,celebrate;
  const active=(s,k)=>s.life[k]||(k==='house'?'rent':null);
  const owns=(s,k,key)=>key==='rent'||active(s,k)===key||!!s.life.collection?.[key];
  function reset(s){
    group='car';id=active(s,group)||'bike';pending=celebrate=false;
  }
  function cancel(){
    if(!pending)return false;
    pending=false;
    return true;
  }
  function render(s,panel,money){
    const list=groups[group];
    const item=list.find(x=>x[0]===id)||list[0];
    const [key,name,price,text]=item;
    const mine=owns(s,group,key),using=active(s,group)===key,missing=price-s.cash;
    const poster=x=>{
      const n=all.indexOf(x);
      return `<i class="rh-postcard" style="background-position:${n%3*50}% ${Math.floor(n/3)*50}%"></i>`;
    };
    const submit=(action,label,blocked=false)=>`<button class="rh-go" data-life="${action}" ${blocked?'disabled':''}>${label}</button>`;
    const controls=pending?`<small>买下${name}后还剩 ${money(s.cash-price)}</small>
      <div class="rh-actions"><button data-life="cancel">再想想</button>${submit('pay','确认 · '+money(price))}</div>`:
      mine?`<p>${text}</p>${submit('equip',using?(group==='car'?'正在使用':'现在住这儿'):group==='car'?'换这辆':'搬到这儿',using)}`:
      `<small>${key==='tractor'?'开进麦田，换一幅演奏尾景。':'买下后，收下旺财的一页日记。'}</small>
       ${submit('buy',missing>0?'还差 '+money(missing):'买下 · '+money(price),missing>0)}`;
    return panel('旺财的生活',all.filter(([k])=>k!=='rent'&&(s.life.collection?.[k]||s.life.car===k||s.life.house===k)).length+' / 8 件',`
      <div class="rh-life" style="--album:url('${WCRhythmArt.path('life')}')">
        <div class="rh-badges">${[['car','出行'],['house','住处']].map(([k,n])=>
          `<button data-life="group" data-key="${k}" aria-pressed="${k===group}">${n}</button>`).join('')}</div>
        <div class="rh-album ${celebrate?'unsealed':''}">
          ${key==='tractor'&&mine?`<img src="${WCRhythmArt.path('tractor')}" alt="旺财开着拖拉机穿过麦田">`:poster(item)}
          <span><b>${name}</b><em>${mine?celebrate?'刚刚收下':using?'使用中':'已收藏':money(price)}</em></span>
        </div>
        <div class="rh-mini">${list.map(x=>`<button data-life="item" data-key="${x[0]}" aria-pressed="${x===item}">${poster(x)}${x[1]}${owns(s,group,x[0])?'<em>✓</em>':''}</button>`).join('')}</div>
        <div class="rh-life-note" aria-live="polite">${controls}</div>
        <button data-tab="shelf" class="rh-life-more">去收藏看看手办和唱片 ›</button>
      </div>`);
  }
  function click(d,s,refresh){
    celebrate=false;
    if(d.life==='group'&&Object.hasOwn(groups,d.key)){
      group=d.key;id=active(s,group)||groups[group][0][0];pending=false;
    }else if(d.life==='item'&&groups[group].some(x=>x[0]===d.key)){
      id=d.key;pending=false;
    }else{
      const item=groups[group].find(x=>x[0]===id);
      if(!item)return;
      const price=item[2],mine=owns(s,group,id);
      if(d.life==='buy')pending=!mine&&s.cash>=price;
      if(d.life==='cancel')pending=false;
      const pay=d.life==='pay'&&pending&&!mine&&s.cash>=price;
      if(pay||d.life==='equip'&&mine){
        pending=false;
        const kept=s.life.collection||={};
        if(active(s,group))kept[active(s,group)]=true;
        if(pay){
          WCEconomy.post(s,-price);celebrate=true;
        }
        kept[id]=true;
        s.life[group]=id;
      }
    }
    refresh();
    celebrate=false;
  }
  return {figurePrices,discPrices,reset,render,click,cancel};
})();
