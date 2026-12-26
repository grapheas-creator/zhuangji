/* 可独立 node tests/rhythm-score.js。模拟输入走游戏的实时时钟接口。 */
'use strict';
const assert=require('node:assert/strict');
if(typeof window==='undefined'){
  global.window=global;
  require('../wc/assets/rhythm-maps.js');
  require('../wc/assets/rhythm-score.js');
}
const B=window.WCBeat;
function trace(page,delta=0,options={}){
  const game=B.create(page);
  const keys=[];
  for(const [i,n] of page.notes.entries()){
    if(options.skip?.(i))continue;
    const hand=options.flipped?1-n.hand:n.hand;
    const t=n.at+delta;
    if(n.kind==='catch')continue;
    keys.push([t,hand,'down']);
    if(n.kind==='flick'&&!options.early)keys.push([t+.026,hand,'flick']);
    if(n.kind==='slide'&&!options.early&&!options.skip?.(i+1)){
      keys.push([n.end+delta,hand,'cross']);
    }
    const end=n.hold||n.kind==='slide'?n.end+delta:t+.032;
    keys.push([options.early?t+.032:end+(n.kind==='slide'?.02:0),hand,'up']);
  }
  keys.sort((a,b)=>a[0]-b[0]||(a[2]==='up'?-1:1));
  const down=new Set();
  for(const [at,h,act] of keys){
    if(act==='down'){
      assert(!down.has(h),'同一时刻同一手有两个按键');
      down.add(h);
    }else if(act==='up')down.delete(h);
    game[act](h,at);
  }
  const result=game.finish();
  assert.equal(result.hits+result.miss,page.notes.length);
  assert.deepEqual(game.finish(),result);
  assert.equal(game.down(0,0),false);
  return result;
}
assert.equal(B.suggestOffset([81,86,92,89,94,257]),90);
assert.equal(B.suggestOffset([-116,-125,-123,-117,-119]),-120);
assert.equal(B.suggestOffset([40,46,39,41]),null);
assert.equal(B.suggestOffset([0,83,-110,-200,213,55]),null);
let count=0;
for(const [song,track] of Object.entries(B.songs)){
  for(let level=0;level<4;level++){
    const page=B.sheet(song,level), n=page.notes.length;
    count+=n;
    const perfect=trace(page);
    assert.equal(perfect.score,1000000);
    assert.equal(perfect.grade,'AP');
    assert.equal(perfect.pay,B.ceiling(page));
    assert.equal(perfect.best,n);
    if(!level){
      assert.equal(trace(page,0,{flipped:true}).perfect,n);
      assert(!page.notes.some(note=>note.both||note.hold));
    }else{
      assert(trace(page,0,{early:true}).miss>0);
      assert.equal(page.notes.some(note=>note.both),level>=2);
    }
    for(const [type,tier] of [['flick',1],['lift',2],['slide',3],['catch',3]]){
      assert.equal(page.notes.some(n=>n.kind===type),level>=tier,song+' '+level+' '+type);
    }
    const [a,b]=page.mode.windows;
    assert.equal(trace(page,-a/1000).perfect,n);
    let previous=perfect.pay;
    for(const offset of [a+4,b+5]){
      const r=trace(page,offset/1000);
      assert(r.pay<previous&&r.pass);
      previous=r.pay;
    }
    const zero=trace(page,0,{skip:()=>true});
    assert.equal(zero.pay,0);
    const spam=B.create(page);
    for(let t=0;t<page.duration;t+=.032){
      for(const hand of [0,1]){spam.down(hand,t);spam.up(hand,t);}
    }
    assert.equal(spam.finish().pay,0);
    for(let from=0;from<track.bars;from+=4){
      const clip=B.sheet(song,level,from,Math.min(8,track.bars-from));
      assert(clip.notes.every(x=>x.at>=0&&x.end<=clip.duration+1e-6));
      assert.equal(trace(clip).pay,B.ceiling(clip));
    }
  }
}
console.log(Object.keys(B.songs).length+' 首，'+count+' 个音符，分段、长按、判定和报酬验证通过');

