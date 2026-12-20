'use strict';
const $=id=>document.getElementById(id);
const notice=message=>{$('note').textContent=message;};

// 链接中 # 后的部分只在收件人的浏览器中使用。下载的是游戏原生的 JSON 存档。
async function prepare(){
  const token=location.hash.slice(1);
  if(!/^[\w-]{43}$/.test(token))throw Error('Incomplete link');
  const raw=atob(token.replace(/-/g,'+').replace(/_/g,'/')+'=');
  const key=await crypto.subtle.importKey('raw',Uint8Array.from(raw,c=>c.charCodeAt(0)),'AES-GCM',false,['decrypt']);
  const response=await fetch('game.bin?v=1',{credentials:'omit'});
  if(!response.ok)throw Error('Save unavailable');
  const file=new Uint8Array(await response.arrayBuffer());
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:file.slice(0,12)},key,file.slice(12));
  const {state}=JSON.parse(new TextDecoder().decode(bytes));
  const day=state.day-state.story.flags.reopenDay+1;
  $('name').textContent='重开第 '+day+' 天';
  $('balance').textContent='现金 ¥'+state.cash.toLocaleString('zh-CN');
  $('summary').textContent='旺财难度 · '+state.jobs.length+' 张待接工单 · 库存 '+state.inv.length+' 件';
  $('save').href=URL.createObjectURL(new Blob([bytes],{type:'application/json'}));
  for(const id of ['balance','summary','save','copy'])$(id).hidden=false;
  notice('在手机上查看时，可复制完整链接到电脑下载。');
}
$('copy').onclick=async()=>{
  try{
    await navigator.clipboard.writeText(location.href);
    notice('链接已复制。发到电脑后，用浏览器打开即可。');
  }catch{
    const field=$('manual');
    field.value=location.href;
    field.hidden=false;
    field.select();
    notice('请复制下方的完整链接。');
  }
};
$('save').onclick=()=>notice('请在浏览器下载列表中找到 JSON 文件，导入时直接选它。');
prepare().catch(()=>{
  $('name').textContent='未能读取存档';
  notice('请用 Edge 或 Chrome 打开完整的存档链接，保留 # 后面的内容。');
});
