// 组合测试只替换舞台绘制和谱面输入，保留正常进入、读完、结算后续和选项函数。
// 浏览器中断点恢复和声音另由 rhythm-client.js 覆盖。
import assert from 'node:assert/strict';
import {ctx,read,rows,book,people,shorts,run,state} from '../tools/rhythm-lines.mjs';
const gameScript=read('rhythm.js');
const src=(a,b)=>{
 const st=gameScript.indexOf('  function '+a+'('),ed=gameScript.indexOf('  function '+b+'(',st+1);assert(st>=0&&ed>st);
 return gameScript.slice(st,ed);
};
let completed=0, reads=[], episodes=[];
const missing=[], paths=new Set();
const seen=new Set();
const idsRef=new Map(rows.map(e=>[[e.scope,e.who,e.text].join('|'),e]));
const routes=['seat','pencil','studio','lesson','night','drawer'];
const noop=()=>{};
Object.assign(ctx,{
 StoryReader:{stop:noop}, Scene:{begin:noop,end:noop},
 WCFigure:{releaseNote(){return ''},decorate:noop}, toast:noop,
 store:noop,ui:{choose:noop,details(job,r){if(!job.extra)assert(r.heard[job.key]&&!r.reading,job.key);},shell:noop,rowArt:{}},
});
run(read('figure-neighbors.js'));
ctx.__GRAMO.G=()=>({intro:true});ctx.__GRAMO.sync=noop;
ctx.document.getElementById=id=>id==='rhHome'?{}:null;
ctx.WCVideoPost={play:(host,done)=>{reads.push('video');done()}};
run(`
let root={dataset:{},querySelector:()=>null},r,choiceHandler,extra,tab,stage,screen,fromSettings,fromList;
const jobs=WCRhythmBook.jobs(),book=WCRhythmBook,current=()=>jobs[r.cursor];
const view=kind=>{screen=kind};
${src('restoreChapters','start')}
${src('home','refresh')}
${src('select','perform')}
${src('remember','letter')}
window.WCRhythm={active:true,bookmark};
window.qa={migrate:()=>restoreChapters(true),recall:catchup,reset(u){r=u;extra=choiceHandler=null;screen=tab=''},start:()=>home(),resume:()=>r.pending?handOver():home(),choose(n){choiceHandler(n)},get pick(){return !!choiceHandler},get screen(){return screen},jobs,finish:()=>handOver()};
`);
const {qa}=ctx;
function observe(scope,name,lines,chat=false,cast={}){
  reads.push(name);
  const mark=ctx.WCRhythm.bookmark();
  if(mark)mark.at(Math.max(1,lines.length));
  episodes.push({scope,name,lines:lines.slice(),chat});
  for(const line of lines){
    assert(typeof line==='string'&&line.trim()&&!/undefined|\[object Object\]/.test(line),name+' '+line);
    assert(!/(去工作台|装机步骤|打开仓库|选择难度|检查按钮|去商店买|结算工单|按下交付|点击.{0,5}装机|店内性能参考|打开[「」]?(?:工作台|单据)|还剩.{1,6}营业日|应付账款)/.test(line),line);
    const m=line.match(/^([^：]{1,5})：(.+)$/);
    if(!m||m[1]==='旁白')continue;
    const identity=[scope,m[1]==='我'?'旺财':cast[m[1]]||m[1],m[2]].join('|');
    const v=idsRef.get(identity);
    if(!v)missing.push(identity);else seen.add(v.id);
  }
}
ctx.playChatScene=(id,next,opts={})=>{
 const sc=ctx.CHAT_SCENES[id], lines=(opts.lines||sc.lines).map(([side,text])=>side==='nar'?text:(side==='me'?'我':sc.who)+'：'+text);
 observe(opts.voiceScope||'chat:'+id,id,lines,true);next();return true;
};
ctx.playPlotEvent=(id,next,end=[])=>{
 const ev=ctx.WCRhythmMemories.adapt(id,ctx.events[id]);
 const k=ev.voiceScene||id;
 observe(ev.voiceKey||'plot:'+k,k,ev.lines.concat(end),false,ev.voiceCast);next();return true;
};

