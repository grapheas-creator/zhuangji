
/* ===== 自动更新 =====
   1) 打开页面先拿 version.json（no-store 绕过缓存）比对版本
   2) 线上版本较新且仍在标题页 → 显示「发现新版本，正在更新…」→ 换带 ?v= 的地址重载
   3) 重载后用标题页的版本入口提示更新成功，保留对话框给玩家操作 */
(function(){
  try{
    var cur=(typeof APP_BUILD==='string')?APP_BUILD:'';
    if(!cur||!/^https?:$/.test(location.protocol))return;
    var KEY='wczj_reloaded_for', DONEFLAG='wczj_updated_to';

    try{
      if(sessionStorage.getItem(DONEFLAG)===cur){
        sessionStorage.removeItem(DONEFLAG);
        var badge=document.getElementById('runModeBadge');
        if(badge)badge.textContent='已更新 '+cur+' · 更新说明';
      }
    }catch(e){}

    /* ---- 检查新版本（可重复调用） ---- */
    var checking=false, retries=0, retryTimer;
    async function checkVersion(){
      if(checking||!canAutoUpdate())return;
      clearTimeout(retryTimer);
      checking=true;
      try{
        const r=await fetch('../apk/version.json?ts='+Date.now(),{cache:'no-store'});
        if(!r.ok)throw new Error('HTTP '+r.status);
        const data=await r.json();
        retries=0;
        const remote=String(data.content||'');
        if(!canAutoUpdate()||!/^\d+$/.test(remote)||Number(remote)<=Number(cur))return;
        /* CDN 仍返回旧 HTML 时，同一目标版本只尝试一次，保留其它启动参数。 */
        const u=new URL(location.href);
        if(u.searchParams.get('v')===remote||sessionStorage.getItem(KEY)===remote)return;
        const b=document.createElement('div');
        b.textContent='发现新版本 v'+remote+'，正在更新…';
        b.style.cssText='position:fixed;left:50%;top:13%;transform:translateX(-50%);z-index:100000;'+
          'padding:11px 22px;border-radius:14px;background:linear-gradient(180deg,#fffafd,#fff0f7);'+
          'color:#9c2358;font:400 14px/1.5 "WCCute","PingFang SC",sans-serif;letter-spacing:.5px;'+
          'box-shadow:0 14px 30px -16px rgba(195,75,130,.6);'+
          'border:1px solid rgba(242,138,164,.55);pointer-events:none';
        // 留在标题层，玩家立即读档时提示不会盖住弹窗。
        document.getElementById('titleScr').appendChild(b);
        await new Promise(resolve=>setTimeout(resolve,900));
        b.remove();
        if(!canAutoUpdate())return;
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
