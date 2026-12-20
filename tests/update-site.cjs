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
  let requests=[],fault=damage
  const fetcher=async (url,opts)=>{
    requests.push(url)
    assert.equal(opts.redirect,'error')
    assert.equal(opts.credentials,'omit')
    if(!url.startsWith(primary))throw Error('GitHub offline')
    const name=url.slice(primary.length)
    if(fault==='signature')return new Response(unsigned)
    if(fault==='part'&&name.endsWith('.bin'))return new Response(Buffer.from('broken'))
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
async function main(){
  const older=builds.filter(b=>b<target.version)
  assert.ok(older.length)
  for(const build of older)await simulate(build,null)
  await simulate(older[0],'signature')
}
main().catch(err=>{console.error(err);process.exitCode=1})
