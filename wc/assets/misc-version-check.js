
/* ===== 自动更新 =====
   1) 打开页面先拿 version.json（no-store 绕过缓存）比对版本
   2) 线上版本较新且仍在标题页 → 显示「发现新版本，正在更新…」→ 换带 ?v= 的地址重载
   3) 重载后弹出「游戏已更新到 vX」提示条，几秒后自动消失 */
(function(){
  try{
    var cur=(typeof APP_BUILD==='string')?APP_BUILD:'';
    if(!cur||!/^https?:$/.test(location.protocol))return;
    var KEY='wczj_reloaded_for', DONEFLAG='wczj_updated_to';

    /* ---- 刚更新完：给一条提示 ---- */
    try{
      var done=sessionStorage.getItem(DONEFLAG);
      if(done&&done===cur){
        sessionStorage.removeItem(DONEFLAG);
        setTimeout(function(){
          /* 不要用游戏自带的 toast（那是深棕色），统一走下面这套奶油樱花样式 */
          var t=document.createElement('div');
          t.textContent='游戏已更新到 v'+cur;
          t.style.cssText='position:fixed;left:50%;top:13%;transform:translateX(-50%);z-index:100000;'+
            'padding:11px 22px;border-radius:14px;background:linear-gradient(180deg,#fffdfa,#fdf2e7);'+
            'color:#8c4351;font:400 14px/1.5 "WCCute","PingFang SC",sans-serif;letter-spacing:.5px;'+
            'box-shadow:0 14px 30px -16px rgba(160,90,110,.6);'+
            'border:1px solid rgba(242,138,164,.55);'+
            'pointer-events:none;opacity:0;transition:opacity .3s ease';
          document.body.appendChild(t);
          requestAnimationFrame(function(){t.style.opacity='1';});
          setTimeout(function(){t.style.opacity='0';setTimeout(function(){try{t.remove();}catch(e){}},400);},2600);
        },1200);
      }
    }catch(e){}

    /* ---- 检查新版本（可重复调用） ---- */
    var checking=false, retries=0, retryTimer;
    async function checkVersion(){
      if(checking||window.__inGame)return;
      clearTimeout(retryTimer);
      checking=true;
      try{
        const r=await fetch('../apk/version.json?ts='+Date.now(),{cache:'no-store'});
        if(!r.ok)throw new Error('HTTP '+r.status);
        const data=await r.json();
        retries=0;
        const remote=String(data.content||'');
        if(window.__inGame||!/^\d+$/.test(remote)||Number(remote)<=Number(cur))return;
        /* CDN 仍返回旧 HTML 时，同一目标版本只尝试一次，保留其它启动参数。 */
        const u=new URL(location.href);
        if(u.searchParams.get('v')===remote||sessionStorage.getItem(KEY)===remote)return;
        const b=document.createElement('div');
        b.textContent='发现新版本 v'+remote+'，正在更新…';
        b.style.cssText='position:fixed;left:50%;top:13%;transform:translateX(-50%);z-index:100000;'+
          'padding:11px 22px;border-radius:14px;background:linear-gradient(180deg,#fffdfa,#fdf2e7);'+
          'color:#8c4351;font:400 14px/1.5 "WCCute","PingFang SC",sans-serif;letter-spacing:.5px;'+
          'box-shadow:0 14px 30px -16px rgba(160,90,110,.6);'+
          'border:1px solid rgba(242,138,164,.55);pointer-events:none';
        document.body.appendChild(b);
        await new Promise(resolve=>setTimeout(resolve,900));
        b.remove();
        if(window.__inGame)return;
        sessionStorage.setItem(KEY,remote);
        sessionStorage.setItem(DONEFLAG,remote);
        u.searchParams.set('v',remote);
        u.searchParams.set('t',String(Date.now()));
        location.replace(u.toString());
      }catch(e){
        if(++retries<4)retryTimer=setTimeout(checkVersion,2500);
      }finally{
        checking=false;
      }
    }
    checkVersion();
    setInterval(checkVersion,180000);
    window.addEventListener('online',()=>{retries=0;checkVersion();});
    document.addEventListener('visibilitychange',()=>{
      if(document.visibilityState==='visible')checkVersion();
    });
  }catch(e){}
})();
