// 人物篇。每件事由玩家自己打开，不占每天的订单，也不会顶掉开店主线。
// 选项序号和章节 key 是存档内容。对话里的二选一跟随当时的决定，重放也不变。
window.WCPeople=(()=>{
  'use strict';
  const picture=key=>WCAssets.url('assets/people-'+key+'.webp');
  const photos={
    butter:'键盘归谁',cafe:'镜头往左一点',trace:'借一只爪子',mojie:'试灯',soda:'下班了',
    call:'早上好',vr:'今晚看灯',record:'最后一排',chenmo:'灯是他举的',dad:'红把儿',mini:'盒子里的墨桀',quartet:'四季同框'
  };
  const pose=(pose,line)=>({line,shot:{pose}});
  const withDad=line=>({line,shot:{actor:'我',pose:'listen'}});
  const art=(id,...lines)=>lines.map(line=>({line,photo:id,shot:{actor:'',art:picture(id)}}));
  const either=(a,b)=>[a,b];
  const morning=art('call',
    '墨桀说，今天早上出了点事。让我先答应她不笑。',
    '我：……你脸上粘了个爪印？',
    '墨桀：嗯。她打视频来喊我吃饭，刚接通就截了图。',
    '我：戴黑帽子那个？',
    '墨桀：嗯，老在 VRChat 里一块儿玩。她说我从昨晚到今天早上，一共换了三张脸。',
    '我：另外两张呢？',
    '墨桀：你想都别想。'
  );
  // 手办铺初见单独记录，既不占某菇的委托，也不要求玩家当场购买。
  const figureIntro={
    key:'mini',person:'mogu',title:'盒子里的墨桀',music:'night',
    after:[
      '某菇：旺财，我把墨桀封印了。',
      pose('listen','我：……她又怎么惹你了？'),
      '某菇：她自己点的头。',
      ...art('mini',
        '某菇掀开盒盖。粉色的纸里冒出两只尖耳朵。',
        '我：噢，手办啊。连这副风镜都有。',
        '某菇：碰她一下。',
        '我：哎，她还会招手！',
        '某菇：本来还有个委屈的表情。她让我删了。',
        '我：那怎么还在？',
        '某菇：我删给她看。她问我，「真删了啊？」',
        '我：……就这表情？',
        '某菇：嗯。我又装回去了。',
        '某菇：这只是样品。她托我卖的，你慢慢挑。'
      )
    ]
  };
  const people=[
    {
      key:'cafe',who:'不是阿妈',title:'窗边的老位子',music:'cafe',
      chapters:[
        {
          key:'seat',day:7,title:'留座',question:'视频通话用的电脑，藏在哪儿好？',
          routes:[
            {label:'藏进收银台',tip:'小机箱，靠核显就够了',task:'counter'},
            {label:'放在窗边',tip:'离麦克风近，散热风扇得安静',task:'windowSeat'}
          ],
          before:[
            pose('phone','不是阿妈：旺财，你现在能看见我吗？'),
            pose('listen','我：能。还看得见你后面那位在找吸管。'),
            '她把手机往窗台上一搁。画面里只剩下一截橘色的尾巴。',
            '不是阿妈：这位叫黄油。小满出国以后，每周都要跟它通一次视频。',
            '我：以前坐窗边画画的那个姑娘？',
            '不是阿妈：嗯。她上回画了俩钟头，我就举了俩钟头。',
            '不是阿妈：这不，我想安个摄像头。主机往哪儿放，你帮我看看。'
          ],
          after:[
            either('我：主机塞进去了。钱箱拉出来试试？','我：耳朵凑近点。能听见风扇转吗？'),
            either('不是阿妈：能拉。你顺手把底下那五毛也给我抠出来。','不是阿妈：呼噜声倒是挺响。'),
            ...art('butter',
              '我正要给小满发消息。输入框里的光标，自己一路往右跑。',
              '我：黄油，你手抬一下。',
              '不是阿妈：没事，发过去。她认得。',
              '小满回了一长串空格。'
            )
          ]
        },
        {
          key:'album',day:17,title:'这段留着',task:'drive',
          before:[
            pose('phone','不是阿妈：你帮我挑挑，这两个视频删哪个？'),
            '我：左边睡觉，右边……也睡觉。',
            '不是阿妈：左边是头一回肯睡在我腿上。右边你得看到最后。',
            '我把进度条拉到头。黄油翻了个身，掉下去了。',
            pose('tease','我：那就都别删。我上回留了个盘位。'),
            either('不是阿妈：好。钱箱我先搬开。','不是阿妈：好。我去把窗台上睡的那位抱走。')
          ],
          after:[
            pose('work','我：新盘在这儿。原来那些视频还在老地方。'),
            '不是阿妈：等等，这个文件夹你也给我挪过去。',
            '我：小满发的画？我看看。',
            '一张，一张，又一张。每张画的角落里都有半截白袖子。',
            pose('listen','我：她到底在画谁啊？'),
            '不是阿妈：……明天我穿件好看的。'
          ]
        },
        {
          key:'window',day:29,title:'镜头往左一点',
          after:art('cafe',
            '小满这回没带画板。她隔着屏幕指挥我俩往左挪。',
            '我：再往左，我就坐她腿上了。',
            '不是阿妈：你坐。只要别跟黄油一样，往下掉的时候拿爪子勾我。',
            '屏幕闪了一下。一张合照跳进了聊天框。',
            '我：哎，你看她那边的墙。',
            '窗边那张桌子，桌上的猫，弯着腰给猫举手机的她。画装了框，挂在床头。',
            '不是阿妈：我说怎么每回都得举两个钟头呢。',
            '她冲镜头招了招手。袖口还是白的。'
          )
        }
      ]
    },
    {
      key:'mojie',who:'墨桀',title:'下班等我',music:'story',
      chapters:[
        {
          key:'pencil',day:19,title:'借一只爪子',question:'墨桀接了灯牌店的活，先做哪种样稿？',
          routes:[
            {label:'画平面图',tip:'用核显，先把轮廓描准',task:'outline'},
            {label:'做立体样',tip:'装独显，转着看灯罩的厚度',task:'model'}
          ],
          before:[
            pose('work','墨桀：手借我用一下。'),
            pose('listen','我：抬哪头？'),
            pose('work','墨桀：不搬东西。放平，别动。'),
            ...art('trace',
              '她在我爪子底下垫了张纸，削尖了铅笔。',
              '我：痒……你快点儿。',
              '墨桀：你再抖一下，我就得给人家交一张海胆了。',
              '我：谁要我的爪印啊？',
              '墨桀：街尾做灯牌那家。我刚接了个活儿，得先拿张样给他们看。',
              '墨桀：店里做图的电脑也归我管了。给配一台呗，回头我拿单子报销。'
            )
          ],
          after:[
            either(pose('work','墨桀：放大看看。这边多了一根毛。'),pose('work','墨桀：转过来看看。这边怎么还有个小尖儿？')),
            '我：那根特别翘的？打小就有。你帮我修掉吧。',
            pose('work','墨桀：不修。'),
            pose('tease','我：怕多干活啊？'),
            pose('work','墨桀：修了谁知道是你的。')
          ]
        },
        {
          key:'proof',day:33,title:'多出来的半厘米',task:'memory',ramGoal:32,
          before:[
            ...morning,
            pose('work','墨桀：坏了。'),
            pose('listen','我：电脑？'),
            pose('work','墨桀：我。量错了半厘米。'),
            either('我：这点儿宽，挪两笔不行吗？','我：那你得重新做个模型？'),
            pose('work','墨桀：嗯。整条街的样稿都搁一个文件里了，改一笔得等半天。'),
            pose('work','我：那台电脑能加内存，抬来吧。')
          ],
          careBefore:[
            ...morning,
            pose('work','墨桀：你看这个，比门框宽了半厘米。'),
            pose('listen','我：要重做？'),
            pose('work','墨桀：打磨一下就行。麻烦的是打磨的时候，忘了盖电脑。'),
            '她往机箱上一吹。我把半张脸埋进了围巾。',
            pose('awkward','我：你先出去。我来。')
          ],
          after:[
            '我：现在呢？',
            pose('work','墨桀：行了。你帮我扶一下尺子。'),
            '她没往街尾走。卷尺的一头，勾在了我的店门上。',
            '我：你不是给人家做灯牌吗？',
            pose('work','墨桀：嗯。顺便量量你是不是长高了。'),
            pose('awkward','我：横着量？')
          ]
        },
        {
          key:'lamp',day:49,title:'门口那盏灯',music:'night',
          after:[
            ...art('mojie',
              '墨桀让我关了店里的灯。门玻璃上，一只粉爪子亮了起来。',
              '我：说好留着的那根毛呢？',
              either('墨桀：左边那朵花底下。细得很，我描了两遍。','墨桀：翻过来看看。背面那根就是，正好压住电线。'),
              '我：往后我打烊了就把它关掉。',
              '墨桀：反了。下班了才开。',
              '墨桀：有时候我从街那头过来，瞧你还忙，就又拐回去了。',
              '我：你倒是进来啊。'
            ),
            ...art('soda',
              '我锁上门，拽着她在台阶上坐下。两罐汽水碰得有点使劲。',
              '我：那今天找我干吗？',
              '墨桀：喝汽水啊。',
              '我：就这？',
              '墨桀：就这。你还想让我抬台电脑过来？',
              '我往旁边挪了挪。她把旁边那个红垫子拉过来，往我这头塞了一半。'
            )
          ]
        }
      ]
    },
    {
      key:'mogu',who:'某菇',title:'午夜试听室',music:'night',
      chapters:[
        {
          key:'needle',day:12,title:'封印松了',
          after:[
            '门铃响了。柜台外面，黑斗篷的一角挂在门把手上。',
            '某菇：别过来。封印松了。',
            pose('listen','我：那你往回退一步。对。现在呢？'),
            '某菇：……解开了。',
            '她光着脚，踩着门口那块干垫子，郑重其事地从斗篷里拿出一张照片。',
            '某菇：上回从硬盘里救出来的。送你一张。',
            '我：找着你了。最后一排，淋得最湿的那个。',
            '某菇：这位观众不愿意透露姓名。',
            pose('tease','我：可你在背面签了名。'),
            '某菇：……请勿翻面。'
          ]
        },
        {
          key:'studio',day:26,title:'要把雨也录进去吗',question:'某菇要把那晚的声音收进一张碟。一起做哪一版？',
          routes:[
            {label:'录窗外的雨',tip:'低功耗核显机，留足风冷余量',task:'rain'},
            {label:'把全场掌声叠起来',tip:'多轨混音，内存和固态要够用',task:'mix'}
          ],
          before:[
            '某菇：你的店，几点最安静？',
            pose('listen','我：隔壁打完最后一杯冰沙以后。'),
            '某菇：我要做一张只有我有的碟。开头空了七秒。',
            '她让我听了一段现场录音。台下刚鼓起掌，耳机里就只剩哗啦哗啦的雨声。',
            '我：这雨还挺好听。',
            '某菇：嗯。可那里面有我拍的两下。很响的。',
            '某菇：我姑同意给唱片店配台电脑。她说，想怎么录，自己试。'
          ],
          after:[
            either('某菇：嘘。你听。','某菇：我把左边那排也加上了。听见了吗？'),
            either('我：雨都停了啊。','我：听见了。啪，啪。怎么就你慢半拍？'),
            either('某菇：屋檐还在滴。','某菇：我得先把手从斗篷里掏出来。'),
            '她坐在地毯上，把刚录好的七秒钟又放了一遍。',
            '某菇：等刻好了，来听全曲吧。可以带一个人。',
            '我：谁都行？',
            '某菇：最好是……你。另一个名额，我要用。'
          ]
        },
        {
          key:'encore',day:43,title:'只招待两位',music:'encore',
          after:art('record',
            '她把试听会搬到了我店里。关了灯，柜台底下那盏小夜灯把星星撒得到处都是。',
            either('雨从左边落到右边。第七秒，屋檐最后滴了一下。','一大片掌声里，果然有两下慢的。一声，一声。'),
            '某菇：我把合影塞回去的时候，发现封套里原来就有一张。',
            '我：啊？这不是我爸以前的店吗？',
            '照片里那只小黑狗，叼着扳手，一脸得意。',
            '某菇：这位观众，也不愿意透露姓名吗？',
            '我：嗯。她还没学会签名。',
            '曲子放完了。她没有起身，眼睛一个劲儿往留声机上瞟。',
            '我：再来一遍？',
            '某菇：……再来两遍。'
          )
        }
      ]
    },
    {
      key:'chenmo',who:'陈默',title:'镜头外的人',music:'story',
      chapters:[
        {
          key:'lesson',day:36,title:'手往左一点',question:'职校的第一节实操课，先拍哪一段？',
          routes:[
            {label:'从空机箱拍起',tip:'装一台能剪短片的核显样机',task:'lesson'},
            {label:'先拍一台故障机',tip:'查出实训室电脑突然关机的原因',task:'school'}
          ],
          before:[
            '陈默：手往左一点。好，别动。',
            pose('awkward','我：我拿的是筷子。'),
            '陈默：知道。试试能不能拍清你手里的螺丝。',
            '我：又要拿我的店拍视频？',
            '陈默：这回有人出钱。隔壁职校想拍几节实操课，给新生看。',
            '陈默：老师把坏机器送来了，还批了一台新机的预算。你挑一段，咱先拍个样。'
          ],
          after:[
            either('陈默：开机这段挺好。就是有个地方我没跟上。','陈默：你刚吹出来那团灰，我这儿拍得特别清楚。'),
            either('我：哪儿？','我：嗯。全吹你镜头上了。'),
            either('陈默：上一秒你手里还捏个螺丝，下一秒怎么就没了？','陈默：前面的话也录上了。'),
            either(pose('awkward','我：……你帮我看看你鞋底。'),pose('awkward','我：那句「谁把吸尘器当电脑使」帮我剪掉。')),
            '陈默：先留着，老师说想看原片。'
          ]
        },
        {
          key:'backup',day:53,title:'片尾那一行',task:'footage',
          before:[
            either('陈默：老师说，找螺丝那段，全班看了三遍。','陈默：老师说，他给实训室改名了。现在叫吸尘器保管室。'),
            '我：他还真给学生看了啊？',
            '陈默：嗯。后面几节课也让我拍。合同都签了。',
            '陈默：想在学校留台剪片子的机器。他们还要存一份原片。',
            pose('work','我：给你上两块盘，分开存。记得另外再拷一份带走。'),
            '陈默：行。对了，片尾你看了没？'
          ],
          after:[
            '片尾一共三行。讲师，旺财。装机，旺财。场地，旺财装机店。',
            pose('listen','我：拍的人呢？'),
            '陈默：名字我给删了。反正他们也不认识我。',
            '我：我们的第一条视频底下有个评论。灯是我举的。谁发的来着？',
            '陈默：……当时你把我剪得只剩一只手。',
            pose('tease','我：那这回多留点儿。')
          ]
        },
        {
          key:'credits',day:74,title:'举灯的同学',
          after:art('chenmo',
            '我把小三脚架往柜台上一摆，按了录像。',
            '陈默：这反光板一撒手，你脸上就黑了。',
            '我：你连板子一块儿过来。往左，好，别动。',
            '陈默：你怎么还学我说话。',
            either('我：给大家介绍一下。帮我从鞋底抠出螺丝的……','我：给大家介绍一下。帮我擦了半小时镜头的……'),
            '陈默：哎，怎么是从这儿开始介绍啊？',
            '我：摄影，剪辑，举灯。陈默。',
            '他朝镜头摆了摆手。片尾那三行字往上挪了一行。'
          )
        }
      ]
    },
    {
      key:'dad',who:'爸爸',title:'红铁皮箱',music:'night',
      chapters:[
        {
          key:'drawer',day:55,title:'抽屉里的两样东西',question:'爸爸翻出来的旧件，先用哪样？',
          routes:[
            {label:'拿那颗老 i5',tip:'从仓库拿 CPU，先靠核显点亮',task:'oldChip'},
            {label:'试试那张老显卡',tip:'从仓库拿显卡，另留一个盘位',task:'oldCard'}
          ],
          before:[
            '爸爸来了。人还没进门，先把一只红铁皮箱搁在门槛上。',
            withDad('爸爸：里头可都是好东西。'),
            '我：一把没头的钳子。两截粉笔。还有……我幼儿园的饭票？',
            withDad('爸爸：你翻底下那层。'),
            '录像带上写着「开张」。那个张字我认得，最后一捺甩到盒子上去了。',
            '我：你以前那家店？',
            withDad('爸爸：嗯。采集卡借到了，得再凑台电脑，把带子都转出来。'),
            withDad('爸爸：抽屉里有颗旧处理器，还有张显卡。挑一样试试，剩下的照价算。')
          ],
          after:[
            either('我：装好了。你这装 CPU 的小盒子上贴的什么？','我：装好了。显卡盒上那朵红的是什么？'),
            withDad('爸爸：小红花。你给的。'),
            '我：你修好了什么？',
            withDad('爸爸：那天接你，没迟到。'),
            '我把小红花揭下来，贴在他那只铁皮箱的扣子边上。'
          ]
        },
        {
          key:'tape',day:78,title:'往回倒一点',tasks:['video','drive'],
          before:[
            withDad('爸爸：有空没？上次那台还得麻烦你。'),
            either(withDad('爸爸：想把乱抖的地方修一修。预览的时候，一卡一卡的。'),withDad('爸爸：你小姨又送来一袋子带子，盘快装满了。')),
            either(pose('work','我：上回只装了核显。这次加张显卡试试。'),pose('work','我：上回给你留了个空位。我再装块盘，旧的不动。')),
            withDad('爸爸：还有，开张那卷，快放完的时候，有句话你听听。'),
            pose('listen','我：你说的？'),
            withDad('爸爸：我说了半天，谁也没听我的。')
          ],
          after:[
            either('画面稳住了。爸爸把进度条往前拉了一点。','我插好最后一根线。爸爸点开原盘上的第一段录像。'),
            '好多人挤在柜台前。有人在喊「剪刀呢」，有人在喊「让让」。',
            '接着，一个细细的声音盖过了所有人。',
            '「我来修！」',
            pose('awkward','我：……这谁呀？'),
            withDad('爸爸：刚学会用勺子，就敢抢我的螺丝刀。')
          ]
        },
        {
          key:'handle',day:100,title:'红把儿',
          after:art('dad',
            '下雨了。爸爸把两碗面放在柜台上，打开了红铁皮箱。',
            '爸爸：来，给你试试这个。',
            '我：红把儿的！我还以为早丢了。',
            '爸爸：上回那卷带子，后头还有半分钟。你拿着它，把我店里唯一一把凳子拆了。',
            '我：那后来谁装的？',
            '爸爸：你装的。多出一颗螺丝，还专门拿个信封给我封好。',
            '我：不会连那颗螺丝你都留着吧？',
            '爸爸：嗯。你先吃。别让面坨了。',
            '我伸手往箱盖里一摸。小信封还真在。上面歪歪扭扭写了个「爸」。'
          )
        }
      ]
    }
  ];

  const chapters=people.flatMap(person=>person.chapters.map((ep,index)=>{
    const key=person.key;
    // 陈默拿来拍课的样机与后来放在学校的剪辑机分开记。
    const ownerKey='person_'+key+(key==='chenmo'?'_'+ep.key:'');
    return Object.assign(ep,{index,person:key,who:person.who,music:ep.music||person.music,ownerKey});
  }));
  const find=id=>chapters.find(c=>c.key===id);
  const active=j=>j.visit&&(j.status==='open'||j.status==='taken');
  const known=(s,key)=>key!=='mogu'||!!(s.story?.done?.g5||s.gramo?.shop7||s.gramo?.own?.seven);

  function status(s,person){
    const b=s.journal,parts=person.chapters;
    const ep=parts.find(c=>!b.completed[c.key]);
    const count=ep?ep.index:parts.length;
    const prev=parts[count-1],last=prev&&b.completed[prev.key];
    const locked=!known(s,person.key);
    const wait=ep?Math.max(0,ep.day-WCEconomy.operatingDay(s),last?last.day+3-s.day:0):0;
    const job=ep&&s.jobs.find(j=>j.visit===ep.key&&active(j));
    const pending=ep&&b.pending?.id===ep.key;
    const available=!!(ep&&!locked&&!wait&&!job&&!b.pending);
    return {person,ep,count,locked,job,pending,wait,available};
  }
  function mail(s){
    return people.map(person=>status(s,person)).filter(x=>x.available);
  }
  function route(b,ep){
    const pick=people.find(p=>p.key===ep.person).chapters.find(c=>c.routes);
    return b.completed[pick.key]?.choice||0;
  }
  function invitation(s,id,chosen){
    const entry=mail(s).find(x=>x.ep.key===id);
    if(!entry)return;
    const {ep}=entry,key=ep.ownerKey;
    if(!ep.before||ep.routes&&chosen==null)return {ep,key};
    const choice=ep.routes?chosen:route(s.journal,ep);
    const task=ep.routes?.[choice]?.task||ep.tasks?.[choice]||ep.task;
    if(!task)return;
    const offer=WCReturnJobs.plan(s,{...ep,task});
    if(!offer)return;
    offer.job.visitChoice=choice;
    return {ep,key,offer};
  }

  function scene(ep,side,choice=0,mode){
    const source=side==='before'&&mode==='care'&&ep.careBefore?ep.careBefore:ep[side];
    const lines=[],shots={};
    for(const entry of source||[]){
      const row=Array.isArray(entry)?entry[choice]:entry;
      if(row.shot)shots[lines.length]=row.shot;
      // 插画可以覆盖整段，在同一幅画内继续按玩家原来的选择分台词。
      const line=row.line||row;
      lines.push(Array.isArray(line)?line[choice]:line);
    }
    const voiceScene='people_'+ep.key+'_'+side;
    const options={shots,voiceScene,musicAt:[[0,ep.music]]};
    if(ep.key==='encore'&&side==='after'){
      options.listen=choice?'clap':'rain';
      // 短片已经包含最后一问一答。保留原台词供不播放动画的设备使用。
      options.filmAt=lines.length-2;
    }
    return {lines,options};
  }
  function photoKeys(ep){
    if(ep.key==='quiet')return ['vr'];
    return [...new Set([...(ep.before||[]),...ep.after].map(row=>row.photo).filter(Boolean))];
  }
  function unlocked(b){
    const all=chapters.filter(ep=>b?.completed?.[ep.key]).flatMap(photoKeys);
    if(b?.completed?.quiet)all.push('vr');
    if(b?.completed?.mini)all.push('mini');
    if(b?.completed?.quartet)all.push('quartet');
    return all;
  }
  function wallpaper(s){
    const b=s.journal,key=b?.wallpaper;
    return key&&unlocked(b).includes(key)?picture(key):null;
  }
  const gallery=new Map(Object.keys(photos).map(k=>[picture(k),k]));
  return {people,chapters,figureIntro,known,find,status,mail,invitation,route,scene,photoKeys,photos,picture,gallery,unlocked,wallpaper};
})();
