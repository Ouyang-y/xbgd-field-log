function prepareSubmission(doc,codec,zero=false){
 const record=doc.records[0]
 if(doc.records.length!==1||!record.account.trim()||!record.plot.trim()||!record.settlement_date)
  throw Error('请填写账号代号、地块与结算日期')
 const h=record.harvest
 if(h.mode==='quick')h.placements=[]
 else h.quick=[]
 const confirmed=zero&&h.mode==="mapped"&&!h.placements.length&&record.layout.plants.length>0
 if(!confirmed&&!h.quick.length&&!h.placements.length)
  throw Error('当前模式暂无产出记录。若果王数量为零，请在快速记录对应作物下明确填写 0。')
 codec.read(doc)
 const json=JSON.stringify(doc).replaceAll(String.fromCharCode(96),'\\u0060')
 const fence=String.fromCharCode(96).repeat(3)
 const body=['已确认本人有权公开这条实测记录。',confirmed?'已确认本期零产出。':'',fence+'json',json,fence,'','补充说明或已脱敏截图（可选）'].join('\n')
 if(body.length>63000)throw Error('记录超过 GitHub Issue 正文容量，请保留本地 JSON，暂勿提交。')
 const url=new URL('https://github.com/Ouyang-y/xbgd-field-log/issues/new')
 url.searchParams.set('title','[农田实测] '+record.settlement_date)
 url.searchParams.set('body',body)
 const long=url.href.length>6500
 if(long)url.searchParams.delete('body')
 return {body,url:url.href,long}
}
if(typeof module!=='undefined')module.exports=prepareSubmission
