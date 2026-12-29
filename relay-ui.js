(()=>{
const R=Relay,storage='xbgd-relay-1',crops=Object.keys(library),colors=Object.keys(tones)
let data=R.doc(today()),only=false,undo=[],redo=[]
try{data=JSON.parse(localStorage.getItem(storage))||data}catch{}
const node=(tag,parent,text,cls)=>{
 const e=document.createElement(tag);parent.append(e)
 if(text!=null)e.textContent=text
 if(cls)e.className=cls
 return e
}
function snapshot(){undo.push(JSON.stringify(data));if(undo.length>40)undo.shift();redo=[]}
function mutate(fn){snapshot();fn();draw()}
function travel(from,to){if(from.length){to.push(JSON.stringify(data));data=JSON.parse(from.pop());draw()}}
function btn(parent,text,fn,cls){
 const b=node('button',parent,text,cls);b.onclick=fn;return b
}
function field(parent,title,obj,key,options,number=false,list){
 const l=node('label',parent,title)
 const e=node(options?'select':'input',l)
 if(options)for(const v of options)e.add(new Option(v,v))
 if(number){e.type='number';e.min=key==='total'?0:1}
 if(list){e.setAttribute('list',list);e.placeholder='未知'}
 e.value=obj[key]??(options?options[0]:'')
 e.onfocus=()=>snapshot()
 e.oninput=()=>{
  if(number)obj[key]=e.value===''?null:+e.value
  else if((list||options)&&(!e.value||e.value==='未知')&&!['layout','kind','sampling'].includes(key))delete obj[key]
  else obj[key]=key==='days'?+e.value:e.value
  update()
 }
 if(options)e.onchange=()=>{if(key==='layout'&&!['未知','其他'].includes(obj.layout))delete obj.custom;draw()}
 return e
}
for(const [id,items] of [['rCrops',crops],['rColors',colors]]){
 const l=node('datalist',$('relay'));l.id=id;for(const v of items)l.append(new Option(v,v))
}
function report(){
 const {rows,total,skipped,pending}=R.summarize(data.records,$('rVerified').checked)
 const body=$('rRows')
 body.replaceChildren()
 for(const r of [...rows,total]){
  const tr=node('tr',body)
  const rate=n=>r.groups?(100*n/r.groups).toFixed(2)+'%':'—'
  const lower=r.unknown?'≥ ':''
  for(const value of [r.name,r.groups,r.kings,rate(r.kings),lower+r.colorful,lower+rate(r.colorful)])node('td',tr,value)
 }
 $('rCoverage').textContent='按整份记录汇总 · '+(pending?'含 '+pending+' 项待核对统计 · ':'')+'未计入 '+skipped+' 项未填或无效统计 · '+total.unknown+' 个果王类型未知'
}
$('rVerified').onchange=report
function update(){
 report()
 const bs=data.records.flatMap(p=>p.batches)
 const pending=data.records.filter(p=>p.review)
 const known=data.records.filter(p=>!p.review).flatMap(p=>p.batches)
 $('rSummary').textContent=data.records.length+' 条 · '+R.sum(bs.flatMap(b=>b.groups),'count')+' 组 · 已填 '+R.sum(bs,'total')+' 果王（无待核对标记 '+R.sum(known,'total')+'） · '+bs.filter(b=>b.total===null).length+' 项未填 · '+pending.length+' 条待核对'
 $('rUndo').disabled=!undo.length;$('rRedo').disabled=!redo.length
 for(const el of document.querySelectorAll('#rCards .balance')){
  const b=el.batch,rest=(b.total??0)-R.sum(b.details,'count')
  el.textContent=b.total===null?'尚未填写总数':rest<0?'明细超过总数':rest+' 个未列明细'
  el.style.color=rest<0?'#ad3028':''
 }
 try{localStorage.setItem(storage,JSON.stringify(data))}catch{$('rSummary').textContent+=' · 本地保存失败，请下载'}
}
function draw(){
 const top=$('rInfo');top.replaceChildren()
 const dt=field(top,'结算日期',data,'date');dt.type='date';dt.value=data.date
 field(top,'采集方式',data,'source',['接龙整理','个人记录'])
 field(top,'是否提前决定无论结果如何都记录？',data,'sampling',['未知','是','否'])
 const cards=$('rCards');cards.replaceChildren()
 for(const p of data.records){
  if(only&&!p.review)continue
  const card=node('section',cards,null,p.review?'attention':'')
  const bar=node('div',card,null,'row')
  node('b',bar,'# '+p.line)
  field(bar,'账号代号',p,'account');field(bar,'备注',p,'note')
  btn(bar,'删除',()=>mutate(()=>data.records.splice(data.records.indexOf(p),1)))
  const codes=node('div',card,null,'row')
  field(codes,'UID（选填）',p,'uid').autocomplete='off'
  field(codes,'星球码（选填）',p,'planet_code').autocomplete='off'
  if(p.original)node('div',card,p.original,'original')
  if(p.review){
   const alert=node('div',card,null,'row warning')
   node('strong',alert,p.review,'grow')
   btn(alert,'已核对',()=>mutate(()=>p.review=''))
  }
  p.batches.forEach((b,i)=>{
   const box=node('div',card,null,'rBatch')
   const head=node('div',box,null,'row')
   node('b',head,'统计 '+(i+1)+(b.groups.length>1?' · 合并产出':' · 分组产出'),'grow')
   if(p.batches.length>1)btn(head,'移除此统计',()=>mutate(()=>p.batches.splice(i,1)))
   b.groups.forEach((g,j)=>{
    const row=node('div',box,null,'row')
    field(row,'布局',g,'layout',R.layouts)
    if(['其他','未知'].includes(g.layout))field(row,'布局说明',g,'custom')
    field(row,'组数',g,'count',null,true)
    field(row,'作物',g,'crop',null,false,'rCrops')
    field(row,'几日熟',g,'days',['未知','1','2'])
    field(row,'施肥',g,'fertilizer',R.fert)
    field(row,'好友浇水',g,'water',['未知','有','无'])
    if(b.groups.length>1){
     btn(row,'拆分',()=>mutate(()=>{b.groups.splice(j,1);p.batches.push(R.batch([g]));p.review='拆分后请重新分配果王总数和明细'}))
     btn(row,'移除',()=>mutate(()=>b.groups.splice(j,1)))
    }
   })
   const row=node('div',box,null,'row')
   btn(row,'＋ 条件（合计）',()=>mutate(()=>b.groups.push(R.group())))
   field(row,'果王总数（含炫彩）',b,'total',null,true)
   btn(row,'0 果王',()=>{if(!b.details.length||confirm('清除此统计的产出明细？'))mutate(()=>{b.total=0;b.details=[]})})
   node('small',row,'','balance').batch=b
   btn(row,'＋ 果王明细',()=>mutate(()=>b.details.push({kind:'普通',count:1})))
   b.details.forEach((v,k)=>{
    const detail=node('div',box,null,'row')
    field(detail,'类型',v,'kind',R.kinds)
    field(detail,'所属作物',v,'crop',null,false,'rCrops')
    field(detail,'色名',v,'color',null,false,'rColors')
    field(detail,'数量',v,'count',null,true)
    btn(detail,'移除',()=>mutate(()=>b.details.splice(k,1)))
   })
  })
  btn(card,'＋ 独立统计',()=>mutate(()=>p.batches.push(R.batch())))
 }
 if(!cards.childElementCount)node('section',cards,only?'没有待核对的记录。':'粘贴接龙后点击识别，或添加一位记录者开始填写。')
 update()
}
function show(on){
 document.body.classList.toggle('relayMode',on)
 $('rTab').classList.toggle('on',on);$('mTab').classList.toggle('on',!on)
 if(on)draw()
}
bind('rTab',()=>show(true));bind('mTab',()=>show(false))
bind('rUndo',()=>travel(undo,redo));bind('rRedo',()=>travel(redo,undo))
bind('rParse',()=>{
 const parsed=R.parse($('rRaw').value,data.date,crops,colors)
 if(!parsed.records.length)return alert('未识别到记录，请检查编号或组数')
 if(data.records.length&&!confirm('替换现有快速记录？可撤销。'))return
 mutate(()=>{data={...parsed,sampling:data.sampling};only=false;$('rOnly').checked=false})
})
$('rOnly').onchange=e=>{only=e.target.checked;draw()}
bind('rAdd',()=>mutate(()=>{
 const n=Math.max(0,...data.records.map(p=>p.line))+1
 only=false;$('rOnly').checked=false;data.records.unshift(R.person(n))
}))
bind('rClear',()=>{if(confirm('清空所有快速记录和粘贴文本？'))mutate(()=>{data=R.doc(today());$('rRaw').value=''})})
function importDocument(doc){
 const relay=doc?.format==='xbgd-relay'
 if(!relay&&doc?.format!=='xbgd-field-log')throw Error('不支持此数据格式。')
 if(!(relay?importRelay(doc):importLayout(doc)))return false
 show(relay)
 return true
}
$('file').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 try{importDocument(JSON.parse(await file.text()))}
 catch(err){alert('导入失败：'+err.message)}finally{e.target.value=''}
}
function importRelay(doc){
 const incoming=R.validate(doc)
 if(data.records.length&&!confirm('用 '+incoming.records.length+' 条记录替换当前快速记录？可撤销。'))return false
 mutate(()=>{data=incoming;only=false;$('rOnly').checked=false;$('rRaw').value=''})
 return true
}
const modal=$('issueImport')
bind('pasteIssue',()=>modal.showModal())
bind('issueCancel',()=>modal.close())
modal.onclose=()=>{$('issueText').value='';$('issueError').textContent=''}
bind('issueRead',async()=>{
 $('issueRead').disabled=true
 try{
  const doc=await parseIssueText($('issueText').value)
  if(!modal.open)return
  if(importDocument(doc))modal.close()
 }catch(e){$('issueError').textContent=e.message}
 finally{$('issueRead').disabled=false}
})
function clean(strict){
 const copy=structuredClone(data)
 for(const p of copy.records){
  delete p.original
  for(const k of ['uid','planet_code']){
   if(p[k]?.trim())p[k]=p[k].trim()
   else delete p[k]
  }
 }
 return R.validate(copy,strict)
}
bind('rDownload',()=>{
 try{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(clean(false))],{type:'application/json'}))
 a.download=data.date.replaceAll('-','_')+'_relay.json'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }catch(e){alert(e.message)}
})
bind('rSubmit',async()=>{
 try{
 submission=await prepareSubmission(clean(true),null)
 $('review').querySelector('h2').textContent='提交到 GitHub · 整份快速记录'
 $('scopeText').textContent=data.date+' · '+data.records.length+' 条，昵称、备注、UID 和星球码会公开，请先确认授权。'
 $('consent').checked=false;$('proceed').disabled=true
 $('payload').value=submission.preview
 $('how').textContent=submission.long?'正文会自动复制，请在 GitHub 粘贴一次。':'GitHub 将预填整份接龙。'
 $('review').showModal()
 }catch(e){alert(e.message)}
})
})()
