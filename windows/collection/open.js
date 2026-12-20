'use strict';
const $=id=>document.getElementById(id);
const notice=message=>{$('note').textContent=message;};

// 链接中 # 后的部分只在收件人的浏览器中使用。下载的是游戏原生的 JSON 存档。
async function prepare(){
  const token=location.hash.slice(1);
  if(!/^[\w-]{43}$/.test(token))throw Error('Incomplete link');
  const raw=atob(token.replace(/-/g,'+').replace(/_/g,'/')+'=');
  const key=await crypto.subtle.importKey('raw',Uint8Array.from(raw,c=>c.charCodeAt(0)),'AES-GCM',false,['decrypt']);
  async function read(id){
    const response=await fetch(id+'.bin?v=1',{credentials:'omit'});
    if(!response.ok)throw Error('Save unavailable');
    const file=new Uint8Array(await response.arrayBuffer());
    return crypto.subtle.decrypt({name:'AES-GCM',iv:file.slice(0,12)},key,file.slice(12));
  }
  const [first,other]=await Promise.all(['a','b'].map(read));
  const {state}=JSON.parse(new TextDecoder().decode(first));
  const day=state.day-state.story.flags.reopenDay+1;
  $('name').textContent='重开第 '+day+' 天';
  $('balance').textContent='旺财难度 · 现金 ¥'+state.cash.toLocaleString('zh-CN');
  $('summary').textContent='25 段故事、12 张照片、5 款手办和 2 套唱片已收齐。选一份下载，两份的剧情选择不同。';
  for(const [id,bytes] of [['save',first],['branch',other]]){
    const link=$(id);
    link.href=URL.createObjectURL(new Blob([bytes],{type:'application/json'}));
    link.querySelector('small').textContent='JSON · '+Math.ceil(bytes.byteLength/1024)+' KB';
    link.hidden=false;
    link.onclick=()=>notice('在「读取存档」里点「导入存档」，选择刚下载的 JSON 文件。');
  }
  for(const id of ['balance','summary','copy'])$(id).hidden=false;
  notice('导入会覆盖自动存档，请先把原进度保存到手动槽位。');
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
prepare().catch(()=>{
  $('name').textContent='未能读取存档';
  notice('请用 Edge 或 Chrome 打开完整的存档链接，保留 # 后面的内容。');
});
