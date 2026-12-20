/* 委托与曲段。小节从零起算，按原曲乐句换段，保留前后对白和玩家选择。
   纯叙事章节随前一封委托寄到，读信不收费，也不再要求多打一首歌。 */
window.WCRhythmBook=(()=>{
  'use strict';
  const list=[
    // 章节、曲名、起始小节、长度、机型、随单寄到的信。
    ['c1d1',  'title', 0, 8,'office'],
    ['c1d2',  'shop',  0,12,'upgrade'],
    ['c1d3',  'story', 0, 8,'office'],
    ['still', 'cafe',  0, 8],
    ['c1d4',  'shop',  4, 8,'office'],
    ['c1d5',  'title', 8, 8,'office'],
    ['g5',    'night', 0,12,'office'],
    ['c1d6',  'shop', 12, 8],
    ['seat',  'cafe',  8, 8,'office'],
    ['c1d7',  'shop', 28,16],
    ['c2d1',  'report',0, 8],
    ['c2d2',  'story', 8, 8,'office'],
    ['poster','title', 0,16,'office'],
    ['c2d3',  'shop', 12,16,'upgrade'],
    ['c2d4',  'report',8, 8],
    ['c2d5',  'shop', 36,12,'gpu','needle'],
    ['c3d2',  'cafe', 16, 8],
    ['c3d3',  'report',0,16,'upgrade'],
    ['menu',  'cafe',  0,16,'office'],
    ['c3d4',  'shop',  4,16],
    ['album', 'story', 0,16,'office'],
    ['c3d5',  'title', 8,12,'office'],
    ['c3d6',  'shop', 20,16,'office'],
    ['pencil','cafe',  8,16],
    ['auditorium','report',0,16,'office'],
    ['studio','night', 0,12,'office'],
    ['vrpc',  'shop', 20,24],
    ['quiet', 'title', 0,20,'gpu','window'],
    ['proof', 'cafe',  0,24],
    ['cut',   'shop',  0,20],
    ['lesson','story', 0,16],
    ['stubs', 'ticket',0, 8,'office','encore'],
    ['sheet', 'cafe',  0,24,'upgrade','lamp'],
    ['night', 'ticket',8,16],
    ['backup','encore',0,16],
    ['drawer','night', 0,12],
    ['flyer', 'ticket',0,24,'office','credits'],
    ['tape',  'encore',0,24,'office','handle']
  ];
  // 借款、失窃、重开张取回配件这条故事线在手记中连续播放。没有经营倒计时。
  const extras=[
    ['c1d1','opening','开门之前'],
    ['c1d1','reopen','卷帘门又开了'],
    ['c1d2','mojie2','留好开箱录像'],
    ['c1d2','firstshot','帮我举个灯'],
    ['c1d3','legendOffer','一张没有名字的碟'],
    ['c1d3','day3end','半张报价单'],
    ['still','police1','那串序列号'],
    ['g5','mojie6','面要凉了'],
    ['c2d1','meet_chenmo','借个插座'],
    ['c2d2','mojie9','存钱罐'],
    ['poster','meet_zhouqin','视频电话'],
    ['c2d5','mojie12','照价收'],
    ['c3d2','policeBulk','活动室的旧电脑'],
    ['c3d3','mojie15','借条的背面'],
    ['album','mojie17','夜宵'],
    ['pencil','mojie21','转租'],
    ['auditorium','mojie24','隔壁的报价单'],
    ['quiet','mojie30','那把椅子']
  ];
  function history(key){
    return WCPeople.find(key)||WCScreening.episodes.find(x=>x.key===key);
  }
  function jobs(){
    return list.map(([key,song,from,bars,rig='gpu',letter],index)=>{
      const ep=history(key), main=storyDef(key);
      let title=ep?.title||main?.job.name.split(' · ').at(-1)||'头显里的夜景';
      let who=ep?.who||main?.who||'墨桀';
      if(key==='c1d2')title='老同学想加张显卡';
      if(key==='c1d4')who='老王的朋友';
      return {key,index,ep,main,who,title,song,from,bars,rig,letter};
    });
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
    const p=ep.person?WCPeople.scene(ep,which,choice):WCScreening.scene(ep,which,choice);
    if(film){
      p.options.startAt=p.options.filmAt;
      p.options.filmOnly=true;
      delete p.options.listen;
    }
    playTempPlot(p.lines,next,p.options);
  }
  function script(job,which,choice,next){
    if(job.ep)return part(job.ep,which,choice,next);
    if(job.key==='vrpc'){
      if(which==='before')return playPlotEvent('mojie27',next);
      return next();
    }
    if(job.key==='c1d2'&&which==='after')return playPlotEvent('chenmoPickup',next);
    const sd=job.main,before=which==='before',lines=before?sd.lines:[sd.after];
    playTempPlot(lines,next,{speaker:sd.who,voiceKey:(before?'order:':'after:')+sd.id,
      musicAt:[[0,job.key==='g5'?'night':'story']]});
  }
  return {jobs,side,part,script,extras,history};
})();
