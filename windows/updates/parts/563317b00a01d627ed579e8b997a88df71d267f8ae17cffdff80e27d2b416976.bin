/* 故事与曲段。小节从零起算，按原曲乐句换段，保留前后对白和玩家选择。
   纯叙事章节随前一段故事寄到，读信不收费，也不再要求多打一首歌。 */
window.WCRhythmBook=(()=>{
  'use strict';
  const list=[
    // 章节、曲名、起始小节、长度、随故事寄到的信。
    ['c1d1',  'title', 0, 8],
    ['c1d2',  'shop',  0,12],
    ['c1d3',  'story', 0, 8],
    ['still', 'cafe',  0, 8],
    ['c1d4',  'shop',  4, 8],
    ['c1d5',  'title', 8, 8],
    ['g5',    'night', 0,12],
    ['c1d6',  'shop', 12, 8],
    ['seat',  'cafe',  8, 8],
    ['c1d7',  'shop', 28,16],
    ['c2d1',  'report',0, 8],
    ['c2d2',  'story', 8, 8],
    ['poster','title', 0,16],
    ['c2d3',  'shop', 12,16],
    ['c2d4',  'report',8, 8],
    ['c2d5',  'shop', 36,12,'needle'],
    ['c3d2',  'cafe', 16, 8],
    ['c3d3',  'report',0,16],
    ['menu',  'cafe',  0,16],
    ['c3d4',  'shop',  4,16],
    ['album', 'story', 0,16],
    ['c3d5',  'title', 8,12],
    ['c3d6',  'shop', 20,16],
    ['pencil','cafe',  8,16],
    ['auditorium','report',0,16],
    ['studio','night', 0,12],
    ['vrpc',  'shop', 20,24],
    ['quiet', 'title', 0,20,'window'],
    ['proof', 'cafe',  0,24],
    ['cut',   'shop',  0,20],
    ['lesson','story', 0,16],
    ['stubs', 'ticket',0, 8,'encore'],
    ['sheet', 'cafe',  0,24,'lamp'],
    ['night', 'ticket',8,16],
    ['backup','encore',0,16],
    ['drawer','night', 0,12],
    ['flyer', 'ticket',0,24,'credits'],
    ['tape',  'encore',0,24,'handle'],
    ['fold',        'title',   8,12],
    ['butterdance', 'cafe',    8,16],
    ['quietgroup',  'shop',   32,16],
    ['pickup',      'encore',  8,16]
  ];
  // 借款、失窃、重开张取回配件这条故事线在手记中连续播放。没有经营倒计时。
  const extras=[
    ['c1d1','opening','开门之前'],
    ['c1d1','reopen','卷帘门又开了'],
    ['c1d2','mojie2','三声口哨'],
    ['c1d2','firstshot','帮我举个灯'],
    ['c1d3','legendOffer','一张没有名字的碟'],
    ['c1d3','day3end','门上第一行'],
    ['still','police1','那串序列号'],
    ['g5','mojie6','面要凉了'],
    ['c2d1','meet_chenmo','借个插座'],
    ['c2d2','mojie9','存钱罐'],
    ['poster','meet_zhouqin','视频电话'],
    ['c2d5','mojie12','老规矩'],
    ['c3d2','policeBulk','活动室的旧电脑'],
    ['c3d3','mojie15','借条的背面'],
    ['album','mojie17','夜宵'],
    ['pencil','mojie21','转租'],
    ['auditorium','mojie24','隔街都看得见'],
    ['quiet','mojie30','那把椅子']
  ];
  function history(key){
    return WCPeople.find(key)||WCScreening.episodes.find(x=>x.key===key);
  }
  function jobs(){
    return list.map(([key,song,from,bars,letter],index)=>{
      const ep=history(key),main=WCRhythmStories[key];
      const {title,who}=ep||main;
      return {key,index,ep,main,who,title,song,from,bars,letter};
    });
  }
  function page(ep,which,choice){
    const raw=ep.person?WCPeople.scene(ep,which,choice):WCScreening.scene(ep,which,choice);
    return WCRhythmLetters.adapt(ep,which,choice,raw);
  }
  function prompt(ep){
    const questions=ep?.routes||ep?.choices;
    if(!questions)return null;
    return WCRhythmLetters.choices(ep)||{
      question:ep.question||'银幕刚挂好。先给街坊们放哪段？',
      labels:questions.map(q=>q.label)
    };
  }
  // 独立台本使用新场次。完全相同的角色和原文可沿用原配音，旁白始终无声。
  const voiceMap=new Map();
  for(const clip of window.WC_VOICES||[]){
    const key=clip.who+'\n'+clip.text;
    if(!voiceMap.has(key))voiceMap.set(key,new Set());
    voiceMap.get(key).add(clip.scope);
  }
  function voice(scope,who,text){
    if(!who||who==='旁白')return scope;
    const scopes=voiceMap.get((who==='我'?'旺财':who)+'\n'+text);
    if(!scopes||scopes.has(scope))return scope;
    if(scopes.size===1)return [...scopes][0];
    return scope;
  }
  function side(key,next){
    if(key==='reopen'){
      playPlotEvent('robberyCase',()=>playPlotEvent('policeCaseVisit',()=>
        __ARC.readReopening(()=>__ARC.playReopen(next,true))));
    }else if(key==='mojie2')__ARC.ownGpuStory(next);
    else if(key==='firstshot')__ARC.readFirstVideo(()=>{
      const host=document.getElementById('rhHome');
      if(host)WCVideoPost.play(host);
      next();
    });
    else playPlotEvent(key,next);
  }
  function part(ep,which,choice,next,film=false){
    const p=page(ep,which,choice);
    if(film){
      p.options.startAt=p.options.filmAt;
      p.options.filmOnly=true;
      delete p.options.listen;
    }
    playTempPlot(p.lines,next,p.options);
  }
  function script(job,which,choice,next){
    if(job.ep)return part(job.ep,which,choice,next);
    const s=job.main;
    playTempPlot(s[which],next,{voiceScene:'rhythm_'+job.key+'_'+which,
      shots:s[which+'Shots'],musicAt:[[0,job.key==='g5'?'night':'story']]});
  }
  return {jobs,side,part,script,extras,history,page,prompt,voice};
})();
