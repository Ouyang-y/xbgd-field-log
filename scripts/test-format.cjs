const fs=require('node:fs'),assert=require('node:assert/strict')
const codec=require('./validate.cjs')
const record={
 id:'2e493879-477e-4225-9bff-4c2b2ccfb720',account:'ext-mint72',plot:'田 01',
 end:'2026-12-21',note:'示例数据，非真实观测',sampling:'已事先选定',collection:'自己的账号直接记录',
 rows:4,cols:5,land:{
  '1,1':{type:3,name:'番茄',grade:'奇异',water:'否',days:'2',fert:'精品提质肥'},
  '1,2':{type:3,name:'番茄',grade:'丰硕',water:'是',days:'2',fert:'未施肥'},
  '3,2':{type:7,name:'试验植株',grade:'普通',water:'未知',days:'',fert:'未知'},
  '4,4':{type:1},'4,5':{type:2}},
 result:{'1,1':{kind:7,qty:1,owner:'番茄',variant:'紫霓'},'3,2':{kind:2,qty:3}}
}
const rapid={...record,id:'d022488f-5209-43a2-805e-899335b36989',plot:'田 02',rapid:true,
 result:{},quick:{counts:{番茄:0,小麦:1},tags:['芝粉','紫霓'],owners:['番茄','番茄'],observed:{小麦:true}}}
const doc=codec.write([record,rapid])
assert.deepEqual(codec.write(codec.read(doc)),doc)
assert.deepEqual(doc.records[1].harvest.quick.find(r=>r.crop==='wheat').colorful,[])
for(const mutate of [
 d=>d.version=1,d=>d.records.push(d.records[0]),
 d=>d.records[0].settlement_date='2026-02-31',
 d=>d.records[0].layout.blocked.push({row:1,col:1}),
 d=>d.records[0].harvest.placements[0].row=4,
 d=>d.records[0].harvest.placements[0].quantity=2,
 d=>d.records[0].harvest.placements[0].color='蓝霜',
 d=>d.records[0].harvest.placements.push(d.records[0].harvest.placements[0]),
 d=>d.records[1].harvest.quick[0].kings=-1]){
 const bad=structuredClone(doc);mutate(bad);assert.throws(()=>codec.read(bad))
}
for(const [path,data] of [['schema/xbgd-field-log-v2.schema.json',codec.schema],['examples/xbgd-field-log-v2.json',doc]]){
 if(process.argv.includes('--generate')){
 fs.mkdirSync(path.split('/')[0],{recursive:true})
 fs.writeFileSync(path,JSON.stringify(data,null,2)+'\n')
 }else assert.deepEqual(JSON.parse(fs.readFileSync(path)),data)
}
console.log('v2 tests passed')
