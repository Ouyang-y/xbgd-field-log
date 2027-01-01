const assert=require('node:assert/strict')
const codec=require('./validate.cjs'),parse=require('./import-issue.cjs'),prepare=require('../submission.js')
const {records}=require('../examples/xbgd-field-log-v3.json')
async function test(){
 const prior={format:'xbgd-field-log',version:3,records:[structuredClone(records[0])]}
 assert.throws(()=>parse.checkRecord(structuredClone(prior),[prior]))
 const next=structuredClone(prior)
 next.records[0].settlement_date='2026-12-29'
 const repeat=structuredClone(next)
 parse.checkRecord(next,[prior])
 codec.read(next)
 assert.notEqual(next.records[0].id,prior.records[0].id)
 assert.throws(()=>parse.checkRecord(repeat,[prior,next]))
for(const row of records){
 const doc={format:'xbgd-field-log',version:3,records:[structuredClone(row)]}
 const result=await prepare(doc,codec)
 assert.equal(new URL(result.url).searchParams.get('title'),'[农田实测] '+row.settlement_date+' '+row.account)
 assert.deepEqual(parse(result),doc)
 doc.records[0].note='长文本'.repeat(900)
 const long=await prepare(doc,codec)
 assert(!long.long);assert(long.body.includes('xbgd-gzip'))
 const url=new URL(long.url)
 assert.equal(url.searchParams.get('template'),'web.yml')
 assert.deepEqual(parse({body:'### 网页投稿内容\n\n'+url.searchParams.get('submission')+'\n\n### 脱敏截图与补充说明（选填）\n\n_No response_'}),doc)
 assert.deepEqual(parse(long),doc)
 const [r]=codec.read(doc)
 for(const body of [result.body,long.body]){
  assert(body.includes('上报？'+r.sampling))
  assert(body.includes('采集方式：'+r.collection))
  assert(body.includes('问田是否满级：'+r.wentian))
 }
 for(const field of ['sampling','collection']){
  const invalid=structuredClone(doc)
  invalid.records[0][field]=null
  await assert.rejects(prepare(invalid,codec))
  assert.throws(()=>parse({body:result.preview.replace(/\n\{.*\}\n/,'\n'+JSON.stringify(invalid)+'\n')}))
 }
 for(const input of [long.preview,long.body,long.body.split(String.fromCharCode(10)).find(s=>s.startsWith('H4sI')),JSON.stringify(doc)]){
  assert.deepEqual(await prepare.parseIssueText(input),doc)
 }
 await assert.rejects(prepare.parseIssueText(long.body+'\n'+long.body))
 assert.throws(()=>parse({body:long.body+long.body}))
}
console.log('submission checks passed')
const doc={format:'xbgd-field-log',version:3,records:[structuredClone(records[0])]}
const fence=String.fromCharCode(96).repeat(3)
const form=()=>({body:['### 单条实测记录',fence+'json',JSON.stringify(doc),fence,'### 公开确认','- [x] 我有权公开本条实测记录。'].join('\r\n')})
assert.deepEqual(parse(form()),doc)
assert.throws(()=>parse({body:form().body.replace('[x]','[ ]')}))
doc.records[0].harvest.placements=[]
assert.throws(()=>parse(form()))
assert.deepEqual(parse(await prepare(doc,codec,true)),doc)

}
test().catch(e=>{console.error(e);process.exitCode=1})