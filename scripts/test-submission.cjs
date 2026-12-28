const assert=require('node:assert/strict')
const codec=require('./validate.cjs'),parse=require('./import-issue.cjs'),prepare=require('../submission.js')
const {records}=require('../examples/xbgd-field-log-v2.json')
for(const row of records){
 const doc={format:'xbgd-field-log',version:2,records:[structuredClone(row)]}
 doc.records[0].harvest.quick=records[1].harvest.quick
 const result=prepare(doc,codec)
 assert.deepEqual(parse(result),doc)
 assert.equal(doc.records[0].harvest.quick.length,row.harvest.quick.length)
 doc.records[0].note='长文本'.repeat(900)
 const long=prepare(doc,codec)
 assert(long.long)
 assert.deepEqual(parse(long),doc)
 assert.throws(()=>parse({body:long.body+long.body}))
}
console.log('submission checks passed')
