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
  // 整曲与故事节选各取自己的音符。除平均密度，还看最忙的两拍、
  // 交替十六分、双押、同手连打，以及按住一侧时另一侧需要接的音。
  function difficulty(notes,mode,duration){
    let left=0,peak=0,rolls=0,chords=0,jacks=0,under=0,holds=0;
    const released=[-1,-1];
    const step=WCRhythmMaps.step;
    for(const [i,n] of notes.entries()){
      while(notes[left].at<=n.at-8*step+1e-6)left++;
      peak=Math.max(peak,i-left+1);
      if(n.hold)holds++;
      if(i&&notes[i-1].at===n.at)chords++;
      else if(i&&notes[i-1].at>n.at-1.5*step)rolls++;
      if(n.at-released[n.hand]<2.5*step)jacks++;
      if(released[1-n.hand]>n.at+1e-6&&!n.both)under++;
      released[n.hand]=n.end;
    }
    const count=notes.length||1;
    const density=notes.length/duration;
    const technique=(rolls*2.3+chords*2.8+jacks*1.1+under*1.4+holds)/count;
    const precision=Math.log2(levels[0].windows[0]/mode.windows[0]);
    const stamina=Math.min(1,duration/96);
    const difficulty=1.65*density+.34*peak+technique+precision+stamina*.55-1.1;
    return Math.max(1,Math.min(15,Math.round(difficulty)));
  }
  function sheet(song,level=0,from=0,bars=songs[song].bars-from){
    const mode=levels[level], track=songs[song];
    if(!mode||!track||!Number.isInteger(from)||!Number.isInteger(bars)||
      from<0||bars<1||from+bars>track.bars)throw new Error('谱面段落无效');
    const notes=[];
    for(const v of track.notes[level]){
      const tick=Math.floor(v/32)-16*from;
      if(tick<0||tick>=bars*16)continue;
      const at=tick*WCRhythmMaps.step, hand=v>>4&1, hold=v&15;
      const both=notes.length&&notes.at(-1).at===at;
      if(both)notes.at(-1).both=true;
      notes.push({at,hand,end:at+hold*WCRhythmMaps.step,hold:hold>0,both:!!both});
    }
    const duration=bars*bar;
    const rating=difficulty(notes,mode,duration);
    return {notes,song,level,mode,from,bars,start:from*bar,duration,rating,
      percussion:level>=track.percussionFrom};
  }
  const goal=(n,level)=>Math.ceil(n*[20,50,65,80][level]/100);
  const ceiling=page=>Math.round(300*page.bars*page.mode.rate);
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
  return {levels,songs,beat,bar,sheet,goal,ceiling,tally,create,suggestOffset};
})();
