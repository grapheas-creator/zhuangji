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
    ['c1d4',        'invite',      0,12],
    ['c1d5',        'watch',      12, 8],
    ['g5',    'night', 0,12],
    ['c1d6',        'dropzone',    0,12],
    ['seat',        'reserve',     8, 8],
    ['c1d7',        'steam',       4,16],
    ['c2d1',  'report',0, 8],
    ['c2d2',        'grip',       12, 8],
    ['poster',      'reverse',     4,16],
    ['c2d3',        'dot',         0,16],
    ['c2d4',        'sunset',      8, 8],
    ['c2d5',        'switch',      4,16,'needle'],
    ['c3d2',        'sugar',      12, 8],
    ['c3d3',        'stripes',    12,20],
    ['menu',        'menu3',       4,16],
    ['c3d4',        'bus17',       4,24],
    ['album',       'album',       0,12],
    ['c3d5',        'chalk',       0,16],
    ['c3d6',        'tabs',       12,20],
    ['pencil',      'paw',         0,16],
    ['auditorium',  'bleachers',   0,20],
    ['studio',      'drizzle',     0,12],
    ['vrpc',        'orbit',       4,36],
    ['quiet',       'glider',      4,20,'window'],
    ['proof',       'margin',      0,24],
    ['cut',         'outtake',     8,28],
    ['lesson',      'lesson',      4,16],
    ['stubs', 'ticket',0, 8,'encore'],
    ['sheet',       'sheet',       0,20,'lamp'],
    ['night',       'projection',  0,20],
    ['backup','encore',0,16],
    ['drawer',      'drawer',      0,12],
    ['flyer',       'voucher',     4,32,'credits'],
    ['tape',        'rewind',      4,20,'handle'],
    ['fold',        'crease',      4,16],
    ['butterdance', 'butter',      8,24],
    ['quietgroup',  'silent',      4,24],
    ['pickup',      'dawn',       12,16]
  ];
  // 一张表同时决定主线和手记顺序。before 先于本话对白，embedded 已包含在本话，其余在演奏后。
  // 一次性读完的段落也照常收录，旧存档可按原顺序补看。
  const extras=[
    ['c1d1','opening','开门之前','before'],
    ['c1d1','chat_chenmo_d1','开门了没，旺老板','embedded'],
    ['c1d1','reopen','卷帘门又开了'],
    ['c1d2','mojie2','六百二的显卡','before'],
    ['c1d2','chat_chenmo_gpu','卷帘门外的早饭','before'],
    ['c1d2','firstshot','帮我举个灯'],
    ['c1d3','legendOffer','一张没有名字的碟'],
    ['c1d3','day3end','门上第一行'],
    ['still','chat_hanjingli','昨晚那半张传单','before'],
    ['still','police1','那串序列号'],
    ['c1d5','wrist',WCRhythmStories.c1d5.title,'embedded'],
    ['g5','mojie6','面要凉了'],
    ['c1d6','lowangle',WCRhythmStories.c1d6.title,'embedded'],
    ['c2d1','meet_chenmo','借个插座'],
    ['c2d2','mojie9','存钱罐'],
    ['poster','chat_zhouqin','周姨的微信'],
    ['poster','meet_zhouqin','视频电话'],
    ['c2d5','mojie12','老规矩'],
    ['c3d2','policeBulk','活动室的旧电脑'],
    ['c3d3','shadow',WCRhythmStories.c3d3.title,'embedded'],
    ['c3d3','mojie15','借条的背面'],
    ['c3d4','tea_ride','肇事瓜子'],
    ['album','mojie17','夜宵'],
    ['c3d5','mojie21','转租'],
    ['c3d6','yard','水还没开'],
    ['auditorium','mojie24','隔街都看得见'],
    ['quiet','mojie30','那把椅子'],
    ['night','curtain','第二个躬']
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
  // 手机里的日期属于故事当天。重看时不能带入存档当日，停业的半个月也不产生账单。
  const messages={
    chat_chenmo:{date:'2027-01-05',lines:[
      ['them','昨晚那条片子，甲方回了'],
      ['me','过了？'],
      ['them','他说挺好，还是想看第一版'],
      ['me','……幸好导出快'],
      ['them','对了，我同事问电脑哪儿配的'],
      ['them','我把你名片推过去了，他姓韩'],
      ['nar','我打了一行「店里进贼了」，又一个字一个字地删掉。'],
      ['them','你那边怎么一直在输入？'],
      ['me','我店里进贼了'],
      ['them','你人呢？'],
      ['me','我没事，在店门口坐着呢'],
      ['nar','他没再回。十分钟后，台阶上多了个人，挨着我坐下了。']
    ]},
    chat_chenmo_gpu:{date:'2027-01-20',lines:[
      ['them','刚从你店门口过，看见换了个新卷帘门'],
      ['me','怎么不进来'],
      ['them','手里拎着早饭呢，回去给你搬电脑'],
      ['me','又卡在 37 了？'],
      ['them','剪片子好着呢。昨晚开黑，一打团，画面就停了'],
      ['them','你还没吃吧？'],
      ['me','你再晚来五分钟，我就去买早饭了']
    ]},
    chat_hanjingli:{date:'2027-01-22',lines:[
      ['them','你好，我姓韩，陈默把你名片推给我的'],
      ['them','昨晚从门底下递传单的就是我'],
      ['me','哦，您在背面写了字'],
      ['them','对。我们公司最近要搬家，能请你来一趟吗？'],
      ['them','昨天想留个电话，写到第三个数，纸就让你抽走了'],
      ['me','怪不得。我还以为您给我打了个 138 分']
    ]},
    chat_zhouqin:{date:'2027-01-31'}
  };
  function unread(jobs,r){
    const passed=new Set(jobs.slice(0,r.cursor).map(j=>j.key));
    return extras.filter(([job,id])=>passed.has(job)&&!r.read?.[id]);
  }
  // 只读已完成的话。按稳定场次保存书签，插入新手记也不会把旧书签错移一幕。
  function sequence(jobs,r,completed){
    const list=[];
    for(const job of jobs.slice(0,r.cursor)){
      const {key,index,letter}=job;
      const choice=completed[key]?.choice??r.choices[key]??0;
      const extra=extras.filter(x=>x[0]===key);
      const add=(part,play,mark)=>list.push({key:key+'/'+part,index,play,mark});
      const interlude=phase=>{
        for(const [,id,,at='after'] of extra){
          if(at===phase)add(id,next=>side(id,next),id);
        }
      };
      interlude('before');
      // 第 1 话来信已经带了微信。重复播放会响两次提示音。
      const embedded=extra.find(x=>x[3]==='embedded')?.[1];
      add('before',next=>script(job,'before',choice,next),job.main?.scope?null:embedded);
      add('after',next=>script(job,'after',choice,next),job.main?.scope);
      if(letter&&completed[letter]){
        const ep=WCPeople.find(letter);
        if(ep)add('letter',next=>part(ep,'after',completed[letter].choice||0,next));
      }
      interlude('after');
    }
    return list;
  }
  function side(key,next){
    // 主线存场次和页码，手动重看不挪动主线书签。
    const mark=window.WCRhythm?.bookmark?.();
    function sequence(parts){
      let i=Object.keys(parts).indexOf(mark?.part);
      const entries=Object.entries(parts);
      function play(){
        if(i>=entries.length){next();return;}
        const [part,fn]=entries[i++];
        mark?.section(part);
        fn(play);
      }
      i=Math.max(0,i);
      play();
    }
    function chat(id,done){
      const options=messages[id];
      if(id!=='chat_zhouqin')return playChatScene(id,done,options);
      // 周姨和墨桀发来的消息有先后。原微信仍占前五行，旧书签和语音编号保持原位。
      const lines=[...CHAT_SCENES[id].lines,
        ['nar','刚放下手机，墨桀也发来一张照片。楼梯口，周姨怀里的鞋盒换成了台旧电脑。我赶紧把凳子上的书挪开。']];
      return playChatScene(id,done,{...options,lines});
    }
    const chapter=extras.find(([job,id,,at])=>key===id&&at==='embedded'&&WCRhythmStories[job]?.scope===key);
    if(chapter){
      const job={key:chapter[0],main:WCRhythmStories[chapter[0]]};
      return sequence({entry:done=>script(job,'before',0,done),exit:done=>script(job,'after',0,done)});
    }
    if(WCCourtyard.order.includes(key)){
      const p=WCCourtyard.page(key,state.journal.completed.night?.choice||0);
      return playTempPlot(p.lines,next,p.options);
    }
    if(key==='reopen'){
      sequence({
        firstNight:done=>playPlotEvent('robberyCase',done),
        visit:done=>playPlotEvent('policeCaseVisit',done),
        news:done=>chat('chat_chenmo',done),
        cafe:done=>__ARC.readCafe(done),
        case:done=>__ARC.readCaseResult(done),
        reopen:done=>__ARC.playReopen(done,true)
      });
    }else if(key==='chat_chenmo_d1')firstMessage(WCRhythmStories.c1d1,next);
    else if(messages[key])chat(key,next);
    else if(key==='mojie2'){
      // 01460 此处是另一段故事。旧书签从买卡读起，新书签接着原页读。
      mark?.section('usedCard');
      __ARC.ownGpuStory(next);
    }
    else if(key==='firstshot'){
      sequence({
        lights:done=>__ARC.readFirstVideo(done),
        capture:done=>{
          const host=document.getElementById('rhHome');
          if(host)WCVideoPost.play(host,done);else done();
        },
        lock:done=>__ARC.readLock(done)
      });
    }else playPlotEvent(key,next);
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
  // 陈默在微信里发来卡住的短片，最后一句到店才切回店面。角色与原句共用正式台本。
  function firstMessage(s,next){
    const voiceScene='rhythm_c1d1_before',last=s.before.length-1;
    const arrive=()=>playTempPlot([s.before[last]],next,{
      voiceScene,rhOffset:last+1,shots:{0:s.beforeShots[last]},musicAt:[[0,'story']]
    });
    if(window.WCRhythm.bookmark()?.line===last+1)return arrive();
    const lines=s.before.slice(0,last).map(line=>{
      const m=line.match(/^(陈默|我)：(.+)$/);
      return m?[m[1]==='我'?'me':'them',m[2]]:['nar',line];
    });
    return playChatScene('chat_chenmo_d1',arrive,{lines,voiceScope:'plot:'+voiceScene,videoAt:1,date:'2027-01-04'});
  }
  function script(job,which,choice,next){
    if(job.ep)return part(job.ep,which,choice,next);
    const s=job.main;
    if(job.key==='c1d1'&&which==='before')return firstMessage(s,next);
    if(job.key==='c1d2'&&which==='after')return playPlotEvent('chenmoPickup',next);
    playTempPlot(s[which],next,{voiceScene:'rhythm_'+(s.scope||job.key)+'_'+which,
      shots:s[which+'Shots'],musicAt:[[0,s.music||(job.key==='g5'?'night':'story')]]});
  }
  return {jobs,side,part,script,extras,history,page,prompt,voice,unread,sequence};
})();
