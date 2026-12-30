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
 if(!r.sampling||!r.collection)throw Error('缺少采样时机或采集方式')
 const h=doc.records[0].harvest
 const zero=/^已确认本期零产出。$/m.test(body)&&doc.records[0].layout.plants.length>0
 if(!zero&&!h.placements.length)throw Error("请确认零产出")
 return doc
}
function checkRecord(doc,prior){
 const row=doc.records[0]
 if(doc.format==='xbgd-relay'){
  if(prior.some(d=>JSON.stringify(d)===JSON.stringify(doc)))throw Error('接龙已入库')
  return
 }
 const records=prior.flatMap(d=>d.records)
 const same=records.filter(r=>r.id===row.id)
 if(!same.length)return
 if(same.some(r=>r.settlement_date===row.settlement_date))throw Error('同一记录当日已入库')
 // Stable across retries and repeated submissions from the original local record.
 const bytes=require('node:crypto').createHash('sha256').update(row.id+'/'+row.settlement_date).digest()
 bytes[6]=(bytes[6]&15)|128
 bytes[8]=(bytes[8]&63)|128
 const id=bytes.toString('hex').match(/^(.{8})(.{4})(.{4})(.{4})(.{12})/).slice(1).join('-')
 if(records.some(r=>r.id===id))throw Error('跨日记录已入库')
 row.id=id
}
const path=require('node:path')
const folders={'xbgd-field-log':'mapped','xbgd-relay':'quick'}
const locations=['',...Object.values(folders)]
function archiveFile(doc,n){
 if(!Object.hasOwn(folders,doc.format)||!Number.isSafeInteger(n)||n<1)throw Error('无效的投稿类型或编号')
 return path.join(folders[doc.format],'issue-'+n+'.json')
}
function archived(root,n){
 return locations.some(dir=>fs.existsSync(path.join(root,dir,'issue-'+n+'.json')))
}
function previous(root){
 return locations.flatMap(dir=>{
  const folder=path.join(root,dir)
  if(!fs.existsSync(folder))return []
  return fs.readdirSync(folder).filter(f=>/^issue-[0-9]+[.]json$/.test(f))
   .map(f=>JSON.parse(fs.readFileSync(path.join(folder,f),'utf8')))
 })
}
module.exports=Object.assign(parse,{archiveFile,archived,previous})
module.exports.checkRecord=checkRecord
if(require.main===module){
 const issue=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH)).issue
 const doc=parse(issue)
 const dir='observations'
 const name=archiveFile(doc,issue.number)
 if(archived(dir,issue.number))throw Error('Issue 已入库')
 checkRecord(doc,previous(dir))
 fs.mkdirSync(path.join(dir,path.dirname(name)),{recursive:true})
 fs.writeFileSync(dir+'/'+name,JSON.stringify(doc,null,2)+'\n',{flag:'wx'})
}
