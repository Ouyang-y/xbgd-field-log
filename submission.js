async function prepareSubmission(doc,codec,zero=false){
 let confirmed=false,date
 if(doc.format==='xbgd-relay'){
  const relay=typeof module==='undefined'?Relay:require('./relay.js')
  relay.validate(doc,true)
  date=doc.date
 }else{
 const record=doc.records[0]
 date=record.settlement_date
 if(doc.records.length!==1||!record.account.trim()||!record.plot.trim()||!record.settlement_date)
  throw Error('请填写账号代号、地块与结算日期')
 const h=record.harvest
 confirmed=zero&&!h.placements.length&&record.layout.plants.length>0
 if(!confirmed&&!h.placements.length)
  throw Error('当前模式暂无产出记录。请先核对落点。')
 codec.read(doc)
 }
 const json=JSON.stringify(doc).replaceAll(String.fromCharCode(96),'\\u0060')
 const fence=String.fromCharCode(96).repeat(3)
 const preview=['已确认本人有权公开这条实测记录。',confirmed?'已确认本期零产出。':'',fence+'json',json,fence,'','补充说明或已脱敏截图（可选）'].join('\n')
 const url=new URL('https://github.com/Ouyang-y/xbgd-field-log/issues/new')
 url.searchParams.set('template','web.yml')
 url.searchParams.set('title','[农田实测] '+date)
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
