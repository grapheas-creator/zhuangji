'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {join}=require('node:path')
const {createStore,manifest}=require('../tools/update-site/updates.cjs')
const [work,...builds]=process.argv.slice(2)
const site=join(work,'zhuangji/windows/updates')
const primary='https://www.rkbtz.top/zhuangji/windows/updates/'
const raw=fs.readFileSync(join(site,'stable.json'))
const target=manifest(raw)
const broken=JSON.parse(raw)
broken.message+=' '
const unsigned=Buffer.from(JSON.stringify(broken))
assert.throws(()=>manifest(unsigned),/unverified/)

async function simulate(build,damage){
  const initial=manifest(fs.readFileSync(join(work,build+'.json'))).files
  const base=new Map(initial.map(([p,,h])=>[p,h]))
  const parts=new Map(target.files.filter(([p,,h])=>base.get(p)!==h).map(([,n,h])=>[h,n]))
  const bytes=[...parts.values()].reduce((n,a)=>n+a,0)
  const dir=join(work,build+(damage?'-retry':'-direct'))
  let requests=[],fault=damage,overflow=0,overread=0
  const fetcher=async (url,opts)=>{
    requests.push(url)
    assert.equal(opts.redirect,'error')
    assert.equal(opts.credentials,'omit')
    if(!url.startsWith(primary))throw Error('GitHub offline')
    const name=url.slice(primary.length)
    if(fault==='signature')return new Response(unsigned)
    if(fault==='part'&&name.endsWith('.bin'))return new Response(Buffer.from('broken'))
    if(fault==='overflow'&&name.endsWith('.bin')){
      const limit=parts.get(name.slice('parts/'.length,-4))
      assert.ok(limit)
      overflow++
      return {ok:true,headers:new Headers({'content-encoding':'gzip','content-length':'31'}),
        body:(async function*(){
          yield Buffer.alloc(limit+1)
          overread++
        })()}
    }
    return new Response(fs.readFileSync(join(site,name)))
  }
  const start=()=>createStore({dir,base:dir,initial,build,fetcher})
  const store=await start()
  if(damage){
    assert.equal((await store.update('check')).state,'error')
    assert.equal(store.current.version,build)
    fault='part'
  }
  requests=[]
  assert.deepEqual(await store.update('check'),{state:'available',version:target.version,bytes})
  if(damage){
    assert.equal((await store.update('download')).state,'error')
    assert.equal(fs.existsSync(join(dir,'content-v1/current.json')),false)
    assert.equal(store.current.version,build)
    fault='overflow'
    assert.equal((await store.update('download')).state,'error')
    assert.ok(overflow>0)
    assert.equal(overread,0)
    assert.equal(fs.existsSync(join(dir,'content-v1/current.json')),false)
    assert.equal(store.current.version,build)
    fault=null
  }
  assert.equal((await store.update('download')).state,'ready')
  if(!damage){
    assert.equal(requests.length,parts.size+1)
    assert.ok(requests.every(url=>url.startsWith(primary)))
  }
  assert.equal(store.current.version,build)
  assert.equal((await store.update('activate')).version,target.version)
  const restarted=await start()
  assert.equal(restarted.current.version,target.version)
  assert.equal((await restarted.update('check')).state,'latest')
  for(const [p,n,h] of target.files){
    const installed=restarted.current.index.get('/wc/'+p)
    assert.equal(installed.digest,h)
    assert.equal(installed.bytes,n)
  }
}
async function delayedMirror(build,stale,mode='healthy'){
  const origin='https://grapheas-creator.github.io/zhuangji/windows/updates/'
  const initial=manifest(fs.readFileSync(join(work,build+'.json'))).files
  const old=fs.readFileSync(join(work,stale+'.json'))
  const dir=join(work,[build,'delayed',stale,mode].join('-'))
  const visits=[]
  const fetcher=async (url,opts)=>{
    visits.push(url)
    assert.equal(opts.redirect,'error')
    assert.equal(opts.credentials,'omit')
    if(url===primary+'stable.json')return new Response(old)
    if(mode==='offline')throw Error('unavailable')
    if(mode==='unsigned')return new Response(unsigned)
    if(url.startsWith(origin)){
      const data=fs.readFileSync(join(site,url.slice(origin.length)))
      // Model the decoded bytes and original wire headers returned by fetch.
      if(mode==='gzip'&&url.endsWith('.bin'))
        return new Response(data,{headers:{'content-encoding':'gzip','content-length':String(data.length+203)}})
      return new Response(data)
    }
    throw Error('unexpected source')
  }
  const store=await createStore({dir,base:dir,initial,build,fetcher})
  const result=await store.update('check')
  assert.deepEqual(visits.slice(0,2),[primary+'stable.json',origin+'stable.json'])
  if(mode==='offline'||mode==='unsigned'){
    assert.deepEqual(result,{state:'latest',version:build})
    assert.equal(store.current.version,build)
    return
  }
  assert.equal(result.version,target.version)
  assert.equal(result.state,'available')
  assert.equal((await store.update('download')).state,'ready')
  assert.equal((await store.update('activate')).version,target.version)
  assert.ok(visits.slice(2).every(url=>url.startsWith(origin+'parts/')))
}
async function main(){
  const older=builds.filter(b=>b<target.version)
  assert.ok(older.length)
  for(const build of older)await simulate(build,null)
  await simulate(older[0],'signature')
  const build=older.at(-1)
  await delayedMirror(build,build)
  await delayedMirror(build,older[0],'gzip')
  await delayedMirror(build,older[0],'offline')
  await delayedMirror(build,build,'unsigned')
}
main().catch(err=>{console.error(err);process.exitCode=1})
