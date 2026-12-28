const fs=require('node:fs')
const codec=require('./validate.cjs')
function parse(issue){
 const body=(issue.body||'').replaceAll('\r','')
 const blocks=[...body.matchAll(/^\x60{3}(json|xbgd-gzip)\s*\n([^\x60]+?)\n\x60{3}\s*$/gmi)]
 if(blocks.length!==1||!(/^已确认本人有权公开这条实测记录。$/m.test(body)||/^- \[x\] 我有权公开本条实测记录。$/mi.test(body)))throw Error('请使用网页生成的完整投稿正文')
 const [,format,payload]=blocks[0]
 const raw=format.toLowerCase()==='json'?payload:require('node:zlib').gunzipSync(
  Buffer.from(payload.trim(),'base64url'),{maxOutputLength:4*1024*1024}).toString('utf8')
 const doc=JSON.parse(raw)
 if(doc.format==='xbgd-relay')return require('../relay.js').validate(doc,true)
 const rows=codec.read(doc),r=rows[0]
 if(rows.length!==1||!r.account.trim()||!r.plot.trim()||!r.end)throw Error('缺少来源或日期')
 const h=doc.records[0].harvest
 const zero=/^已确认本期零产出。$/m.test(body)&&doc.records[0].layout.plants.length>0
 if(!zero&&!h.placements.length)throw Error("请确认零产出")
 return doc
}
module.exports=parse
if(require.main===module){
 const issue=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH)).issue
 const doc=parse(issue),id=doc.records[0].id
 const dir='observations'
 fs.mkdirSync(dir,{recursive:true})
 const name='issue-'+Number(issue.number)+'.json'
 for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.json'))){
  const previous=JSON.parse(fs.readFileSync(dir+'/'+f))
  if(f===name||(id?previous.records.some(r=>r.id===id):JSON.stringify(previous)===JSON.stringify(doc)))throw Error('已入库，请人工复核')
 }
 fs.writeFileSync(dir+'/'+name,JSON.stringify(doc,null,2)+'\n',{flag:'wx'})
}
