const assert=require('node:assert/strict')
const {collect,excluded}=require('./review-issues.cjs')
const prepare=require('../submission.js')
async function test(){
 const store=require('./import-issue.cjs'),fs=require('node:fs'),path=require('node:path')
 const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'field-archive-'))
 try{
  for(const [format,folder,n] of [['xbgd-field-log','mapped',1],['xbgd-relay','quick',2]]){
   const file=store.archiveFile({format},n)
   assert.equal(file,path.join(folder,'issue-'+n+'.json'))
   fs.mkdirSync(path.join(tmp,folder))
   fs.writeFileSync(path.join(tmp,file),JSON.stringify({format}))
   assert(store.archived(tmp,n))
  }
  fs.writeFileSync(path.join(tmp,'issue-3.json'),'{}')
  assert(store.archived(tmp,3))
  assert.equal(store.previous(tmp).length,3)
  assert(!store.archived(tmp,4))
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 const example=require('../examples/xbgd-relay-v1.json')
 const {body}=await prepare(example)
 const issues=Array.from({length:8},(_,i)=>({number:i+1,title:'[农田实测] 示例',state:'open',user:{type:'User'},body}))
 issues[0].state='closed'
 issues[1].pull_request={}
 issues[2].title='反馈'
 issues[3].body='bad'
 const results=[]
 const items=await collect({issues,root:'unused',skip:excluded('#5，10'),prior:[],
  latest:async n=>issues[n-1],download:async i=>{if(i.number===6)throw Error('image');return []},
  report:(n,m)=>results.push([n,m])})
 assert.deepEqual(items.map(i=>i.n),[7])
 assert.deepEqual(results.map(r=>r[0]),[4,5,6,7,8])
 assert.equal(results.at(-1)[1],'重复记录')
 assert.throws(()=>excluded('abc'))
 console.log('batch checks passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
