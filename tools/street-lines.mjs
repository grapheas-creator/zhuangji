// Export only playable, voiced lines. The order and scope must match playPlotEvent.
globalThis.window={};
globalThis.WCAssets={url:path=>path};
await import('../wc/assets/screening.js');
const {episodes,scene}=window.WCScreening;
const cast={
  '旺财':['Leda','年轻女店主，声音清亮，日常说话利索。吐槽时声音轻一点，不捏嗓子。'],
  '墨桀':['Aoede','旺财的老朋友，年轻女声，比旺财稍低。说话松弛，关心人也要先损两句。'],
  '陈默':['Achird','年轻男生，旺财的高中同学。语气随和，讲自己闹的笑话时反而认真。'],
  '不是阿妈':['Sulafat','隔壁猫咖的女老板。声线温暖，语速不急，笑点说得很平常。'],
  '刘警官':['Kore','成年女警，说话稳，咬字清楚。办完事闲聊，语气轻松一些。'],
  '周芹':['Gacrux','开打印店的中年女性。待人热络，忙里抽空说两句，像和自家晚辈聊天。']
};
const beats={
  still:['两个人都拿那枚小贴纸没办法。','想起开店时的窘事，越想越好笑。'],
  poster:['翻一只旧鞋盒，拿起照片仔细看。','念字的时候慢一点，最后一句留点停顿。'],
  menu:['隔着一条街念屏幕上的字，忍住笑。','一起检查菜单，别刻意抖包袱。'],
  auditorium:['在柜台前试播一段很怪的录像。','小声讲后排那位熟客的趣事。'],
  quiet:['老朋友来催单，顺口逗逗对方。','开着语音，隔着耳机说话，别大声喊。'],
  cut:['看着桌上的大纸箱，有些哭笑不得。','听到旧录音，声音放轻，像怕错过后半句。'],
  stubs:['急着给放映会补一张票。','心里高兴，嘴上还得讨个说法。'],
  sheet:['站在店门口，商量尺寸和接线。','试投影的时候有人挡住了光，越说越小声。'],
  night:['朋友在门口等，想快点过去看电影。','夜里坐在街坊中间，凑近说话，怕吵到人。'],
  flyer:['拿一张折过太多次的纸，和对方开玩笑。','兑现老约定，笑着把纸递回去。']
};
const result=[],seen=new Set();
for(const ep of episodes){
  for(const side of ['before','after']){
    const variants=side==='after'&&ep.choices?[0,1]:[0];
    for(const branch of variants){
      const {lines,options}=scene(ep,side,branch);
      for(const [n,line] of lines.entries()){
        const hit=line.match(/^([^：]{1,5})：(.+)$/);
        if(!hit||hit[1]==='旁白')continue;
        const person=hit[1]==='我'?'旺财':hit[1];
        const [voice,tone]=cast[person];
        const identity=[options.voiceScene,person,hit[2]].join('|');
        if(seen.has(identity))continue;
        seen.add(identity);
        const special=variants.length===2&&n<ep.choices[branch].lines.length;
        const part=ep.choices?side==='before'?'放映前':'放映时':side==='before'?'见面':'取机';
        const id=options.voiceScene+(special?branch===0?'_a':'_b':'')+'_'+String(n+1).padStart(2,'0');
        const text=hit[2];
        result.push({id,file:id+'.wav',group:ep.key,title:ep.title,part,person,voice,
          style:tone+beats[ep.key][Number(side==='after')],text,spoken:text.replace(/[「」]/g,''),
          condition:special?ep.choices[branch].label:'',page:n+1,
          source:'WCScreening.'+options.voiceScene+'.lines['+n+']',scope:'plot:'+options.voiceScene});
      }
    }
  }
}
if(new Set(result.map(row=>row.id)).size!==result.length)throw Error('录音编号重复');
process.stdout.write(JSON.stringify(result,null,2)+'\n');
