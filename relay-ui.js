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
function splitDialog(p,b){
 const dlg=node('dialog',document.body)
 dlg.style.cssText='width:min(760px,95vw);border:1px solid #b7d4c1;border-radius:14px;color:inherit'
 dlg.onclose=()=>dlg.remove()
 node('h2',dlg,'拆分产出 · 共 '+b.total+' 个果王')
 node('p',dlg,'逐项填写各阵型的数量，未分配到的阵型填 0。相同阵型保留原来的多组种植条件。')
 const parts=R.partitions(b)
 const inputs=parts.map(()=>[])
 const items=[...b.details,{kind:'未列明细',count:b.total-R.sum(b.details,'count')}]
 for(const v of items){
  node('b',dlg,[v.kind,v.crop,v.color].filter(Boolean).join(' · ')+' × '+v.count)
  const row=node('div',dlg,null,'row')
  parts.forEach((part,i)=>{
   const l=node('label',row,R.layoutName(part.groups[0])+'（'+R.sum(part.groups,'count')+' 组）')
   l.style.minWidth='110px'
   const input=node('input',l)
   input.type='number';input.min=0;input.max=v.count;input.value=0;input.disabled=v.count===0
   inputs[i].push(input)
  })
 }
 const error=node('p',dlg);error.style.color='#a43828'
 const actions=node('div',dlg,null,'row')
 btn(actions,'取消',()=>dlg.close())
 btn(actions,'保存拆分',()=>{
  try{
   const result=R.allocate(b,inputs.map(row=>row.map(input=>input.valueAsNumber)))
   dlg.close()
   mutate(()=>p.batches.splice(p.batches.indexOf(b),1,...result))
  }catch(e){error.textContent=e.message}
 },'primary')
 dlg.showModal()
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
 if(options)e.onchange=()=>{if(key==='kind'&&obj.kind!=='炫彩')delete obj.color;if(key==='layout'&&!['未知','其他'].includes(obj.layout))delete obj.custom;draw()}
 return e
}
for(const [id,items] of [['rCrops',crops]]){
 const l=node('datalist',$('relay'));l.id=id;for(const v of items)l.append(new Option(v,v))
}
function report(){
 const {rows,total,skipped,pending}=R.summarize(data.records,$('rVerified').checked,$('rGroup').selectedIndex===1)
 $('rGroupName').textContent=$('rGroup').value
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
$('rGroup').onchange=$('rVerified').onchange=report
function update(){
 for(const box of document.querySelectorAll('#rCards .allocation')){
  const b=box.batch
  box.style.display=R.mixed(b)?'flex':'none'
  box.closest('section').classList.toggle('attention',R.isPending(box.person))
 }
 report()
 const bs=data.records.flatMap(p=>p.batches)
 const pending=data.records.filter(R.isPending)
 const known=data.records.filter(p=>!R.isPending(p)).flatMap(p=>p.batches)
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
  if(only&&!R.isPending(p))continue
  const card=node('section',cards,null,R.isPending(p)?'attention':'')
  const bar=node('div',card,null,'row')
  node('b',bar,'# '+p.line)
  field(bar,'账号代号',p,'account');field(bar,'备注',p,'note')
  btn(bar,'删除',()=>mutate(()=>data.records.splice(data.records.indexOf(p),1)))
  const codes=node('div',card,null,'row')
  const level=node('select',node('label',codes,'问田是否满级'))
  const levels=[true,false,null]
  if(p.wentian_max===undefined)levels.unshift(undefined)
  for(const value of levels)level.add(new Option(R.levelName({wentian_max:value}),String(value)))
  level.selectedIndex=levels.indexOf(p.wentian_max)
  level.onchange=()=>mutate(()=>{p.wentian_max=levels[level.selectedIndex]})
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
   const panel=node('div',box,null,'row allocation')
   panel.batch=b;panel.person=p
   node('small',panel,'混合阵型（归属未知），可直接保留合计','grow')
   btn(panel,'拆分产出',()=>splitDialog(p,b))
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
     btn(row,'拆分',()=>R.mixed(b)?splitDialog(p,b):mutate(()=>{b.groups.splice(j,1);p.batches.push(R.batch([g]));p.review='拆分后请重新分配果王总数和明细'}))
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
    const cropInput=field(detail,'所属作物',v,'crop',null,false,'rCrops')
    const label=node('label',detail,'色名')
    const select=node('select',label)
    function options(){
     const list=R.cropColors(v.crop)||colors
     label.hidden=v.kind!=='炫彩'&&!v.color
     select.replaceChildren(new Option('未知',''),...list.map(c=>new Option(c,c)))
     if(R.mismatch(v)){
      const invalid=new Option('请修正：'+v.color,'__invalid')
      invalid.disabled=true;select.add(invalid);select.value=invalid.value
     }else select.value=v.color||''
    }
    options()
    cropInput.addEventListener('input',()=>{
     if(R.mismatch(v))delete v.color
     options();update()
    })
    select.onchange=()=>mutate(()=>{if(select.value)v.color=select.value;else delete v.color})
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
  for(const b of p.batches)delete b.mixed_confirmed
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
