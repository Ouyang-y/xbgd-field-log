const R=require('../relay.js')
const {observationLabel}=require('../submission.js')
const safe=value=>String(value).replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/[@#|<>\\*_\x60[\]~!]/g,c=>String.fromCharCode(c.charCodeAt(0)+65248)).slice(0,80)
function result({n,doc,images}){
 const quick=doc.format==='xbgd-relay'
 const type=quick?'快速填报':'详细绘图'
 const label=safe(observationLabel(doc))
 const lines=['### '+type+' · '+label,'']
 let totals
 if(quick){
  lines.push(R.levelSummary(doc.records),'')
  const {rows,total,skipped}=R.summarize(doc.records)
  if(skipped)throw Error('存在无效统计')
  const values=r=>{
   const pct=x=>r.groups?(100*x/r.groups).toFixed(2)+'%':'—'
   const min=r.unknown?'≥':''
   return [safe(r.name),r.groups,r.kings,pct(r.kings),min+r.colorful,min+pct(r.colorful)]
  }
  totals=total.groups+' 组，果王 '+total.kings+'，炫彩 '+(total.unknown?'≥':'')+total.colorful
  lines.push('| 阵型 | 组数 | 果王数 | 出果王率 | 炫彩果王数 | 炫彩果王率 |','|---|---:|---:|---:|---:|---:|')
  for(const r of [...rows,total])lines.push('| '+values(r).join(' | ')+' |')
  lines.push('','果王总数含炫彩，两项产率都以组数为分母。')
  if(total.unknown)lines.push('其中 '+total.unknown+' 个果王类型未知，≥ 表示已知下限。')
 }else{
  const {layout:l,harvest:h}=doc.records[0]
  const w=doc.records[0].wentian_max
  lines.push('问田是否满级：'+(w===undefined?'未记录':w===null?'不确定':w?'是':'否'),'')
  const count=(items,key,value)=>items.reduce((a,v)=>a+(!key||v[key]===value?v.at.length*(v.quantity??1):0),0)
  const plants=count(l.plants)
  const growing=l.plants.filter(p=>p.grade==='normal'&&!p.mature)
  const kinds={small:'瘦小',normal:'普通',abundant:'丰硕',unusual:'奇异',king:'普通果王',colorful_king:'炫彩果王'}
  const qty=k=>count(h.placements,'kind',k)
  totals=plants+' 株，果王 '+(qty('king')+qty('colorful_king'))+'，炫彩 '+qty('colorful_king')
  lines.push('种植 '+plants+' 株 · 已熟 '+(plants-count(growing))+' 株 · 花 '+count(l.flowers)+' 株 · 收获 '+count(h.placements)+' 份（果王合计 '+(qty('king')+qty('colorful_king'))+' 个）','',
   '施肥：'+[['quality','精品提质肥'],['yield','硕果累累肥'],['growth','速生促根肥'],['none','未施肥'],[null,'未知']].map(([k,v])=>v+' '+count(growing,'fertilizer',k)).join(' · '),'',
   '| '+Object.values(kinds).join(' | ')+' |','|---:|---:|---:|---:|---:|---:|','| '+Object.keys(kinds).map(qty).join(' | ')+' |','','按已标注落点统计，未标注植株不推定为零产出。')
 }
 lines.push('','记录 '+doc.records.length+' 条 · 附图 '+images.length+' 张')
 const text=lines.join('\n')
 if(text.length>50000)throw Error('汇总过长')
 return {title:'收录'+type+' · '+label+' (#'+n+')',text,totals}
}
module.exports=result
