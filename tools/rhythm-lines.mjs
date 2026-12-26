// 导出节奏物语两种选择的实际对白。使用游戏的章节、分支和配音复用规则。
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createContext,runInContext} from 'node:vm';
import assert from 'node:assert/strict';
const read=f=>readFileSync(new URL('../wc/assets/'+f,import.meta.url),'utf8');
const game=read('game.js');
const state={diff:'wangcai',story:{flags:{gpuWon:true}},journal:{completed:{}}};
const ctx={console,state,WCRhythm:{active:true,bookmark:()=>null},WCAssets:{url:x=>x},g:()=>state.story.flags,A:{},__GRAMO:{receiveGift(){}},
  document:{getElementById(){return null;}},PLOT_ARTS:{locked:'locked',ledger:'ledger',broken:'broken',robbery:'robbery',gramo:'gramo',fan:'fan',tea:'tea',chat:'chat',list:'list'}};
ctx.window=ctx;ctx.__ARC=ctx.A;
createContext(ctx);
const run=source=>runInContext(source,ctx);
function piece(a,b){
  const i=game.indexOf(a),j=game.indexOf(b,i+a.length);
  assert(i>=0&&j>i,a+' not found');
  return game.slice(i,j);
}
run(piece('const PLOT_EVENTS={','/* 剧情、聊天和接单卡共用')+';window.events=PLOT_EVENTS;');
run(piece('PLOT_EVENTS.mojie2.artAt=', '/* 把待播对白'));
for(const file of ['art-sprites','voice/catalog','people','screening','rhythm-stories','rhythm-letters',
                    'rhythm-shorts','rhythm-book','rhythm-memories'])run(read(file+'.js'));
const {WCRhythmBook:book,WCRhythmShorts:shorts,WCPeople:people}=ctx;
const rows=[],ids=new Set(),scenes=[];
function add(section,title,key,phase,choice,lines,options={}){
  const scope=options.voiceKey||'plot:'+(options.voiceScene||key);
  scenes.push({section,title,key,phase,choice,scope,lines});
  const file=(options.voiceScene||key).replace(/[^a-z0-9_]/ig,'_').toLowerCase();
  for(const [idx,line] of lines.entries()){
    const prefix=options.speaker?null:line.match(/^([^：]{1,5})：/);
    let who=options.speaker||prefix?.[1];
    if(!who||who==='旁白')continue;
    who=options.voiceCast?.[who]||who;
    if(who==='我')who='旺财';
    const text=line.slice(prefix?prefix[0].length:0);
    assert(text.trim());
    const actual=book.voice(scope,who,text);
    const match=ctx.WC_VOICES.find(c=>c.scope===actual&&c.who===who&&c.text===text);
    const row=rows.find(r=>r.scope===scope&&r.who===who&&r.text===text);
    const at={section,title,phase,choice,number:idx+1};
    if(row){row.uses.push(at);continue;}
    const name='soft_'+file+'_'+String(idx+1).padStart(2,'0');
    const id=ids.has(name)?name+'_b':name;
    assert(!ids.has(id),id);ids.add(id);
    rows.push({id,scope,who,text,voiced:match?.id||null,uses:[at]});
  }
}
const capture=(section,ep,phase,choice)=>{
  const p=book.page(ep,phase,choice);
  if(p?.lines?.length)add(section,ep.title,ep.key,phase,choice,p.lines,p.options);
};
for(const job of book.jobs()){
  const {key,title,ep,main,letter}=job;
  const section='第'+(job.index+1)+'话';
  for(const phase of ['before','after']){
    if(ep)for(const choice of [0,1])capture(section,ep,phase,choice);
    else add(section,title,key,phase,null,main[phase],{voiceScene:key==='c1d2'&&phase==='after'?'chenmoPickup':'rhythm_'+(main.scope||key)+'_'+phase});
  }
  if(letter)for(const choice of [0,1])capture('来信',people.find(letter),'after',choice);
}
capture('手办铺',people.figureIntro,'after',0);
for(const item of shorts.stories){
  if(item.archive){
    for(const phase of ['before','after']){
      const s=ctx.WCRhythmArchive[item.archive];
      add('街坊番外',item.title,item.archive,phase,null,s[phase],{voiceScene:'rhythm_'+item.archive+'_'+phase});
    }
    continue;
  }
  for(const choice of [0,1]){
    const p=shorts.page(item,choice);
    add('街坊番外',item.title,item.key,'short',choice,p.lines,p.options);
  }
}
// 手记包含旧剧情的动态调用，按软核分支枚举，避免带入经营专属台词。
const mobile=read('misc-mobile-dialog.js');
run(mobile.slice(mobile.indexOf('window.CHAT_SCENES={'),mobile.indexOf('/* 同一时刻')));
for(const [a,b] of [['const lockLine=', 'const steps='],['let _tmpPlotSeq=0;','function playPlotEvent(evId,'],
                     ['const OPTIONS=[','function chooseDifficulty('],
                     ['function showCaseResult(after)','/* ---- B站：'],
                     ['function playVideoStory(withChenmo,done)','function openVideoStory('],
                     ['A.readCafe=showCase;','/* 换件、清灰、装系统']])run(piece(a,b));
for(const [job,key,title,phase] of book.extras){
  if(phase==='embedded'&&ctx.WCRhythmStories[job]?.scope)continue;
  ctx.playChatScene=(id,next,options={})=>{
    const sc=ctx.CHAT_SCENES[id];
    const messages=(options.lines||sc.lines).map(([side,text])=>side==='nar'?text:
      (side==='me'?'我':sc.who)+'：'+text);
    add('微信',title,id,'message',null,messages,{
      voiceKey:options.voiceScope||'chat:'+id,voiceScene:id
    });
    next();return true;
  };
  ctx.playPlotEvent=(id,next,end=[])=>{
    const event=ctx.WCRhythmMemories.adapt(id,ctx.events[id]);
    add('开店手记',title,id,'memory',null,event.lines.concat(end),event);next();return true;
  };
  let calls=0;
  book.side(key,()=>calls++);
  assert.equal(calls,1,key);
}
assert.equal(book.jobs().length,42);
assert.equal(new Set(scenes.filter(e=>e.phase==='message').map(e=>e.key)).size,5);
assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
// 在测试里重用与导出台本相同的剧本和临时舞台，避免手抄出第三份剧情。
export {ctx,read,rows,book,people,shorts,run,state};
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  console.log(JSON.stringify(process.argv.includes('--scenes')?scenes:rows,null,2));
}
