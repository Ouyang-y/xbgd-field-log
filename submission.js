function observationLabel(doc){
 const row=doc.records[0]
 const date=doc.format==='xbgd-relay'?doc.date:row.settlement_date
 const name=Array.from(row.account.replace(/[\p{Cc}\p{Cf}]+/gu,' ').trim().replace(/@/g,'＠')).slice(0,60).join('')
 return date+' '+(name||'匿名')+(doc.records.length>1?' 等（共 '+doc.records.length+' 条）':'')
}
async function prepareSubmission(doc,codec,zero=false){
 let confirmed=false,source=''
 if(doc.format==='xbgd-relay'){
  const relay=typeof module==='undefined'?Relay:require('./relay.js')
  relay.validate(doc,true)
  source=relay.levelSummary(doc.records)+'\n'

 }else{
 const record=doc.records[0]

 if(doc.records.length!==1||!record.account.trim()||!record.plot.trim()||!record.settlement_date)
  throw Error('请填写账号代号、地块与结算日期')
 const h=record.harvest
 confirmed=zero&&!h.placements.length&&record.layout.plants.length>0
 if(!confirmed&&!h.placements.length)
  throw Error('当前模式暂无产出记录。请先核对落点。')
 const [row]=codec.read(doc)
 if(!row.sampling||!row.collection)throw Error('请选择是否事先决定上报及采集方式')
 if(!row.wentian)throw Error('请选择问田是否满级')
 source='是否在看到结果前就决定无论结果如何都上报？'+row.sampling+'  \n采集方式：'+row.collection+'  \n问田是否满级：'+row.wentian+'\n'
 }
 const json=JSON.stringify(doc).replaceAll(String.fromCharCode(96),'\\u0060')
 const fence=String.fromCharCode(96).repeat(3)
 const preview=[source+'已确认本人有权公开这条实测记录。',confirmed?'已确认本期零产出。':'',fence+'json',json,fence,'','补充说明或已脱敏截图（可选）'].join('\n')
 const url=new URL('https://github.com/Ouyang-y/xbgd-field-log/issues/new')
 url.searchParams.set('template','web.yml')
 url.searchParams.set('title','[农田实测] '+observationLabel(doc))
 let body=preview
 url.searchParams.set('submission',body)
 if(url.href.length>6500&&typeof CompressionStream!=='undefined'){
  const stream=new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
  let binary=''
  for(let byte of bytes)binary+=String.fromCharCode(byte)
  const packed=btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
  body=preview.replace(fence+'json'+String.fromCharCode(10)+json,fence+'xbgd-gzip'+String.fromCharCode(10)+packed)
  url.searchParams.set('submission',body)
 }
 if(body.length>60000||new TextEncoder().encode(json).length>4*1024*1024)throw Error('记录过大，请保留本地 JSON，暂勿提交。')
 const long=url.href.length>6500
 if(long)url.searchParams.delete('submission')
 return {preview,body,url:url.href,long}
}
if(typeof module!=='undefined')module.exports=prepareSubmission
async function parseIssueText(raw){
 const text=raw.trim().replace(/\r/g,'')
 const blocks=[...text.matchAll(/^\s*\x60{3}(?:json|xbgd-gzip)?[ \t]*\n([^\x60]*?)^\s*\x60{3}[ \t]*$/gmi)]
 if(blocks.length>1)throw Error('检测到多个数据块，请一次只粘贴一份。')
 let data=(blocks[0]?.[1]??text).trim()
 const packed=data.split('\n').map(s=>s.trim()).filter(s=>/^H4sI[A-Za-z0-9_+/-]+={0,2}$/.test(s))
 if(packed.length>1)throw Error('检测到多个压缩块，请只保留一份。')
 if(packed.length){
  if(typeof DecompressionStream==='undefined')throw Error('当前浏览器无法解压，请使用新版浏览器。')
  const bytes=Uint8Array.from(atob(packed[0].replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  const chunks=[]
  let size=0
  for(;;){
   const {done,value}=await reader.read()
   if(done)break
   if((size+=value.length)>4194304){await reader.cancel();throw Error('解压后超过 4 MiB')}
   chunks.push(value)
  }
  data=await new Blob(chunks).text()
 }else if(!blocks.length){
  data=data.slice(data.indexOf('{'),data.lastIndexOf('}')+1)
 }
 try{return JSON.parse(data)}
 catch{throw Error('未找到完整的投稿数据。请复制 Issue 正文或其中的 JSON、压缩代码块。')}
}
if(typeof module!=='undefined')module.exports.parseIssueText=parseIssueText

if(typeof module!=='undefined')module.exports.observationLabel=observationLabel
