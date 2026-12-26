/* 节奏装机。计时 / 判定 / 报酬共用同一份小节谱，和屏幕刷新率无关。 */
window.WCBeat=(()=>{
  'use strict';
  const levels=[
    {name:'旺财',windows:[95,165,240],travel:1.86,rate:1},
    {name:'墨桀',windows:[63,108,154],travel:1.52,rate:1.12},
    {name:'某菇',windows:[45,81,115],travel:1.32,rate:1.28},
    {name:'486',windows:[30,57,85],travel:1.1,rate:1.5}
  ];
  const beat=WCRhythmMaps.step*4, bar=beat*4;
  const songs=WCRhythmMaps.songs;
  function timing(song){
    const track=songs[song], bpm=track.bpm||60/beat;
    // 一段谱仍用 16 个位置存储。圆舞曲的一段是两小节，复拍子以附点四分音符为一拍。
    const pulse=60/bpm, count=track.grid?track.grid[16]/480:4;
    return {bpm,beat:pulse,count,bar:pulse*count,step:pulse*count/16,
      beats:track.beats||4,meter:track.meter||'4/4',genre:track.genre||''};
  }
  // 按完整乐曲的节奏、乐句变化和持续时间评定。同曲的节选和四档共用。
  const songDifficulty=Object.freeze({
    night:'简单',    // 短曲，低音的脉搏清楚
    report:'简单',   // 钢琴短句按规律反复
    cafe:'适中',     // 半拍停顿后再接回主拍
    ticket:'适中',   // 节拍规整，重音在乐句间变化
    title:'较难',    // 从平缓前奏进入密集副歌
    story:'较难',    // 吉他 3+3+2 与正拍交错
    encore:'较难',   // 独奏后逐层加入声部
    shop:'挑战',     // 48 小节，副歌切分连续出现
    ...Object.fromEntries(Object.entries(songs).filter(([,t])=>t.rank).map(([id,t])=>[id,t.rank]))
  });
  function sheet(song,level=0,from=0,bars=songs[song].bars-from){
    const mode=levels[level], track=songs[song];
    if(!mode||!track||!Number.isInteger(from)||!Number.isInteger(bars)||
      from<0||bars<1||from+bars>track.bars)throw new Error('谱面段落无效');
    const clock=timing(song), {bar,beat,step}=clock, {grid,swing=0}=track;
    // 与离线演奏共用同一个摇摆网格。长按尾部也要按实际拍位换算。
    const time=t=>grid?Math.floor(t/16)*bar+grid[t%16]*beat/480:
      (t+Math.min(t%4,4-t%4)*swing)*step;
    const notes=[],moves=new Map();
    for(const m of track.moves[level])moves.set(m>>2,m&3);
    for(const v of track.notes[level]){
      const tick=Math.floor(v/32)-16*from;
      if(tick<0||tick>=bars*16)continue;
      const at=time(tick), hand=v>>4&1, hold=v&15;
      const both=notes.length&&notes.at(-1).at===at;
      if(both)notes.at(-1).both=true;
      const move=moves.get(v>>4);
      let kind=move?['','flick','lift','slide'][move]:hold?'hold':'tap';
      if(notes.at(-1)?.kind==='slide'){
        // 滑轨的头尾是同一乐句里相邻的两个拍位，截取章节也成对保留。
        kind='catch';
        notes.at(-1).end=at;
      }
      const n={at,hand,end:time(tick+hold),hold:hold>0,both:!!both,kind};
      if(kind==='catch')n.sourceAt=notes.at(-1).at;
      notes.push(n);
    }
    const duration=bars*bar;
    return {notes,song,level,mode,from,bars,...clock,start:from*bar,duration,
      percussion:level>=track.percussionFrom};
  }
  const goal=(n,level)=>Math.ceil(n*[20,54,70,85][level]/100);
  // 旧曲每 2.4 秒 300，变速曲按相同的每秒报酬结算。
  const ceiling=page=>Math.round(125*page.duration*page.mode.rate);
  function tally(page,stats){
    const {perfect,good,ok,best,extra}=stats, total=page.notes.length;
    const hits=perfect+good+ok;
    // 偶尔碰到屏幕边缘可以忽略。连续乱按不能代替对拍。
    const noise=Math.max(0,extra-Math.ceil(total*.08));
    const weighted=Math.max(0,perfect*100+good*74+ok*40-noise*36);
    const accuracy=weighted/(100*total);
    const score=Math.round(1e6*(.92*accuracy+.08*best/total));
    const pass=hits>=goal(total,page.level)&&(page.level===0?hits>noise*.3:
      noise<=hits*[0,.55,.4,.25][page.level]);
    const max=ceiling(page), pool=Math.round(max*.68), chain=Math.round(max*.08);
    const base=pass?max-pool-chain:0;
    const bonus=pass?Math.round(pool*accuracy):0;
    const streak=pass?Math.round(chain*best/total):0;
    const grade=!pass?'—':score===1e6?'AP':score>=950000?'S':score>=850000?'A':score>=700000?'B':'C';
    return {...stats,total,hits,pass,accuracy,score,grade,base,bonus,streak,pay:base+bonus+streak,max};
  }
  // 以点击和发声的偏差中位数校准，忽略个别误触。样本分散时请玩家重试。
  function suggestOffset(samples){
    if(samples.length<5||samples.some(t=>!Number.isFinite(t)))return null;
    const median=arr=>{
      const a=arr.slice().sort((x,y)=>x-y),i=Math.floor(a.length/2);
      return (a[i]+a[a.length-1-i])/2;
    };
    const center=median(samples);
    const stable=samples.filter(t=>Math.abs(t-center)<=70);
    if(stable.length<Math.max(5,Math.ceil(samples.length*.6)))return null;
    return Math.max(-300,Math.min(300,Math.round(median(stable)/10)*10));
  }
  function create(page,feedback=()=>{}){
    const notes=page.notes.map(note=>({...note,state:'open'}));
    const stats={perfect:0,good:0,ok:0,miss:0,combo:0,best:0,extra:0};
    const keys=[null,null], [a,b,c]=page.mode.windows;
    let first=0,finished=false;
    const grade=dt=>dt<=a+1e-6?'perfect':dt<=b+1e-6?'good':dt<=c+1e-6?'ok':'miss';
    function mark(note,result){
      if(note.state==='done')return;
      const key=note.kind==='catch'?1-note.hand:note.hand;
      if(keys[key]===note)keys[key]=null;
      note.state='done';
      stats[result]++;
      stats.combo=result==='miss'?0:stats.combo+1;
      stats.best=Math.max(stats.best,stats.combo);
      while(notes[first]?.state==='done')first++;
      feedback(note,result,stats);
    }
    function advance(now){
      if(finished)return;
      for(let i=first;i<notes.length;i++){
        const n=notes[i];
        if(n.at>now)break;
        if(n.state==='done')continue;
        if(n.state==='open'||n.state==='crossing'){
          if((now-n.at)*1000>c+1e-6)mark(n,'miss');
        }else if(n.state==='flicking'){
          if(now-n.began>.165)mark(n,'miss');
        }else if(n.state==='arrived')mark(n,'perfect');
        else if(n.kind==='lift'){
          if((now-n.end)*1000>c+1e-6)mark(n,'miss');
        }else if(now>=n.end)mark(n,n.grade);
      }
    }
    function stray(hand,now){
      if(now>=0&&first<notes.length){
        stats.extra++;
        if(stats.extra>Math.ceil(notes.length*.08))stats.combo=0;
        feedback({hand},'empty',stats);
      }
      return false;
    }
    // An upward stroke is timed at touchdown. A stationary tap cannot finish it.
    function flick(hand,now){
      advance(now);
      const n=keys[hand];
      if(n?.state!=='flicking'||now<n.began)return false;
      mark(n,n.grade);
      return true;
    }
    // The second head of a slide is only reachable from the original finger.
    // Reaching the next lane early is fine if the player stays until the beat.
    function cross(hand,now,inside=true){
      advance(now);
      const dest=keys[hand];
      if(dest?.kind!=='catch')return false;
      if(now<dest.at)dest.state=inside?'arrived':'crossing';
      else if(inside)mark(dest,grade((now-dest.at)*1000));
      return true;
    }
    function down(hand,now,upstroke=false){
      if(finished)return false;
      advance(now);
      if(keys[hand])return false;
      let best=null,diff=c+1e-6,index=-1;
      for(let i=first;i<notes.length;i++){
        const n=notes[i];
        if(n.at>now+c/1000+1e-7)break;
        if(n.state!=='open'||n.kind==='catch'||page.level>0&&n.hand!==hand)continue;
        const dt=Math.abs((now-n.at)*1000);
        if(dt<=diff){diff=dt;best=n;index=i;}
      }
      if(!best||upstroke&&best.kind!=='flick')return stray(hand,now);
      best.grade=grade(diff);
      best.diff=diff;
      if(best.kind==='flick'&&!upstroke){
        best.state='flicking';
        best.began=now;
        keys[hand]=best;
      }else if(best.kind==='slide'){
        const dest=notes[index+1];
        dest.state='crossing';
        keys[hand]=dest;
        mark(best,best.grade);
      }else if(best.hold){
        best.state='held';
        keys[hand]=best;
        feedback(best,'held',stats);
      }else mark(best,best.grade);
      return true;
    }
    function up(hand,now,cancel=false){
      if(finished)return;
      advance(now);
      const n=keys[hand];
      if(!n)return;
      if(cancel||n.state==='flicking'||n.state==='crossing')return mark(n,'miss');
      if(n.state==='arrived')return mark(n,grade((n.at-now)*1000));
      const left=(n.end-now)*1000;
      if(n.kind==='lift')mark(n,grade(Math.max(Math.abs(left),n.diff)));
      else mark(n,left<=a+1e-6?n.grade:left<=c+1e-6?'ok':'miss');
    }
    function finish(){
      advance(Infinity);finished=true;
      return tally(page,stats);
    }
    return {advance,down,up,flick,cross,finish,notes,stats,keys,get first(){return first;}};
  }
  return {levels,songs,songDifficulty,beat,bar,timing,sheet,goal,ceiling,tally,create,suggestOffset};
})();
