/* 让音频时钟衔接每段配乐，不用 setTimeout 或媒体的 ended 事件决定落拍。
   常驻当前、下一段。每段只解码约 6 秒，低内存设备不必展开整首歌。 */
(function(){
  'use strict';

  async function decode(ctx,bytes,head,part){
    // 复制 OpusHead、音源声明与这一段的数据页。构建时已按独立音流
    // 计算好页序号、时间戳及校验和。两端留给解码器的重叠部分不会播放两遍。
    const chunk=new Uint8Array(head+part.to-part.from);
    chunk.set(bytes.subarray(0,head));
    chunk.set(bytes.subarray(part.from,part.to),head);
    for(const [at,raw] of part.headers){
      const patch=atob(raw);
      for(let i=0;i<patch.length;i++)chunk[at+i]=patch.charCodeAt(i);
    }
    return ctx.decodeAudioData(chunk.buffer);
  }

  window.WCScore=function(ctx,out,name,url){
    const {duration,head,parts}=WC_SCORE[name];
    const input=fetch(url).then(r=>r.arrayBuffer()).then(ab=>new Uint8Array(ab));
    const nodes=new Set();
    const decoding=new Map();
    function getBuffer(bytes,index){
      if(!decoding.has(index)){
        const pending=decode(ctx,bytes,head,parts[index]).finally(()=>decoding.delete(index));
        decoding.set(index,pending);
      }
      return decoding.get(index);
    }
    let paused=true,position=0,origin=null,token=0;
    function currentTime(){
      return origin==null ? position : Math.max(position,ctx.currentTime-origin)%duration;
    }
    function pause(){
      if(paused)return;
      position=currentTime();
      origin=null;
      paused=true;
      token++;
      for(const node of nodes){
        node.onended=null;
        node.stop();
        node.disconnect();
      }
      nodes.clear();
    }
    async function play(){
      if(!paused)return;
      paused=false;
      const turn=++token;
      let index=parts.reduce((k,p,i)=>p.at<=position?i:k,0);
      let offset=position-parts[index].at;
      let nextAt=null,busy=false,primed=null;
      const end=i=>parts[i+1]?.at??duration;
      async function queue(){
        if(busy||turn!==token||nodes.size>=2)return;
        busy=true;
        try{
          const bytes=await input;
          if(turn!==token)return;
          const part=parts[index];
          const length=end(index)-part.at-offset;
          let buffer=primed;
          primed=null;
          if(nextAt==null&&length<1){
            // 在段尾暂停过，恢复前就把紧随其后的那段准备好。
            [buffer,primed]=await Promise.all([
              getBuffer(bytes,index),getBuffer(bytes,(index+1)%parts.length)
            ]);
          }else if(!buffer)buffer=await getBuffer(bytes,index);
          if(turn!==token)return;
          if(buffer.duration+.0001<part.skip+offset+length)throw new Error('配乐片段不完整');
          const node=ctx.createBufferSource();
          node.buffer=buffer;
          node.connect(out);
          node.onended=()=>{
            nodes.delete(node);
            node.disconnect();
            queue();
          };
          nodes.add(node);
          const first=nextAt==null;
          if(first||nextAt<ctx.currentTime){
            // 留足几个渲染块供设备启动，首音对齐到整数采样帧。
            nextAt=Math.ceil((ctx.currentTime+.048)*ctx.sampleRate/128)*128/ctx.sampleRate;
            position=part.at+offset;
            origin=nextAt-position;
          }
          node.start(nextAt,part.skip+offset);
          nextAt=Math.round((nextAt+length)*ctx.sampleRate)/ctx.sampleRate;
          node.stop(nextAt);
          index=(index+1)%parts.length;
          offset=0;
          if(first)player.onplaying?.();
        }catch(e){
          if(turn===token){pause();player.onerror?.(e);}
          return;
        }finally{busy=false;}
        queue();
      }
      await queue();
    }
    const player={play,pause,get paused(){return paused;},get currentTime(){return currentTime();}};
    return player;
  };
  // 有限谱面需要提前知道第一个采样帧落下的时间。仅准备这段委托用到的音频页，
  // 已有段落在暂停恢复、重试时复用。页面两端的编码预卷不计入谱面的时间。
  window.WCScore.excerpt=async(ctx,name,start,duration,alive)=>{
    const track=WC_SCORE[name],url=WCAssets.url('assets/audio/'+name+'.ogg');
    const bytes=new Uint8Array(await (await fetch(url)).arrayBuffer());
    const clips=[];
    try{
      for(let i=0;i<track.parts.length&&alive();i++){
        const part=track.parts[i];
        const from=Math.max(start,part.at);
        const to=Math.min(start+duration,track.parts[i+1]?.at??track.duration);
        if(to-from<.0001)continue;
        const buffer=await decode(ctx,bytes,track.head,part);
        const offset=part.skip+from-part.at;
        if(buffer.duration+.0001<offset+to-from)throw new Error('片段不完整');
        clips.push({at:from-start,buffer,offset,length:to-from});
      }
      if(Math.abs(clips.reduce((s,p)=>s+p.length,0)-duration)>.001)throw new Error('超出谱面长度');
      return clips;
    }catch(e){
      if(!alive())return [];
      // 部分 WebView 只能解码完整 Ogg。
      const buffer=await ctx.decodeAudioData(bytes.buffer);
      if(buffer.duration+.001<start+duration)throw e;
      return [{at:0,buffer,offset:start,length:duration}];
    }
  };
})();
