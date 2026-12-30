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
 const result=require('./issue-summary.cjs')
 const mapped=require('../examples/xbgd-field-log-v3.json')
 assert(result({doc:mapped,n:1,images:[]}).text.includes('炫彩果王'))
 assert(result({doc:example,n:3,images:[]}).text.includes('混合阵型'))
 const multi={...example,records:[example.records[0],example.records[0]]}
 assert(new URL((await prepare(multi)).url).searchParams.get('title').includes('ext-001 等（共 2 条）'))
 const results=[]
 const items=await collect({issues,root:'unused',skip:excluded('#5，10'),prior:[],
  latest:async n=>issues[n-1],download:async i=>{if(i.number===6)throw Error('image');return []},
  report:(n,m)=>results.push([n,m])})
 assert.deepEqual(items.map(i=>i.n),[7])
 assert.deepEqual(results.map(r=>r[0]),[4,5,6,7,8])
 assert.match(results.at(-1)[1],/^重复记录，/)
 const {failure}=require('./review-issues.cjs')
 const close='已合并，关闭对应 Issue'
 assert.equal(failure(close,Error('原投稿已变化')).fatal,false)
 assert.equal(failure(close,Error('HTTP 403')).fatal,true)
 assert.equal(failure('Squash 合并',Error('HTTP 405')).fatal,true)
 assert.match(failure('生成独立 PR',Error('HTTP 422')).msg,/HTTP 422/)
 assert.throws(()=>excluded('abc'))
 const work=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'review-commits-'))
 const cwd=process.cwd()
 try{
  const {makeCommit}=require('./review-issues.cjs')
  const git=(...args)=>require('node:child_process').execFileSync('git',args,{encoding:'utf8'}).trim()
  process.chdir(work)
  git('init','-q')
  git('config','user.name','test')
  git('config','user.email','test@example.org')
  git('commit','--allow-empty','-qm','base')
  const base=git('rev-parse','HEAD')
  for(const [n,doc] of [[3,example],[5,mapped]]){
   const file=store.archiveFile(doc,n)
   const sha=makeCommit({n,doc,file,images:[]},work,'test',base)
   assert.equal(git('diff','--name-only',base,sha),'observations/'+file.replaceAll('\\','/'))
  }
 }finally{process.chdir(cwd);fs.rmSync(work,{recursive:true,force:true})}
 const {commentOnPR,closeSource}=require('./review-issues.cjs')
 const routes=[]
 const write=(method,route,payload)=>{routes.push(route);return payload}
 for(const n of [3,5]){
  const item={n,body:'source'}
  const pr={number:n+1,body:'Closes #'+n,head:{ref:'bot/observation-'+n+'-run-1-1'}}
  commentOnPR(pr,item,'summary',()=>[],write)
  assert.throws(()=>commentOnPR(pr,{n:99},'summary',()=>[],write))
  closeSource(item,()=>({...issues[6],body:'source'}),write)
  assert.throws(()=>closeSource(item,()=>({...issues[6],body:'edited'}),write))
 }
 assert.deepEqual(routes,['issues/4/comments','issues/3','issues/6/comments','issues/5'])
 console.log('batch checks passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
