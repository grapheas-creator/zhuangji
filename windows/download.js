'use strict';
(()=>{
const $=id=>document.getElementById(id);
const primary=new URL('./', location.href);
const mirror='https://raw.githubusercontent.com/grapheas-creator/zhuangji/dd9394eee9dac9728329d2454620ca9b3903b5e9/windows/';
const labels={setup:'安装版 EXE',portable:'免安装版 ZIP'};
const hashes={setup:'829d8a84591ff890d0df5b3d6730e2dd4155d25de6033156aa508dc3b569e83b',portable:'77e38b4ecef4b792911238fd8de4d64920475a0db26ec0dbcb05a75acd2914e1'};
const mb=b=>(b/1048576).toFixed(1);
let current,objectURL,copyTimer;
$('copy').onclick=async()=>{
 const target=location.href;
 const s=$('copy').querySelector('span');
 try{
  await navigator.clipboard.writeText(target);
  s.textContent='已复制';clearTimeout(copyTimer);
  copyTimer=setTimeout(()=>s.textContent='复制网址',2200);
 }catch{
  $('linkMsg').hidden=false;$('linkMsg').textContent=target;
  const range=document.createRange();range.selectNodeContents($('linkMsg'));
  getSelection().removeAllRanges();getSelection().addRange(range);
 }
};
const alive=(job,id)=>job===current&&id===job.id;
async function read(job,id,path,check){
 for(let i=0;i<4&&alive(job,id);i++){
  const c=new AbortController();
  job.requests.add(c);
  let timer=setTimeout(()=>c.abort(),i>1?70000:30000);
  try{
   const u=new URL(path,i%2?mirror:primary);
   const r=await fetch(u,{signal:c.signal,cache:i>1?'reload':'default',credentials:'omit',referrerPolicy:'no-referrer'});
   if(!r.ok)throw Error('HTTP '+r.status);
   const value=await check(r);
   if(!value)throw Error('文件校验失败');
   return value;
  }catch(e){if(i===3)throw e;}
  finally{clearTimeout(timer);job.requests.delete(c)}
 }
 throw Error('cancel');
}
async function fetchPart(job,id,index){
 const [hash,length]=job.file.parts[index];
 const part=await read(job,id,'files/'+hash+'.bin',async r=>{
  const data=await r.arrayBuffer();
  if(data.byteLength!==length)return;
  const digest=await crypto.subtle.digest('SHA-256',data);
  const hex=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  if(hex===hash)return new Blob([data]);
 });
 if(!alive(job,id))return;
 job.blocks[index]=part;job.bytes+=part.size;
 const pct=Math.floor(100*job.bytes/job.file.size);
 $('meter').value=pct;$('percent').textContent=pct+'%';
 $('info').textContent=mb(job.bytes)+' / '+mb(job.file.size)+' MiB · 请保持本页打开';
}
function halt(job){
 job.id++;job.running=false;
 for(const c of job.requests)c.abort();
}
function pause(job,error){
 halt(job);
 $('pause').textContent=error?'重试':'继续下载';
 $('info').textContent=error?'连接中断，点重试继续下载。':'下载已暂停，已完成 '+mb(job.bytes)+' MiB';
}
async function run(job){
 const id=++job.id;
 job.running=true;
 $('pause').textContent='暂停';
 $('info').textContent='正在连接下载站…';
 if(!window.crypto?.subtle){
  $('info').textContent='请用电脑上的 Edge 或 Chrome 打开本页。';
  $('pause').hidden=true;
  return;
 }
 try{
  if(!job.file){
   const f=await read(job,id,'files.json?v=01453',async r=>{
    const data=(await r.json())[job.type];
    if(data?.sha256===hashes[job.type]&&data.parts.reduce((sum,p)=>sum+p[1],0)===data.size&&data.parts.every(p=>/^[a-f0-9]{64}$/.test(p[0])))return data;
   });
   if(!alive(job,id))return;
   job.file=f;
  }
  let k=0;
  const worker=async()=>{
   while(alive(job,id)&&k<job.file.parts.length){
    const i=k++;
    if(!job.blocks[i])await fetchPart(job,id,i);
   }
  };
  await Promise.all([worker(),worker(),worker(),worker()]);
  if(!alive(job,id))return;
  const file=new Blob(job.blocks,{type:job.type==='setup'?'application/octet-stream':'application/zip'});
  if(file.size!==job.file.size)throw Error('长度不匹配');
  objectURL=URL.createObjectURL(file);
  const link=$('save');
  link.href=objectURL;link.download=job.file.name;
  link.hidden=false;$('pause').hidden=true;$('back').textContent='返回';
  $('info').textContent='校验通过。如未自动下载，请点「保存文件」。';
  job.blocks=[];job.running=false;
  link.click();
 }catch(e){
  if(alive(job,id)){console.warn('下载中断',e);pause(job,true);}
 }
}
function start(type){
 if(current)return;
 $('options').hidden=true;$('transfer').hidden=false;
 $('kind').textContent=labels[type];$('meter').value=0;$('percent').textContent='0%';
 $('pause').hidden=false;$('save').hidden=true;$('back').textContent='取消下载';
 current={type,blocks:[],requests:new Set(),id:0,bytes:0};
 run(current);
}
$('pause').onclick=()=>current.running?pause(current,false):run(current);
$('back').onclick=()=>{
 if(current)halt(current);
 current=null;
 if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null}
 $('save').removeAttribute('href');
 $('transfer').hidden=true;$('options').hidden=false;
 if(location.search)history.replaceState(null,'',primary.href);
};
for(const type of Object.keys(labels))$(type).onclick=()=>start(type);
const wanted=new URLSearchParams(location.search).get('download');
if(wanted==='exe')start('setup');
if(wanted==='zip')start('portable');
})();
