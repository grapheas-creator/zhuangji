// 与 playPlotEvent 同步。角色和字幕相同的同场分支只需一份录音。
import {readFileSync} from 'node:fs';

globalThis.window={};
globalThis.WCAssets={url:path=>path};
await import('../wc/assets/people.js');
await import('../wc/assets/screening.js');
const {people,scene}=window.WCPeople;
const cast={
  '旺财':['Leda','年轻女店主。说话利索，笑的时候声音稍轻，别捏嗓子。'],
  '墨桀':['Aoede','旺财的老朋友，年轻女声，比旺财稍低。语气松弛，嘴硬心软。'],
  '陈默':['Achird','年轻男生，旺财的高中同学。说话随和，讲自己的糗事特别认真。'],
  '不是阿妈':['Sulafat','隔壁猫咖的女老板。声线温暖，语速不急。'],
  '某菇':['Zephyr','话很少的神秘小姑娘，声音低低的。认真说着魔法的事，露馅时有点窘。'],
  '爸爸':['Charon','沿用留声机纸条里的爸爸。沉稳亲切的中年男声，跟女儿闲聊。']
};
const beats={
  seat:'在窗边视频，跟朋友商量摄像头怎么放。',album:'翻着猫咪视频，舍不得按删除。',
  window:'凑近镜头抢位置，后来才看清对方房间里的画。',
  pencil:'一边描爪子一边斗嘴，压着笑，怕手抖。',proof:'刚睡醒的事被朋友知道了，赶紧说回工作。',
  lamp:'打烊了，坐在台阶上说几句心里话。',needle:'认认真真地聊一张旧唱片。',
  studio:'商量录什么声音，说到最后有点不好意思。',encore:'在留声机旁说悄悄话，别盖住音乐。',
  lesson:'在店里试拍教学视频，放松一点。',backup:'看着刚剪过的片子聊天。',
  credits:'收工，发现镜头后面还藏着一个人。',drawer:'一起翻旧工具箱，突然记起一件小事。',
  tape:'一边看开张时的录像，一边回忆。',handle:'下雨天一起吃面，话说得平常点。',
  quiet:'隔着耳机聊天，说话近一点。',mojie27:'在柜台前给老朋友提配置要求。',
  mini:'在柜台前拆礼物盒。某菇一本正经，旺财从紧张到忍不住笑。',
  g5:'电脑出了故障，努力不让人听出自己着急。'
};
const rows=[],seen=new Set();
function add(ep,part,source,scope,id,page,raw,condition='',speaker=''){
  const hit=speaker?[raw,speaker,raw]:raw.match(/^([^：]{1,5})：(.+)$/);
  if(!hit||hit[1]==='旁白')return;
  const person=hit[1]==='我'?'旺财':hit[1],text=hit[2];
  const identity=[scope,person,text].join('|');
  if(seen.has(identity))return;
  seen.add(identity);
  const [voice,tone]=cast[person];
  const style=tone+beats[ep.key]+(text.includes('VRChat')?'VRChat 读作 V R Chat。':'');
  rows.push({id,file:id+'.wav',group:ep.key,title:ep.title,part,person,voice,style,text,
    spoken:text.replace(/[「」]/g,''),condition,page,source,scope});
}

for(const person of people){
  const routes=person.chapters.find(ep=>ep.routes).routes;
  for(const ep of person.chapters){
    for(const side of ['before','after']){
      if(!ep[side])continue;
      const variants=[scene(ep,side,0),scene(ep,side,1)];
      if(side==='before'&&ep.careBefore)variants.push(scene(ep,side,0,'care'));
      for(const [index,{lines,options}] of variants.entries()){
        const shared=lines.every((l,i)=>l===variants[0].lines[i]);
        if(index===1&&shared)continue;
        for(const [n,line] of lines.entries()){
          const branch=variants[0].lines[n]!==variants[1].lines[n];
          const condition=index===2?'已装足内存':branch?routes[index].label:'';
          const version=index===2?'care_':branch?['a_','b_'][index]:'';
          const id=options.voiceScene+'_'+version+String(n+1).padStart(2,'0');
          const part=side==='before'?'来信':ep.before?'交机':'见面';
          add(ep,part,`WCPeople.${options.voiceScene}.lines[${n}]`,'plot:'+options.voiceScene,id,n+1,line,condition);
        }
      }
    }
  }
}

// 街坊来信与原主线本次有替换，只补录发生变化的页。
const quiet=window.WCScreening.episodes.find(e=>e.key==='quiet');
for(const [side,n] of [['before',2],['after',1]]){
  const {lines,options:{voiceScene}}=window.WCScreening.scene(quiet,side);
  add(quiet,side==='before'?'来信':'交机',`WCScreening.${voiceScene}.lines[${n}]`,'plot:'+voiceScene,
    voiceScene+'_vr_0'+(n+1),n+1,lines[n]);
}
const source=readFileSync(new URL('../wc/assets/game.js',import.meta.url),'utf8');
function captions(block){
  const arr=block.match(/lines:\s*\[([^\]]+)\]/)[1];
  return [...arr.matchAll(/'([^']+)'/g)].map(m=>m[1]);
}
const day27=captions(source.split("mojie27:{id:'mojie27'")[1]);
for(const n of [4,6]){
  add({key:'mojie27',title:'墨桀的配置单'},'见面',`PLOT_EVENTS.mojie27.lines[${n}]`,
    'plot:mojie27','mojie27_vr_0'+(n+1),n+1,day27[n]);
}
const seven=source.split('const SEVEN_STORY={')[1].split('\n};')[0];
const oldPC={key:'g5',title:'某菇的旧电脑'};
for(const [n,line] of captions(seven).entries()){
  add(oldPC,'见面',`g5.lines[${n}]`,'order:g5','g5_0'+(n+1),n+1,line,'','某菇');
}
add(oldPC,'交机','g5.after','after:g5','g5_after',1,seven.match(/after:'([^']+)'/)[1],'','某菇');
// 原来已交付的 173 句保持编号和内容不变，手办铺单独补录。
if(process.argv.includes('--shop')){
  rows.length=0;
  seen.clear();
  const ep=window.WCPeople.figureIntro;
  const {lines,options:{voiceScene}}=scene(ep,'after');
  for(const [n,line] of lines.entries()){
    add(ep,'开盒',`WCPeople.${voiceScene}.lines[${n}]`,'plot:'+voiceScene,
      voiceScene+'_'+String(n+1).padStart(2,'0'),n+1,line);
  }
}
if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('配音编号重复');
process.stdout.write(JSON.stringify(rows,null,2)+'\n');