assert.deepEqual(Array.from(qa.jobs.filter(j=>book.prompt(j.ep)),j=>j.key),routes);
for(let route=0;route<2**routes.length;route++){
 const r={cursor:0,choices:{},heard:{},level:route%4,read:{},best:{},plays:0};
 const bit=k=>(route>>routes.indexOf(k))&1;
 const pick=()=>{assert(qa.pick);qa.choose(bit(qa.jobs[r.cursor].key));};
 state.journal={total:0,completed:{}};
 state.story={flags:{gpuWon:true,reopenDay:1},done:{}};state.life={};state.cash=0;state.day=1;state.date='2027-01-04';
 qa.reset(r);reads=[]; episodes=[]; qa.start();
 for(const job of qa.jobs){
   const i=job.index;
   if(qa.pick){assert(job.ep?.routes);pick();}
   assert.equal(qa.screen,'menu','before '+job.key+' '+qa.screen);
   assert.equal(r.cursor,i);
   assert.equal(r.heard[job.key],true);
   assert.equal(state.journal.total,i);
   assert(!r.pending&&!r.reading);
   reads.push('beat'+(i+1));episodes.push({song:i+1,title:job.title});
   r.pending={key:job.key,level:r.level};qa.finish();
   if(qa.pick&&r.cursor===i){assert(job.key==='night');pick();}
   assert.equal(r.cursor,i+1,job.key);
   assert.equal(state.journal.total,i+1);
   if(job.letter)assert(state.journal.completed[job.letter]);
   for(const [,id]of book.extras.filter(([k])=>k===job.key))assert(r.read[id],id);
   assert.equal(state.cash,0);
   completed++;
 }
 assert.deepEqual(Object.keys(r.choices),routes);
 assert.equal(Object.keys(r.read).length,book.extras.length);
 assert.equal(Object.keys(state.journal.completed).length,25);
 assert.equal(qa.screen,'menu');
 for(const key of routes)assert.equal(state.journal.completed[key].choice,bit(key));
 for(const [k,ks] of Object.entries({seat:['album','window'],pencil:['proof','lamp'],studio:['encore'],lesson:['backup','credits'],drawer:['tape','handle']})){
   for(const id of ks)assert.equal(state.journal.completed[id].choice,bit(k),id);
 }
 const opening=JSON.stringify(episodes.filter(z=>!z.song));
 const unlocked=book.sequence(qa.jobs,r,state.journal.completed);
 const temp={episodes,reads};reads=[];episodes=[];
 let passed=0;
 const pristine=JSON.stringify({state,r});
 for(const st of unlocked)st.play(()=>passed++);
 assert.equal(passed,unlocked.length);
 assert.equal(JSON.stringify(episodes),opening,route+' serial full text mismatch');
 assert.equal(JSON.stringify({state,r}),pristine,'serial changed original state');
 episodes=temp.episodes;reads=temp.reads;
 const early=reads.slice(0,reads.indexOf('beat3')+1);
 assert.deepEqual(early,['opening','chat_chenmo_d1','rhythm_c1d1_before','beat1','rhythm_c1d1_after','robberyCase','policeCaseVisit','chat_chenmo','cafe','case','reopen','mojie2','chat_chenmo_gpu','rhythm_c1d2_before','beat2','chenmoPickup','videoIntro','video','lockShop','rhythm_c1d3_before','beat3']);
 assert.equal(reads.filter(k=>k.startsWith('chat_')).length,5);
 assert.equal(shorts.unlocked(r,qa.jobs,state).length,21);
 state.life.figures={wangcai:true,ama:true};
 assert.equal(shorts.unlocked(r,qa.jobs,state).length,22);
 state.life.catTogether=true;
 assert.equal(shorts.unlocked(r,qa.jobs,state).length,23);
 for(const item of shorts.stories)shorts.read(item,noop);
 book.part(people.figureIntro,'after',0,noop);
 paths.add(JSON.stringify(episodes));
}
assert.equal(paths.size,2**routes.length);
// 过渡版的旧档。停在原来故事中途的玩家先读完当时的下半场，
// 再补看新剧情。已打过的关卡、付款、解锁、旧版语音 ID 保持原有含义。
for(const [key,archive] of Object.entries(ctx.WCRhythmArchive)){
  const i=qa.jobs.findIndex(j=>j.key===key),replacement=qa.jobs[i].main;
  state.story={flags:{gpuWon:true,reopenDay:1},done:{}};
  state.journal={total:i,completed:{}};state.life={};state.cash=374;
  const r={cursor:i,choices:{},heard:{[key]:true},level:2,read:{},best:{},plays:8,
    pending:{key,level:2},reading:{key,phase:'after',line:1},serial:{key:key+'/after',line:5}};
  qa.reset(r);reads=[];episodes=[];
  qa.migrate();qa.migrate();
  assert.equal(r.cameo,key);
  assert.equal(r.serial.key,key+'/before');
  assert.equal(qa.jobs[i].main,archive);
  qa.resume();
  assert(reads.includes('rhythm_'+key+'_after'));
  assert(!reads.includes('rhythm_'+replacement.scope+'_after'));
  assert(!r.cameo&&!r.pending&&!r.read[replacement.scope]&&r.read['short_from_'+key]);
  assert.equal(qa.jobs[i].main,replacement);
  assert.equal(state.journal.total,i+1);
  assert.equal(r.cursor,i+1);assert.equal(r.plays,8);assert.equal(state.cash,374);
  assert(book.unread(qa.jobs,r).some(e=>e[1]===replacement.scope));
}
{
  const order=Array.from(ctx.WCCourtyard.order);
  const expected=['rhythm_shadow_before','rhythm_shadow_after','rhythm_tea_ride','rhythm_yard','rhythm_curtain'];
  for(let n=0;n<=order.length;n++){
    const r={cursor:42,level:0,best:{},choices:{},heard:{},read:{}};
    for(const [,id]of book.extras)if(!order.slice(n).includes(id))r.read[id]=1;
    qa.reset(r);reads=[];episodes=[];
    state.journal={total:42,completed:{night:{choice:n%2}}};
    qa.migrate();
    qa.recall('curtain');
    assert.deepEqual(reads,expected.slice(n?Math.min(n+1,4):0));
    assert.deepEqual(Object.keys(ctx.WCCourtyard.photos(r)),['teaRide','curtain']);
    assert.equal(book.unread(qa.jobs,r).length,0);
    assert.equal(state.journal.total,42);assert.equal(state.cash,374);
    assert.equal(episodes.at(-1).lines[0].includes('出租车'),!!(n%2));
  }
}
assert.deepEqual(missing,[]);
assert.deepEqual(rows.filter(v=>!seen.has(v.id)).map(v=>v.id),[]);
console.log(paths.size+' 条路线，'+completed+' 次章节交接，连读与正常剧情一致，覆盖 '+seen.size+' 句对白');
