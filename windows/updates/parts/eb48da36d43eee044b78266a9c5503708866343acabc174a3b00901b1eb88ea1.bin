/* 小店手记只在节奏模式改写。整段沿用原演出的场次直接交回原事件。
   配音按场次、人名、原句查找。未署名的文字是旺财的手记。 */
window.WCRhythmMemories=(()=>{
  'use strict';

  // 两个手机特写沿用开箱故事原来的分镜和画幅。
  function phone(title,body){
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="420" height="568" viewBox="0 0 420 568">
      <rect width="420" height="568" fill="#fff4eb"/>
      <g fill="#502e40" font-family="PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif">
        <path fill="#fffdf8" d="M0 0h420v80H0z"/>
        <path fill="none" stroke="#754259" stroke-width="4" stroke-linecap="round" d="M38 32 28 42l10 10"/>
        <text x="210" y="50" font-size="24" font-weight="bold" text-anchor="middle">${title}</text>
        <g fill="#754259"><circle cx="365" cy="42" r="3"/><circle cx="377" cy="42" r="3"/><circle cx="389" cy="42" r="3"/></g>
        ${body}
        <rect x="149" y="547" width="122" height="5" rx="2.5" fill="#ad8990"/>
      </g></svg>`;
    return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  }

  const record=phone('卖家的照片',`
    <rect x="15" y="99" width="390" height="325" rx="16" fill="#dda983"/>
    <g transform="translate(259 265) rotate(12)">
      <circle r="127" fill="#b88166" cy="6"/>
      <circle r="127" fill="#392a3e" stroke="#261e30" stroke-width="2"/>
      <g fill="none" stroke="#6e5366" stroke-width="2">
        <circle r="116"/><circle r="111"/><circle r="94"/><circle r="89"/><circle r="74"/><circle r="69"/>
      </g>
      <path fill="#e8b8c7" opacity=".18" d="M0 0 76-101A126 126 0 0 1 124-24Z"/>
      <circle r="47" fill="#ea827f"/><circle r="29" fill="#fcd795"/><circle r="6" fill="#392a3e"/>
    </g>
    <g transform="translate(38 135) rotate(-4 126 126)">
      <rect width="254" height="256" y="5" fill="#53343c" opacity=".25"/>
      <rect width="254" height="256" fill="#fff3ca"/>
      <rect x="9" y="9" width="236" height="238" fill="#69adab"/>
      <circle cx="126" cy="123" r="94" fill="#ffe3a0"/>
      <path fill="#db6e67" d="M9 201Q115 156 245 206V247H9Z"/>
      <g stroke="#583643" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
        <path fill="#f5b65f" d="M72 194Q48 157 65 100Q84 53 140 63Q180 65 190 120Q221 133 206 165Q191 191 157 193L161 221Q107 232 67 204Z"/>
        <path fill="#c67541" d="M105 74Q78 49 54 85Q23 135 59 144Q78 146 90 111Z"/>
        <path fill="#fff4db" stroke="none" d="M145 178Q110 158 147 131Q167 113 193 126Q219 142 199 166Q173 189 145 178Z"/>
        <circle cx="147" cy="108" r="6"/><path d="M180 132Q190 123 204 132Q202 142 193 145Q183 144 180 132Z"/>
        <path d="M133 151q6 14 18 7" fill="none"/>
        <path d="M119 202 202 128" stroke="#397265"/>
      </g>
      <path fill="#397265" d="M146 181q-24-3-30-17 23-2 30 17M157 171q-1 24 17 20-2-14-17-20"/>
      <g fill="#e95868"><circle cx="195" cy="117" r="12"/><circle cx="211" cy="109" r="12"/>
        <circle cx="224" cy="122" r="12"/><circle cx="217" cy="138" r="12"/><circle cx="200" cy="135" r="12"/></g>
      <circle cx="209" cy="124" r="8" fill="#ffe299"/>
    </g>
    <text x="27" y="470" font-size="26" font-weight="bold">老唱片，带原封套</text>
    <text x="27" y="509" font-size="21" fill="#805767">开头三声口哨，还挺清楚。</text>`);

  const chat=phone('唱片卖家',`
    <text x="210" y="122" text-anchor="middle" font-size="20" fill="#936072">刚刚来过</text>
    <path fill="#9fe0d1" d="M135 150h238q12 0 12 12v16l10 9-10 5v39q0 12-12 12H135q-12 0-12-12v-69q0-12 12-12Z"/>
    <g font-size="23">
      <text x="145" y="187">只有封套，没看见碟。</text><text x="145" y="220">是不是漏装了？</text>
      <path fill="#fff" d="M47 266h237q12 0 12 12v42q0 12-12 12H47q-12 0-12-12v-17l-10-6 10-8v-11q0-12 12-12Z"/>
      <text x="55" y="307">寄出来时碟在里面的。</text>
      <rect x="156" y="357" width="229" height="111" rx="14" fill="#704354"/>
      <circle cx="206" cy="412" r="27" fill="#f7c6ae"/><path d="m199 400 20 12-20 12Z" fill="#704354"/>
      <text x="253" y="409" fill="#fffaf3">开箱录像</text>
      <text x="254" y="439" fill="#fed5c4" font-size="19">00:26</text>
      <text x="377" y="501" text-anchor="end" font-size="19" fill="#936072">已读</text>
    </g>`);

  // 没有换镜头的对白按原页替换，切图、音乐、表情和音效仍按原页触发。
  function revise(ev,pages,shots){
    const next={...ev,lines:Object.assign(ev.lines.slice(),pages)};
    if(shots)next.shots={...ev.shots,...shots};
    return next;
  }

  function adapt(id,ev){
    if(!ev?.lines)return ev;
    const key=id.startsWith('__tmpStory_')?ev.voiceScene:id;
    switch(key){
      case 'policeCaseVisit':
        return revise({...ev,closed:true},{
          7:'刘警官：丢的东西有序列号吗？能找到几个算几个。'
        });
      case 'cafe':
        return revise({...ev,art:WCAssets.url('assets/shop_robbed.webp'),closed:true},{
          2:'我把奶茶往桌上一放，清单上多了两个水印。',
          7:'我：数到最后一箱，我就想起监控里那只手。又得从头数。',
          9:'我低头看了好一会儿，才点了点头。'
        },{9:{actor:'我',pose:'serious'}});
      case 'case':
        return revise({...ev,art:WCAssets.url('assets/shop_robbed.webp'),closed:true},{
          4:'刘警官：你报的东西找齐了。来，咱们照着清单再核一遍。',
          6:'我把刘警官的名片压在柜台玻璃底下。边上那张清单，还留着两个圆圆的水印。'
        });
      case 'reopen':
        return revise(ev,{
          2:'我照着照片把找回来的箱子放回原位。最后一箱推上去，刚好挡住墙上那道划痕。'
        });
      case 'mojie2':{
        // 平台的回复和墨桀来店的三句在 playPlotEvent 中追加，旺财的表情也由那里决定。
        const sleeve={actor:'',art:record},messages={actor:'',art:chat};
        return {...ev,inserts:[record,chat],shots:{...ev.shots,2:sleeve,3:sleeve,4:sleeve,5:messages,6:messages},
          lines:[
            '「碟自己买。」行，爸。我知道买哪张了。',
            '小时候，爸每天收摊前都放同一首歌。口哨一响，我就背书包。',
            '我在网上翻了三晚，认出了封套上那只叼着花的小黄狗。',
            '卖家录了几秒给我听。才吹了三声，我的手就往肩上摸。',
            '拆快递时，我特意录了段视频，想给爸听个响。可翻来覆去，手里就一个空封套。',
            '卖家回得挺快。我把开箱录像发过去，那边就没动静了。',
            ev.lines[6],
            '我把快递单和录像一起交给平台，申请退款。手机搁在枕头边，亮一回我看一回。'
          ]};
      }
      case 'videoIntro':
        return revise(ev,{
          0:'我刚要收起桌角的手机，陈默又把电脑放下了。',
          4:'小灯一闪，爪印跟着亮了。就这两秒，陈默看了三遍。'
        });
      case 'legendOffer':
        return revise(ev,{
          2:'我：还没。你这张……里面有碟吧？',
          3:'神秘人：你手上拿的就是。',
          4:'我：……哦。那里面有几首？',
          6:'他收起唱片，走到门口，吹了三声口哨。',
          7:'我摸了摸肩膀，把纸袋收好。'
        },{6:{actor:''},7:{actor:'我',pose:'listen'}});
      case 'day3end':
        return revise(ev,{
          0:'我正收拾桌面，卷帘门底下慢慢钻进来半张传单。',
          1:'韩经理：老板，就耽误您两分钟。',
          2:'我：劳驾，您看看门上贴的。',
          3:'韩经理：看了。六点关门，这才五点五十八。',
          4:'我：再往上看一行。',
          5:'「墙上的钟慢五分钟。」',
          6:'那半张传单慢慢缩了回去。',
          7:'纸角又探出来，我伸爪一抽。背面写着「那您好好歇着」，底下还有三个数。138。'
        });
      case 'police1':
        return revise(ev,{
          0:'下午帮韩经理搬完电脑，他总算把那串号码写全了。回店刚把卷帘门拉到一半，底下就响了两声。',
          4:'我：明天我去帮您搬吧。',
          5:'刘警官：不用。楼下那俩大爷一听说是来你这儿，都抢着要帮忙。'
        });
      case 'mojie6':
        return revise(ev,{
          1:'我：刚在找筷子，没看见你。拉张凳子坐啊。',
          2:'墨桀：这张？左边一摞书，右边一摞纸，我坐哪摞？',
          5:'她从我耳朵后面抽出那双筷子，往我手里一塞，自己坐到了门槛上。'
        });
      case 'meet_chenmo':
        return revise(ev,{
          1:'我：就在你手边。那两只燕子，后来又改了几遍？',
          2:'陈默：记不清了。光甲方的语音我就听了三十多条。',
          4:'陈默：交了。刚才他又发来一条。你听听。',
          5:'「那个，春天的感觉能不能再明显点？」',
          6:'我：这句说了多久？',
          7:'陈默：四十九秒。前头四十六秒都是「那个」。',
          8:'电量刚好充到百分之三十七。我俩盯着那个七，一直等到它跳成八。'
        },{1:{pose:'listen'},5:{actor:''},6:{pose:'tease'},8:{actor:'我',pose:'awkward'}});
      case 'mojie9':
        return revise(ev,{
          0:'墨桀把一台旧电脑往柜台上一放，灰扑了我一脸。',
          2:'我：就这动静，字幕都得跟着抖。',
          3:'墨桀：喏，她说辛苦你了，拿去买点好吃的。',
          6:'墨桀朝我摊开另一只手。手心里躺着一只粉红色的猪鼻子。'
        });
      case 'meet_zhouqin':
        return revise(ev,{
          0:'周芹：小旺，帮阿姨搭把手。这电脑怎么越搬越沉？',
          2:'周芹：我闺女说，今晚还得跟我打视频。等不到明天喽。',
          3:'我：您用手机接啊。',
          4:'周芹：她也这么说。还说晚上打个视频，教我怎么接视频。',
          6:'我俩隔着柜台练了三回。第四回，我手机怎么也不响。',
          7:'周姨对着屏幕笑了。那头有人喊了声「妈，你会啦？」'
        },{1:{pose:'listen'},5:{pose:'tease'},6:{actor:'我',pose:'awkward'},7:{actor:'周芹'}});
      case 'mojie12':
        return revise(ev,{
          0:'墨桀：我发小等会儿来找你。先说好，老规矩。',
          1:'我：懂了。你都跑一趟了，我让他排前面。',
          2:'墨桀：上回我去他店里剪头发，他也跟我说老规矩。',
          3:'我：那不正好？',
          4:'墨桀：然后他给了我这个。',
          5:'我接过一张小纸条。上头印着「您前面还有二十七位」。'
        },{5:{actor:''}});
      case 'policeBulk':
        return revise(ev,{
          2:'刘警官：嗯。活动室有台老电脑，想放陈默拍的片子。你有空来看看？',
          3:'我：什么时候试放？',
          4:'刘警官：下礼拜。就来俩大爷，搬两把椅子就够。',
          5:'我：您上回说来俩大爷，最后来了几个？',
          6:'刘警官：……我再去借几把。'
        },{5:{pose:'tease'}});
      case 'mojie17':
        return revise(ev,{
          1:'墨桀：八碗牛肉面？你要请全班吃饭，这哪够啊？',
          2:'我：一组八碗。给学校出道练习题，教他们用表格算夜宵。'
        });
      case 'mojie24':
        return revise(ev,{
          0:'墨桀：隔壁老王门上贴的「马上回来」，你看了没？',
          1:'我：看了。最底下还有一行小字。',
          2:'墨桀：「急事找隔壁旺财。」嚯，我还以为这是打印机漏墨了。',
          3:'我：所以我也贴了一张。',
          5:'我把玻璃门上那张纸的最后一个角按平。',
          6:'「老王什么时候回来，我也不知道。」'
        },{5:{actor:''}});
      case 'mojie30':
        return revise(ev,{
          0:'重开满一个月，墨桀拎了两瓶汽水过来。叮，叮。钥匙圈上的旧开瓶器头一回派上了用场。'
        });
      // 开张、失窃、还借条、转租等沿用原文。
      default:return ev;
    }
  }

  return {adapt};
})();
