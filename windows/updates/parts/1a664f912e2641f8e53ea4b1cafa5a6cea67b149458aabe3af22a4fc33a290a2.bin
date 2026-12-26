/* 节奏装机。计时 / 判定 / 报酬共用同一份小节谱，和屏幕刷新率无关。 */
window.WCBeat=(()=>{
  'use strict';
  const levels=[
    {name:'旺财',help:'跟着左右轻点，点哪边都算',windows:[95,165,240],travel:1.86,rate:1},
    {name:'墨桀',help:'左右换手，长音按到尾',windows:[72,124,174],travel:1.58,rate:1.12},
    {name:'某菇',help:'双押、切分与单手长按',windows:[52,96,136],travel:1.39,rate:1.28},
    {name:'486',help:'密集连打与交替双押',windows:[36,68,100],travel:1.18,rate:1.5}
  ];
  const beat=WCRhythmMaps.step*4, bar=beat*4;
  const songs=WCRhythmMaps.songs;
  function timing(song){
    const track=songs[song], bpm=track.bpm||60/beat;
    const step=track.bpm?15/bpm:WCRhythmMaps.step;
    return {bpm,step,beat:step*4,bar:step*16};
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
    const {step,beat,bar,bpm}=timing(song), swing=track.swing||0;
    // 与离线演奏共用同一个摇摆网格。长按尾部也要按实际拍位换算。
    const time=t=>(t+Math.min(t%4,4-t%4)*swing)*step;
    const notes=[];
    for(const v of track.notes[level]){
      const tick=Math.floor(v/32)-16*from;
      if(tick<0||tick>=bars*16)continue;
      const at=time(tick), hand=v>>4&1, hold=v&15;
      const both=notes.length&&notes.at(-1).at===at;
      if(both)notes.at(-1).both=true;
      notes.push({at,hand,end:time(tick+hold),hold:hold>0,both:!!both});
    }
    const duration=bars*bar;
    return {notes,song,level,mode,from,bars,beat,bar,bpm,start:from*bar,duration,
      percussion:level>=track.percussionFrom};
  }
  const goal=(n,level)=>Math.ceil(n*[20,50,65,80][level]/100);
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
    function mark(note,grade){
      if(note.state==='done')return;
      if(keys[note.hand]===note)keys[note.hand]=null;
      note.state='done';
      stats[grade]++;
      stats.combo=grade==='miss'?0:stats.combo+1;
      stats.best=Math.max(stats.best,stats.combo);
      while(notes[first]?.state==='done')first++;
      feedback(note,grade,stats);
    }
    function advance(now){
      if(finished)return;
      for(let i=first;i<notes.length;i++){
        const n=notes[i];
        if(n.at>now)break;
        if(n.state==='open'&&(now-n.at)*1000>c+1e-6)mark(n,'miss');
        else if(n.state==='held'&&now>=n.end)mark(n,n.grade);
      }
    }
    function down(hand,now){
      if(finished)return false;
      advance(now);
      if(keys[hand])return false;
      let best=null,diff=c+1e-6;
      for(let i=first;i<notes.length;i++){
        const n=notes[i];
        if(n.at>now+c/1000+1e-7)break;
        if(n.state!=='open'||page.level>0&&n.hand!==hand)continue;
        const dt=Math.abs((now-n.at)*1000);
        if(dt<=diff){diff=dt;best=n;}
      }
      if(!best){
        if(now>=0&&first<notes.length){
          stats.extra++;
          if(stats.extra>Math.ceil(notes.length*.08))stats.combo=0;
          feedback({hand},'empty',stats);
        }
        return false;
      }
      best.grade=diff<=a+1e-6?'perfect':diff<=b+1e-6?'good':'ok';
      if(!best.hold)mark(best,best.grade);
      else{
        best.state='held';
        keys[hand]=best;
        feedback(best,'held',stats);
      }
      return true;
    }
    function up(hand,now){
      if(finished)return;
      advance(now);
      const n=keys[hand];
      if(!n)return;
      const left=(n.end-now)*1000;
      mark(n,left<=a+1e-6?n.grade:left<=c+1e-6?'ok':'miss');
    }
    function finish(){
      advance(Infinity);finished=true;
      return tally(page,stats);
    }
    return {advance,down,up,finish,notes,stats,keys,get first(){return first;}};
  }
  return {levels,songs,songDifficulty,beat,bar,timing,sheet,goal,ceiling,tally,create,suggestOffset};
})();
