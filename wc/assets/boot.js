/* 安卓在线版。按文件校验、缓存，全部就绪后再执行脚本，避免游戏逻辑提前读写存档。 */
(async function(){
  'use strict';
  if(!window.WCBridge && !/WCShell\//i.test(navigator.userAgent))return;
  const byId=id=>document.getElementById(id);
  const build=document.currentScript.dataset.build;
  const refresh=new URLSearchParams(location.search).get('assetSync');
  const manifest='assets/resources.json?v='+build;
  const message=byId('bootMessage'), retry=byId('bootRetry');
  const urls=new Map(),packs=new Map();
  let cache, saved=0, received=0, network=0, total=0, started=false;
  let last=performance.now(), lastBytes=0, speed=0, done=0;
  const active=new Set();
  const mb=n=>(n/1e6).toFixed(2);
  const formatRate=n=>n>=1e6?mb(n)+' MB/s':Math.round(n/1000)+' KB/s';
  function paint(){
    const now=performance.now(), dt=now-last;
    if(dt>=450){
      speed=(network-lastBytes)*1000/dt;
      last=now;lastBytes=network;
    }
    const count=saved+received;
    const percent=done===total?100:Math.min(99,Math.floor(count*100/total));
    byId('bootProgress').value=percent;
    byId('bootPercent').textContent=percent+'%';
    byId('bootSize').textContent=mb(count)+' / '+mb(total)+' MB';
    byId('bootSpeed').textContent=formatRate(speed);
    byId('bootHint').textContent=saved?'已复用 '+mb(saved)+' MB 本地资源':'首次下载建议使用 Wi-Fi';
  }

  // 部分 WebView 的本地存储操作可能一直不返回，超时后本次启动改用内存。
  async function cacheIO(operation){
    let timer;
    try{
      return await Promise.race([operation,new Promise((_,reject)=>{
        timer=setTimeout(()=>{cache=null;reject(new Error('本地缓存超时'));},10000);
      })]);
    }finally{clearTimeout(timer);}
  }
  async function valid(bytes,file){
    if(bytes.byteLength!==file.size)return false;
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')===file.sha256;
  }
  // 读到新数据就重置超时，低速连接也能继续。
  function mismatch(){
    const e=new Error('资源校验失败');
    e.mismatch=true;
    return e;
  }
  async function download(url,file,timeout=25000){
    const controller=new AbortController();
    active.add(controller);
    let timer, pending=0;
    function reset(){
      clearTimeout(timer);
      timer=setTimeout(()=>controller.abort(),timeout);
    }
    try{
      reset();
      const response=await fetch(url,{signal:controller.signal,cache:'no-store'});
      if(file&&response.status===404)throw mismatch();
      if(!response.ok)throw new Error('HTTP '+response.status);
      if(!file)return await response.json();
      const bytes=new Uint8Array(file.size);
      const reader=response.body.getReader();
      while(true){
        const {value,done}=await reader.read();
        if(done)break;
        reset();
        if(value.byteLength>bytes.byteLength-pending){controller.abort();throw mismatch();}
        bytes.set(value,pending);
        pending+=value.length;
        received+=value.length;network+=value.length;
      }
      if(pending!==file.size||!await valid(bytes,file))throw mismatch();
      return bytes;
    }catch(e){
      received-=pending;
      throw e;
    }finally{
      clearTimeout(timer);
      active.delete(controller);
    }
  }
  async function prepare(file){
    const key=new URL(file.path+'?sha='+file.sha256,location.href).href;
    let bytes;
    if(cache){
      try{
        const hit=await cacheIO(cache.match(key));
        if(hit){
          const data=await cacheIO(hit.arrayBuffer());
          if(await valid(data,file)){bytes=data;saved+=file.size;}
        }
      }catch(e){console.warn('本地资源读取失败',file.path);}
    }
    if(!bytes){
      if(stopped)return;
      message.textContent='正在下载游戏资源';
      try{bytes=await download(key,file);}
      catch(e){
        if(stopped)throw e;
        bytes=await download(key+'&retry=1',file);
      }
      if(cache){
        try{await cacheIO(cache.put(key,new Response(bytes)));}
        catch(e){console.warn('本次资源仅在内存中使用',file.path);}
      }
    }
    const ext=file.path.split('.').pop();
    const type={css:'text/css',js:'application/javascript',webp:'image/webp',png:'image/png',jpeg:'image/jpeg',webm:'video/webm',mp4:'video/mp4',ogg:'audio/ogg'}[ext];
    // 配音包按句切片，只解码正在播放的那一句。
    if(ext==='bin')packs.set(file.path,new Blob([bytes]));
    else urls.set(file.path,URL.createObjectURL(new Blob([bytes],{type})));
    done+=file.size;
  }
  function execute(file){
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=urls.get(file.path);
      script.onload=resolve;
      script.onerror=()=>reject(new Error(file.path));
      document.head.appendChild(script);
    });
  }

  // 发布期间可能同时拿到旧清单和新文件。仅在资源清单确实更新时自动重载一次。
  // 新入口按新清单重新校验。切换前不运行脚本，也不清理原版本缓存。
  async function checkRelease(files){
    message.textContent='正在核对更新版本';
    const url=new URL(location.href);
    const stamp=String(Date.now());
    try{
      const latest=await download(manifest+'&sync='+stamp,null,4800);
      if(!Array.isArray(latest)||!latest.length)return false;
      const next=new Map(latest.map(x=>[x.path,x.sha256]));
      if(!next.has('assets/game.js')||files.length===latest.length&&
         files.every(x=>next.get(x.path)===x.sha256))return false;
      url.searchParams.set('assetSync',stamp);
      message.textContent='发现新版资源，正在重新加载';
      location.replace(url.href);
      return true;
    }catch(e){return false;}
  }

  let stopped=false,ticker,files;
  try{
    files=await download(manifest+(refresh?'&sync='+encodeURIComponent(refresh):''));
    total=files.reduce((sum,file)=>sum+file.size,0);
    message.textContent='正在检查本地资源';
    window.clearTimeout(window.wcBootTimer);
    retry.hidden=true;
    byId('bootDetails').hidden=false;
    paint();
    ticker=setInterval(paint,150);
    try{cache=await cacheIO(caches.open('wc-verified-v1'));}catch(e){/* 无持久缓存时使用内存 */ }
    let next=0;
    async function worker(){
      while(!stopped&&next<files.length)await prepare(files[next++]);
    }
    await Promise.all(Array.from({length:5},worker));
    clearInterval(ticker);
    speed=0;paint();
    message.textContent='资源已就绪，正在开店';
    byId('bootSpeed').textContent='校验完成';
    // 脚本执行和标题页初始化也保留手动重试入口。
    window.wcBootTimer=setTimeout(()=>{
      if(!window.__bootStillDone){
        message.textContent='启动时间较长，请重新加载';
        retry.hidden=false;
      }
    },15000);
    started=true;
    let ready;
    window.WCAssets={
      url:path=>urls.get(path),
      pack:path=>packs.get(path),
      ready:new Promise(resolve=>{ready=resolve;})
    };
    document.documentElement.style.setProperty('--pc-wall','url("'+urls.get('assets/pc_wall.webp')+'")');
    let failure;
    const onError=event=>{failure=event.error||new Error(event.message);};
    window.addEventListener('error',onError);
    for(const file of files){
      if(!file.path.endsWith('.js'))continue;
      await execute(file);
      if(failure)throw failure;
    }
    window.removeEventListener('error',onError);
    ready();
    if(refresh)try{
      const url=new URL(location.href);
      url.searchParams.delete('assetSync');
      history.replaceState(history.state,'',url.href);
    }catch(e){}
    // 仅清理本游戏缓存中被更新替换的文件。
    if(cache){
      const keep=new Set(files.map(f=>new URL(f.path+'?sha='+f.sha256,location.href).href));
      cache.keys().then(keys=>Promise.all(keys.filter(k=>!keep.has(k.url)).map(k=>cache.delete(k)))).catch(()=>{});
    }
  }catch(e){
    stopped=true;
    for(const controller of active)controller.abort();
    clearInterval(ticker);
    clearTimeout(window.wcBootTimer);
    if(total){speed=0;paint();}
    byId('bootSpeed').textContent='已暂停';
    if(!started&&!refresh&&files&&e.mismatch&&await checkRelease(files))return;
    message.textContent=started?'游戏启动失败，请重试':e.mismatch?'资源校验失败，请重新加载':'资源未下载完成，请检查网络';
    retry.hidden=false;
    console.error('启动失败',e);
  }
})();
