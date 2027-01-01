const assert=require('node:assert/strict')
const R=require('../relay.js'),prepare=require('../submission.js'),parse=require('./import-issue.cjs')
const crops=require('../data/crops.json').crops
const read=text=>R.parse(text,'2026-12-28',crops.map(c=>c.name),crops.flatMap(c=>c.variants.map(v=>v.name)))
const doc=read(`#接龙
28日果王统计
截止时间：2027年1月2日 06:07
1.18组2+1 0果王
2.14组2+1 8组两天熟速生 6组1天熟精品 0果王
3.薄荷 13组2+1 2组22间熟 3果王
4.青叶 KIDCRIJF 26组2+1 15组一日熟精品 2果王 11组二日熟速生 1果王
5.甲 30组21 5果王其中1莲紫辣椒；乙30组异种2+1 3果王其中1炫彩
6.12组2+1 1果王 7组轮作 1果王，共2果王`)
assert.throws(()=>R.validate(doc,true))
for(const p of doc.records)delete p.original
const a=doc.records
a[0].uid='00001234'
a[0].planet_code='DEMO1234'
assert.throws(()=>R.validate({...doc,records:[{...a[0],uid:123}]},true))
assert.throws(()=>R.validate({...doc,records:[{...a[0],planet_code:null}]},true))
assert.equal(a.length,7)
assert.equal(a[0].account,'ext-001')
assert.equal(a[0].batches[0].total,0)
assert.deepEqual(a[1].batches[0].groups.map(g=>g.count),[8,6])
assert.equal(a[2].batches[0].groups[1].layout,'2+2间熟')
const mixed=a[2].batches[0]
R.validate(doc,true)
assert.deepEqual(R.allocate(mixed,[[2],[1]]).map(b=>b.total),[2,1])
assert.throws(()=>R.allocate(mixed,[[1],[1]]))
assert.equal(R.cropColors('辣椒').length,4)
assert(R.mismatch({crop:'辣椒',color:'青云'}))
assert(!R.mismatch({crop:'辣椒',color:'莲紫'}))
const wrong=structuredClone(doc)
wrong.records[4].batches[0].details[0].color='青云'
assert.throws(()=>R.validate(wrong,true),/色名与作物不符/)
assert(!R.isPending(a[2]))
const extra=read('1.10组3N 2组T 0果王\n2.5组3n 3组3N 1果王')
assert(extra.records.every(p=>!R.isPending(p)))
assert.equal(R.summarize(extra.records).rows.find(r=>r.name==='3n').groups,18)
assert.equal(a[3].account,'青叶')
assert.deepEqual(a[3].batches.map(b=>b.total),[2,1])
assert.equal(a[4].batches[0].details[0].color,'莲紫')
assert.equal(a[5].batches[0].groups[0].layout,'异种2+1')
assert.equal(a[6].batches[1].groups[0].layout,'T型')
const draft=read('1.12组2+2，11组2+1，各1普通1紫霓')
delete draft.records[0].original
assert.equal(R.validate(draft).records[0].batches[0].total,null)
assert.throws(()=>R.validate(draft,true))
for(const mutate of [
 b=>b.total=31,b=>b.total=0,b=>b.groups[0].count=-1,b=>b.groups[0].layout='invalid',
 b=>b.details[0].count=1.5,b=>b.details[0].kind='普通']){
 const bad=structuredClone(doc);mutate(bad.records[4].batches[0]);assert.throws(()=>R.validate(bad,true))
}
async function test(){
 const levels=read('1.甲 5组2+1 0果王（问田未满级）\n2.乙 7组2+1 1果王（问田满级）\n3.丙 3组2+1 0果王')
 for(const p of levels.records)delete p.original
 assert.deepEqual(levels.records.map(p=>p.wentian_max),[false,true,null])
 assert.deepEqual(R.summarize(levels.records,false,true).rows.map(r=>[r.name,r.groups,r.kings]),[['未满级',5,0],['满级',7,1],['不确定',3,0]])
 const posted=await prepare(levels)
 assert(posted.body.includes('未满级 1 条'))
 assert.deepEqual(parse(posted),levels)
 assert.deepEqual(parse(await prepare(doc)),doc)
 const large={...doc,records:Array.from({length:80},(_,i)=>({...a[0],line:i+1,account:'ext-'+(i+1)}))}
 const submission=await prepare(large)
 assert(submission.body.includes('xbgd-gzip'))
 assert.deepEqual(parse(submission),large)
 console.log('relay tests passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
const sample=read('| 1.甲 24组2+1精品提质肥1日熟，0普通果王0炫彩<br>2.乙 5组2+1精品提质肥1日熟，0果王，7组2+1精品提质肥2日熟，1普通蓝莓<br>3.丙 1组2+1精品提质肥2日熟，1菠萝，13组2+1速生促根肥2日熟，1黄瓜，1组T型间熟速生促根肥2日熟，1卷心菜，10组2+1精品提质肥1日熟，0果王<br>5.丁 9组2+1精品提质肥1日熟，1小麦1萝卜1莲紫辣椒，6组T型间熟精品提质肥2日熟，0果王<br>22.丁 4组2+1精品提质肥2日熟，1蓝莓（二相分离一个奇异蓝莓）<br>37.空<br>41.戊 12组2+1精品提质肥1日熟，2+1，一炫彩一普通，8组2+2间熟精品提质肥2日熟，8组2+2，一普通<br>42.己 6组Z型间熟精品提质肥2日熟，0果王，1组Z型间熟速生促根肥2日熟，0果王，1组Z型间熟精品提质肥1日熟，0果王 |\n| --- |')
const rows=sample.records
assert.deepEqual(rows.map(p=>p.line),[1,2,3,5,22,41,42])
assert(rows.every(p=>!R.isPending(p)))
assert.deepEqual(rows[2].batches.map(b=>b.total),[1,1,1,0])
assert.deepEqual(rows[3].batches[0].details.map(v=>[v.crop,v.kind]),[['小麦','普通'],['胡萝卜','普通'],['辣椒','炫彩']])
assert.equal(rows[4].note,'二相分离一个奇异蓝莓')
assert.deepEqual(rows[5].batches.map(b=>[b.groups[0].count,b.total]),[[12,2],[8,1]])
assert.equal(R.summarize(rows).rows.find(r=>r.name==='Z型间熟').groups,8)
const dream=read('28.甲 12组T型间熟精品提质肥2日熟，1梦幻果王草莓，7组2+1精品提质肥1日熟，1芝粉果王小麦').records[0]
assert(!R.isPending(dream))
assert.deepEqual(dream.batches[0].details,[{count:1,crop:'草莓',kind:'普通'}])
for(const desc of ['梦幻草莓果王','幻梦果王草莓','幻梦果王','梦幻果王','幻梦莲紫草莓果王']){
 const p=read('26.甲 9组T型间熟精品提质肥2日熟，1'+desc).records[0]
 assert(!R.isPending(p))
 const v=p.batches[0].details[0]
 assert.equal(v.kind,desc.includes('莲紫')?'炫彩':'普通')
 assert.equal(v.color,desc.includes('莲紫')?'莲紫':undefined)
}
assert.equal(dream.batches[1].details[0].color,'芝粉')
