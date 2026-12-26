'use strict'
// 只在主进程拉取发行者签名的游戏内容。窗口仍是原有的本地协议和沙盒。
const {createHash,verify}=require('node:crypto')
const {mkdir,readFile,stat,writeFile,rename,unlink}=require('node:fs/promises')
const {join}=require('node:path')
const key='-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAqkDKhr0n8iNNamf1QYLfqmAjcy2NRgXNaMdOkG7V+dw=\n-----END PUBLIC KEY-----'
const sources=[
  'https://www.rkbtz.top/zhuangji/windows/updates/',
  'https://grapheas-creator.github.io/zhuangji/windows/updates/',
  'https://raw.githubusercontent.com/grapheas-creator/zhuangji/main/windows/updates/'
]
const hash=data=>createHash('sha256').update(data).digest('hex')
const MiB=1024*1024

function manifest(raw){
  if(raw.length>MiB)throw Error('manifest too large')
  const {message,signature}=JSON.parse(raw)
  if(typeof message!=='string'||!verify(null,Buffer.from(message),key,Buffer.from(signature,'base64')))
    throw Error('unverified release')
  const {channel,version,files}=JSON.parse(message)
  if(channel!=='wangcai-pc-v1'||!/^\d{5}$/.test(version)||!Array.isArray(files)||files.length>3000)
    throw Error('incompatible release')
  const seen=new Set()
  for(const [name,size,digest] of files){
    if(!/^([a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+[a-zA-Z0-9._-]*\.(css|html|js|json|png|webp|jpeg|jpg|ogg|mp3|mp4|webm|woff2|bin)$/.test(name)
      ||seen.has(name)||!Number.isSafeInteger(size)||size<1||size>96*MiB||!/^[0-9a-f]{64}$/.test(digest))
      throw Error('invalid file entry')
    seen.add(name)
  }
  for(const file of ['index.html','assets/boot.js','assets/resources.json','assets/game.js','controls.js'])
    if(!seen.has(file))throw Error('incomplete release')
  return {version,files}
}

async function createStore({dir,base,initial,build,fetcher}){
  const baked=new Map(initial.map(([path,bytes,digest])=>[path,{path:join(base,path),bytes,digest}]))
  const cache=join(dir,'content-v1')
  const marker=join(cache,'current.json')
  const current={version:build,index:new Map([...baked].map(([p,v])=>['/wc/'+p,v]))}
  let candidate,prepared,busy=null
  const local=digest=>join(cache,digest+'.bin')
  function plan(release){
    const index=new Map(),parts=new Map()
    for(const [name,bytes,digest] of release.files){
      const bakedFile=baked.get(name)
      if(bakedFile?.digest===digest&&bakedFile.bytes===bytes)index.set('/wc/'+name,bakedFile)
      else{
        const item={path:local(digest),bytes,digest}
        index.set('/wc/'+name,item)
        parts.set(digest,item)
      }
    }
    const bytes=[...parts.values()].reduce((n,p)=>n+p.bytes,0)
    if(bytes>320*MiB)throw Error('shell upgrade required')
    return {index,parts,bytes,version:release.version}
  }
  async function validFile(part){
    try{
      return (await stat(part.path)).size===part.bytes&&hash(await readFile(part.path))===part.digest
    }catch{return false}
  }
  async function put(path,data){
    const tmp=path+'.writing'
    try{await writeFile(tmp,data);await rename(tmp,path)}
    finally{await unlink(tmp).catch(()=>{})}
  }
  try{
    const release=manifest(await readFile(marker))
    if(release.version>build){
      const recent=plan(release)
      for(const part of recent.parts.values())if(!(await validFile(part)))throw Error('damaged content')
      current.index=recent.index;current.version=recent.version
    }
  }catch{/* 没有完整更新时，始终可以从安装包离线启动。 */}

  async function receive(file,limit,validate,order=sources){
    let verified
    for(const url of order){
      const ctl=new AbortController()
      const timeout=setTimeout(()=>ctl.abort(),verified?2500:file==='stable.json'?8500:65000)
      try{
        const res=await fetcher(url+file,{method:'GET',cache:'no-store',redirect:'error',
          credentials:'omit',signal:ctl.signal})
        // Fetch decodes the response stream but may retain the wire size.
        // A gzip wrapper can make an already compressed Opus track larger.
        const encoding=res.headers.get('content-encoding')?.trim()
        const encoded=/^(gzip|br|deflate|zstd)$/i.test(encoding||'')
        if(!res.ok||(!encoded&&Number(res.headers.get('content-length'))>limit))
          throw Error('response unavailable')
        const chunks=[]
        let received=0
        for await(const buf of res.body){
          received+=buf.length
          if(received>limit)throw Error('invalid download size')
          chunks.push(buf)
        }
        const data=Buffer.concat(chunks)
        const result=validate(data,url)
        // 国内站可能比已安装版本旧。其他线路也没新版时，保留已验签的答复。
        if(file!=='stable.json'||result.release.version>current.version)return result
        if(!verified||result.release.version>verified.release.version)verified=result
      }catch{ctl.abort()}finally{clearTimeout(timeout)}
    }
    if(verified)return verified
    throw Error('no verified response')
  }
  function view(){
    if(prepared)return {state:'ready',version:prepared.version}
    if(candidate)return {state:'available',version:candidate.version,bytes:candidate.bytes}
    return {state:'latest',version:current.version}
  }
  async function work(action){
    if(action==='check'&&!prepared){
      const {release,data,origin}=await receive('stable.json',MiB,(data,origin)=>({data,origin,release:manifest(data)}))
      if(release.version>current.version){
        const next=plan(release)
        // 清单来自备用站时，先向它取本版分块，避免对尚未同步的站点逐块重试。
        candidate={...next,data,order:[origin,...sources.filter(url=>url!==origin)]}
        candidate.bytes=0
        for(const part of next.parts.values())
          if(!await validFile(part))candidate.bytes+=part.bytes
      }
    }else if(action==='download'&&candidate&&!prepared){
      await mkdir(cache,{recursive:true})
      const parts=[...candidate.parts.values()]
      const take=async()=>{
        while(parts.length){
          const part=parts.pop()
          if(await validFile(part))continue
          const bytes=await receive('parts/'+part.digest+'.bin',part.bytes,data=>{
            if(data.length!==part.bytes||hash(data)!==part.digest)throw Error('different file')
            return data
          },candidate.order)
          await put(part.path,bytes)
        }
      }
      const status=await Promise.allSettled([take(),take(),take(),take()])
      if(status.some(r=>r.status!=='fulfilled'))throw Error('partial update')
      // 在最后一次写入之前不会改变启动指针，也不会替换正在播放的版本。
      await put(marker,candidate.data)
      prepared=candidate
    }else if(action==='activate'&&prepared){
      current.version=prepared.version
      current.index=prepared.index
      candidate=prepared=null
    }
    return view()
  }
  return {current,update(action){
    if(busy)return busy
    busy=work(action).catch(()=>({state:'error',version:current.version}))
      .finally(()=>{busy=null})
    return busy
  }}
}
module.exports={createStore,manifest}