// 固定 01461 的旺财完整输入序列。每个故事剪辑都可按原方式演奏。
const beginner=Object.entries(B.songs).filter(([,s])=>!s.chapter).map(([k,s])=>[k,s.notes[0]]);
assert.equal(require('node:crypto').createHash('sha256').update(JSON.stringify(beginner)).digest('hex'),
  '978612c41cbfa81a5ce5813cad675b852bb5785608d2167809eb3b787b40f147');
// 01467 的 34 首委托曲也保留全部旺财档落点和左右手。
const streetBeginner=Object.entries(B.songs).filter(([,s])=>s.chapter).map(([k,s])=>[k,s.notes[0]]);
assert.equal(require('node:crypto').createHash('sha256').update(JSON.stringify(streetBeginner)).digest('hex'),
  '1ab5f4f74f7c33de9b18b2ccc16a6028229523bda5499e994f86df4c528285c3');
const book=require('node:fs').readFileSync(require.resolve('../wc/assets/rhythm-book.js'),'utf8');
const cuts=Array.from(book.matchAll(/^\s*\['(\w+)',\s*'(\w+)',\s*(\d+),\s*(\d+)[,\]]/gm));
assert.equal(cuts.length,42);
assert.equal(new Set(cuts.map(x=>x[2])).size,42);
assert.equal(Object.keys(B.songs).length,42);
for(const [,key,song] of cuts){
  const track=B.songs[song];
  if(!track.chapter)continue;
  assert.equal(key,track.chapter);
  const page=B.sheet(song);
  assert(page.duration>54&&page.duration<67);
  assert.equal(B.ceiling(page),Math.round(125*page.duration));
  assert.equal(page.bpm,track.bpm);
  for(let i=1;i<4;i++)assert(track.notes[i].length>track.notes[i-1].length);
}
for(const [song,track] of Object.entries(B.songs))cuts.push([null,song,song,0,track.bars]);
assert.deepEqual(Object.keys(B.songDifficulty).sort(),Object.keys(B.songs).sort());
assert.equal(new Set(Object.values(B.songDifficulty)).size,4);
global.WCAudio={tracks:{},levels:{music:1}};
require('../wc/assets/rhythm-ui.js');
const scoreKey=window.WCRhythmUI.storageKey;
const firstStreet={key:'c1d4',song:'invite'},freeStreet={key:'song_invite',song:'invite'};
assert.equal(scoreKey(firstStreet,0),'c1d4_0_invite');
assert.equal(scoreKey(freeStreet,0),'song_invite_0');
for(let level=1;level<4;level++){
  assert.equal(scoreKey({key:'song_title',song:'title'},level),'song_title_'+level+'_v4');
  assert.equal(scoreKey(firstStreet,level),'c1d4_'+level+'_invite_v4');
  assert.equal(scoreKey(freeStreet,level),'song_invite_'+level+'_v4');
  const best={c1d4_0:{grade:'B'},['c1d4_'+level+'_invite']:{grade:'A'}};
  const detail=()=>window.WCRhythmUI.details({...firstStreet,index:4,from:0,bars:12},{level,best},false);
  assert(detail().includes('旧谱 A'));
  best['c1d4_'+level+'_invite_v3']={grade:'S'};
  assert(detail().includes('旧谱 S'));
  best[scoreKey(firstStreet,level)]={grade:'S'};
  assert(detail().includes('最佳 S')&&!detail().includes('旧谱'));
}
for(const [,key,song,start,bars] of cuts){
  const rating=B.songDifficulty[song];
  for(let i=0;i<4;i++){
    const page=B.sheet(song,i,+start,+bars);
    const html=window.WCRhythmUI.details({key,song,from:+start,bars:+bars,index:0},
      {level:i,best:{}},false);
    assert(html.includes('data-difficulty="'+rating+'"'),key);
    assert.deepEqual([...html.matchAll(/<i>(◆+)<\/i>/g)].map(m=>m[1]),['◆','◆◆','◆◆◆','◆◆◆◆']);
    assert(!/Lv\.|个音符|亮线|轻点|点按|按住|击打/.test(html),key);
    assert(html.includes(page.bpm+' BPM')&&html.includes(page.meter));
    assert.equal(page.percussion,(song==='night'&&i>0)||(['report','story'].includes(song)&&i>1));
    assert.equal(trace(page).grade,'AP',key);
    assert.equal(B.goal(100,i),[20,54,70,85][i]);
  }
}

