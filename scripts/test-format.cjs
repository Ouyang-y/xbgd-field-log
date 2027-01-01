const fs=require('node:fs'),assert=require('node:assert/strict')
const codec=require('./validate.cjs')
const record={
 id:'2e493879-477e-4225-9bff-4c2b2ccfb720',account:'ext-mint72',uid:'00001234',planet_code:'DEMO1234',plot:'田 01',
 end:'2026-12-21',note:'示例数据，非真实观测',wentian:'是',sampling:'已事先选定',collection:'自己的账号直接记录',
 rows:4,cols:5,land:{
  '1,1':{type:3,name:'番茄',grade:'奇异',water:'否',days:'2',fert:'精品提质肥'},
  '1,2':{type:3,name:'番茄',grade:'丰硕',water:'是',days:'2',fert:'未施肥'},
  '3,2':{type:7,name:'试验植株',grade:'普通',water:'未知',days:'',fert:'未知'},
  '4,4':{type:1},'4,5':{type:2}},
 result:{'1,1':{kind:7,qty:1,owner:'番茄',variant:'紫霓'},'3,2':{kind:2,qty:3}}
}
record.land['4,5'].flower='紫'
record.land['2,1']={...record.land['1,1'],grade:'普通',mature:true,matureQty:3}
for(const [wentian,value] of [['是',true],['否',false],['不确定',null],['',undefined]]){
 const sample=codec.write([{...record,wentian}])
 assert.equal(sample.records[0].wentian_max,value)
 assert.equal(codec.read(sample)[0].wentian,wentian)
}
const timed=structuredClone(record)
for(const [key,due] of [['2,2','today'],['2,3','tomorrow']]){
 timed.land[key]={...record.land['1,1'],grade:'普通',due}
}
const pair=codec.write([timed])
const restored=codec.read(pair)[0].land
assert.equal(restored['2,2'].due,'today')
assert.equal(restored['2,3'].due,'tomorrow')
assert.deepEqual(codec.write(codec.read(pair)),pair)
for(const plant of pair.records[0].layout.plants.filter(p=>p.maturity_day)){
 plant.maturity_days=1
 assert.throws(()=>codec.read(pair))
 plant.maturity_days=2
}
const doc=codec.write([record])
assert.deepEqual(codec.write(codec.read(doc)),doc)
assert.equal(codec.read(doc)[0].land['4,5'].flower,'紫')
assert.equal(doc.records[0].uid,'00001234')
assert.equal(doc.records[0].planet_code,'DEMO1234')
const empty=codec.write([{...record,uid:' ',planet_code:''}])
assert(!('uid' in empty.records[0]||'planet_code' in empty.records[0]))
assert.deepEqual(codec.write(codec.read(empty)),empty)
const planted=doc.records[0].layout.plants
assert.equal(planted.filter(p=>p.mature).length,3)
assert(planted.filter(p=>p.mature).every(p=>!Object.hasOwn(p,'fertilizer')))
assert.equal(codec.read(doc)[0].land['2,1'].mature,true)
assert.equal(codec.read(doc)[0].land['2,1'].matureQty,3)
assert.equal(codec.read(doc)[0].land['3,2'].matureQty,undefined)
assert.equal(codec.read(doc)[0].land['3,2'].mature,false)
for(const mutate of [
 d=>d.records[0].layout.plants[0].fertilizer='quality',
 d=>d.records[0].layout.plants[0].mature=false,
 d=>d.records[0].uid=123,d=>d.records[0].planet_code=null,
 d=>d.records[0].layout.plants[0].mature_quantity=0,
 d=>d.records[0].layout.plants.find(p=>!p.mature).mature_quantity=2,
 d=>d.version=1,d=>d.records.push(d.records[0]),
 d=>d.records[0].settlement_date='2026-02-31',
 d=>d.records[0].layout.blocked.push(1),
 d=>d.records[0].layout.flowers[0].color='黑',
 d=>d.records[0].harvest.placements[0].at=[20],
 d=>d.records[0].harvest.placements[0].quantity=2,
 d=>d.records[0].harvest.placements[0].color='蓝霜']){
 const bad=structuredClone(doc);mutate(bad);assert.throws(()=>codec.read(bad))
}
for(const [path,data] of [['schema/xbgd-field-log-v3.schema.json',codec.schema],['examples/xbgd-field-log-v3.json',doc]]){
 if(process.argv.includes('--generate')){
 fs.mkdirSync(path.split('/')[0],{recursive:true})
 fs.writeFileSync(path,JSON.stringify(data,null,2)+'\n')
 }else assert.deepEqual(JSON.parse(fs.readFileSync(path)),data)
}
console.log('v3 tests passed')
