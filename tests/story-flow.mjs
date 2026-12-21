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
${src('home','refresh')}
${src('select','perform')}
${src('remember','letter')}
window.WCRhythm={active:true,bookmark};
window.qa={reset(u){r=u;extra=choiceHandler=null;screen=tab=''},start:()=>home(),resume:()=>r.pending?handOver():home(),choose(n){choiceHandler(n)},get pick(){return !!choiceHandler},get screen(){return screen},jobs,finish:()=>handOver()};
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
 assert.equal(shorts.unlocked(r,qa.jobs,state).length,18);
 state.life.figures={wangcai:true,ama:true};
 assert.equal(shorts.unlocked(r,qa.jobs,state).length,19);
 state.life.catTogether=true;
 assert.equal(shorts.unlocked(r,qa.jobs,state).length,20);
 for(const item of shorts.stories)shorts.read(item,noop);
 book.part(people.figureIntro,'after',0,noop);
 paths.add(JSON.stringify(episodes));
}
assert.equal(paths.size,2**routes.length);
assert.deepEqual(missing,[]);
assert.deepEqual(rows.filter(v=>!seen.has(v.id)).map(v=>v.id),[]);
console.log(paths.size+' 条路线，'+completed+' 次章节交接，连读与正常剧情一致，覆盖 '+seen.size+' 句对白');