// Only the original finger may finish a stroke. Test bad input as well as
// perfect traces, including crossing early and failing to stay on the lane.
function unit(kind){
  for(const key in B.songs){
    const page=B.sheet(key,3);
    const i=page.notes.findIndex(n=>n.kind===kind);
    if(i<0)continue;
    const notes=page.notes.slice(i,i+(kind==='slide'?2:1));
    const {at,hand,end}=notes[0];
    const game=B.create({...page,notes});
    game.down(hand,at);
    return {game,at,hand,end};
  }
  throw new Error('找不到动作 '+kind);
}
for(const which of ['touch','late','other','cancel','hit']){
  const {game,at,hand}=unit('flick');
  if(which==='late')game.flick(hand,at+.18);
  if(which==='other')game.flick(1-hand,at+.055);
  if(which==='hit')game.flick(hand,at+.055);
  game.up(hand,at+.19,which==='cancel');
  assert.equal(game.finish().perfect,Number(which==='hit'));
}
for(const dt of [-.18,-.052,.012,.06,.14,Infinity]){
  const {game,end,hand}=unit('lift');
  if(isFinite(dt))game.up(hand,end+dt);
  const result=game.finish();
  assert.equal(result.perfect,Number(Math.abs(dt)<=.03));
  assert.equal(result.miss,Number(Math.abs(dt)>.085));
}
for(const which of ['gap','two','late','cross','stay','cancel','back']){
  const {game,at,end,hand}=unit('slide');
  if(which==='gap')game.up(hand,at+.02);
  if(which==='two')game.down(1-hand,end);
  if(which==='late')game.cross(hand,end+.135);
  if(which==='cross')game.cross(hand,end);
  if(['stay','back','cancel'].includes(which))game.cross(hand,at+.04);
  if(which==='back')game.cross(hand,at+.07,false);
  if(which==='cancel')game.up(hand,at+.08,true);
  game.up(hand,end+.04);
  const result=game.finish();
  assert.equal(result.perfect,which==='cross'||which==='stay'?2:1);
  assert.equal(result.hits+result.miss,2);
}
// The public player, game labels and difficulty filters have one catalogue.
const fs=require('node:fs'),vm=require('node:vm');
const listing=vm.runInNewContext(fs.readFileSync(require.resolve('../music/tracks.js'),'utf8')+'\nsongs');
const mixer=fs.readFileSync(require.resolve('../wc/assets/audio.js'),'utf8');
assert.equal(listing.length,42);
assert.equal(new Set(listing.map(r=>r.bpm)).size,listing.length);
assert.equal(new Set(listing.map(r=>r.title)).size,listing.length);
for(const [i,r] of listing.entries()){
  const song=r.id,p=B.sheet(song);
  assert.equal(cuts[i][2],song);
  assert.equal(r.rank,B.songDifficulty[song]);
  assert.equal(r.meter,p.meter);
  assert.equal(r.style,p.genre);
  assert.equal(r.bpm,p.bpm);
  assert(Math.abs(r.duration-p.duration)<.001);
  if(B.songs[song].title)assert.equal(r.title,B.songs[song].title);
  else assert(mixer.includes(song+":'"+r.title+"'"));
}
