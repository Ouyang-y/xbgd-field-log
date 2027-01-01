const Relay=(()=>{
const layouts=['2+1','2+2','2+2间熟','T型','异种2+1','3n','Z型间熟','其他','未知']
const fert=['未知','精品提质肥','速生促根肥','硕果累累肥','未施肥']
const kinds=['未知','普通','炫彩']
const sum=(a,key)=>a.reduce((n,v)=>n+(v[key]??0),0)
const group=(layout='2+1',count=1)=>({layout,count})
const batch=(groups=[group()],total=null)=>({groups,total,details:[]})
const person=(line,account='')=>({line,wentian_max:null,account:account||'ext-'+String(line).padStart(3,'0'),batches:[batch()],note:'',review:''})
const doc=date=>({format:'xbgd-relay',version:1,date,source:'接龙整理',sampling:'未知',records:[]})
function parse(text,date,crops,colors){
 const out=doc(date)
 const lines=text.normalize('NFKC').replace(/<br\s*\/?>/gi,'\n').replace(/^\s*\||\|\s*$/gm,'').replace(/[\p{Cf}ㅤᅠ]/gu,'').split(/\r?\n/)
 const labels=[...colors,'冰霜']
 for(let raw of lines){
  const m=raw.trim().match(/^(\d+)[.、:)]\s*(.+)/)
  if(!m&&!/\d+\s*组/.test(raw))continue
  const line=m?+m[1]:out.records.length+1
  for(let part of (m?m[2]:raw).split(/;(?=\s*[^\d\s;][^;]*?\d+\s*组)/)){
   let s=part.trim(),start=s.search(/\d+\s*组/)
   if(start<0&&!/果王|炫彩|普通|\d+组/.test(s))continue
   let nick=start<0?'':s.slice(0,start).trim().replace(/\s+[A-Za-z0-9]{6,}$/,'').trim()
   if(/^(UID\s*[:：]?\s*)?[A-Z0-9]{8,}$/.test(nick))nick=''
   const p=person(line,nick),issues=[]
   out.records.push(p)
   p.original=part
   const levels=[...part.matchAll(/问田\s*[:：]?\s*(未满级|没满级|未满|没满|不满级|满级|已满级|是|否|不确定|未知)(?![?？])/g)]
   const states=new Set(levels.map(m=>/^(已?满级|是)$/.test(m[1])?true:/^(未知|不确定)$/.test(m[1])?null:false))
   if(states.size===1)p.wentian_max=[...states][0]
   if(states.size>1)issues.push('问田等级描述冲突')
   if(start<0){p.review='未识别组数';p.batches=[batch([group('未知',null)])];continue}
   const notes=[]
   s=s.slice(start).replace(/\(([^()]*二相分离[^()]*)\)/g,(_,note)=>{notes.push(note);return ''}).replaceAll('幻彩','炫彩').replace(/([一二两三四五六七八九十]+)(?=个|组|天熟|日熟|果王|普通|炫彩|辣椒|小麦|水稻)/g,(_,v)=>{
    const digit=c=>'〇一二三四五六七八九'.indexOf(c?.replace('两','二'))
    let [a,b]=v.split('十')
    return b===undefined?digit(a):(a?digit(a):1)*10+(b?digit(b):0)
   }).replace(/(\d+)\s*组\s*/g,'$1组').replace(/\s*[+]\s*/g,'+').replace(/[,。; ]*共\d+\s*果王.*$/,'')
   // Some lines restate the layout immediately before the yield.
   s=s.replace(/(\d+)组(2\+[12])((?:间熟)?(?:精品提质肥|速生促根肥|硕果累累肥|未施肥)(?:[12]日熟)?)\s*,\s*(?:\1组)?\2\s*,\s*(?=\d)/g,'$1组$2$3,')
   const chunks=[...s.matchAll(/(\d+)组(.*?)(?=\d+组|$)/g)]
   let groups=[],batches=[],last
   const subtotal=chunks.length>2&&+chunks[0][1]===chunks.slice(1).reduce((n,c)=>n+Number(c[1]),0)&&chunks.slice(1).every(c=>/^[12][天日]熟/.test(c[2]))
   for(let [,count,t] of chunks){
    const match=t.match(/^([zZ][型形]间熟|3[nN]|异种2\+1|2\+1|21|(?:2\+2|22)\s*间熟|2\+2|22|[tT]\s*[形型]?\s*(?:间熟)?|轮作|间熟|\d[+*×]\d)/)
    const code=match?.[0]?.trim()
    let layout=!code?last||'未知':/^z/i.test(code)?'Z型间熟':/^t|轮作/i.test(code)?'T型':/^3n$/i.test(code)?'3n':code==='间熟'?'未知':code.includes('间熟')?'2+2间熟':code==='21'?'2+1':code==='22'?'2+2':layouts.includes(code)?code:'其他'
    let g=group(layout,+count)
    if(layout==='其他'){g.custom=code;issues.push('请核对布局 '+code)}
    if(layout==='未知'){issues.push(code||'布局未知');g.custom=code||''}
    if(code)last=layout
    if(subtotal&&t===chunks[0][2]&&t.trim()===code)continue
    t=t.slice(match?.[0].length||0).replace(/\s/g,'')
    const standard=/^(精品提质肥|速生促根肥|硕果累累肥|未施肥)(?:[12][日天]熟)?,/.test(t)
    if(standard){
     t=t.replace(/\([^()]*\)/g,'').replace(/(?<!胡)萝卜/g,'胡萝卜')
    }
    const planted=crops.find(c=>t.startsWith(c))
    if(planted){g.crop=planted;t=t.slice(planted.length)}
    if(/无好友浇水|未浇水/.test(t))g.water='无'
    else if(/好友浇水/.test(t))g.water='有'
    if(/吞苗成功/.test(t))p.note='吞苗成功'
    if(/轮作/.test(code)){p.note='轮作'+(t.includes('第一天')?'第一天':'')}
    const split=t.match(/(\d+)精品(\d+)速生/)
    if(split&&+split[1]+ +split[2]===g.count){
     groups.push({...g,count:+split[1],fertilizer:fert[1]})
     g.count=+split[2];g.fertilizer=fert[2];t=t.replace(split[0],'')
    }else{
     const f=/精品|品质肥|质量肥/.test(t)?1:/速生/.test(t)?2:/硕果/.test(t)?3:/未施肥/.test(t)?4:0
     if(f)g.fertilizer=fert[f]
     if(!standard&&f&&chunks.length>1&&code&&!/轮作/.test(code))issues.push('核对施肥范围')
    }
    const days=t.match(/([12])[日天]熟/)
    if(days)g.days=+days[1]
    groups.push(g)
    if(standard)t=t.slice(t.indexOf(',')+1)
    t=t.replace(/.*?([12])[日天]熟/,'').replace(/[(][^)]*[)]|第一天|速生熟?|全?精品(?:提质)?肥?|品质肥|质量肥|吞苗成功/g,'')
    if(t.includes('各')){issues.push(t.slice(t.indexOf('各')).split(',')[0]+'，请核对总数和归属');continue}
    const [all,sub]=t.split('其中')
    function entries(str){
     let entries=[]
     for(const [,n,desc] of str.matchAll(/(\d+)个?([^\d,;。]+)/g)){
      const crop=crops.find(c=>desc.includes(c)),color=labels.find(c=>desc.includes(c))
      if(!crop&&!color&&!/普通|果王|炫彩|幻梦|梦幻/.test(desc))continue
      const plainCrop=standard&&crop&&[crop,crop+'果王','果王'+crop].includes(desc)
      const kind=color||desc.includes('炫彩')?'炫彩':
       /普通|幻梦|梦幻/.test(desc)||plainCrop?'普通':'未知'
      if(color&&!colors.includes(color))issues.push('原文“'+color+'”，核对类型和色名')
      if(kind==='未知'&&!/普通|果王|炫彩/.test(desc)&&!color)issues.push('确认“'+n+crop+'”是否为果王')
      entries.push({count:+n,kind,...crop&&{crop},...color&&{color}})
     }
     return entries
    }
    let list=entries(all)
    if(list.length){
     const b=batch(groups,sum(list,'count'))
     if(sub){
      const details=entries(sub),rest=b.total-sum(details,'count')
      if(!details.length||rest<0)issues.push('核对其中明细')
      if(list[0].crop){
       for(let v of details)v.crop??=list[0].crop
       if(rest>0)details.push({...list[0],count:rest})
      }
      list=details
     }
     b.details=list.filter(v=>v.count&&(v.kind!=='未知'||v.crop||v.color))
     batches.push(b);groups=[]
    }
   }
   if(groups.length)batches.push(batch(groups))
   if(!batches.length)batches.push(batch([group('未知',null)]))
   if(batches.some(b=>b.total===null)&&!issues.length)issues.push('未识别产出')
   p.note=[p.note,...notes].filter(Boolean).join('；')
   p.batches=batches;p.review=issues.join(' · ')
  }
 }
 return out
}
function validate(d,submit=false){
 function check(ok,msg='接龙格式无效'){if(!ok)throw Error(msg)}
 const shape=(o,keys)=>check(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>keys.split(' ').includes(k)))
 const str=v=>typeof v==='string'&&v.length<1000
 const num=(v,min=1)=>Number.isSafeInteger(v)&&v>=min&&v<=100000
 const arr=a=>Array.isArray(a)&&a.length<=5000
 shape(d,'format version date source sampling records')
 check(d.format==='xbgd-relay'&&d.version===1&&/^\d{4}-\d\d-\d\d$/.test(d.date)&&new Date(d.date).toISOString().slice(0,10)===d.date&&arr(d.records)&&d.records.length&&['接龙整理','个人记录'].includes(d.source)&&['未知','是','否'].includes(d.sampling),'请填写日期并添加记录')
 for(const p of d.records){
  shape(p,'line account batches note review uid planet_code wentian_max')
  check([true,false,null,undefined].includes(p.wentian_max),'问田满级状态无效')
  check([p.uid,p.planet_code].every(v=>v===undefined||typeof v==='string'),'UID 和星球码须为文本')
  check(num(p.line)&&str(p.account)&&p.account.trim()&&str(p.note)&&str(p.review)&&arr(p.batches)&&p.batches.length,'请检查账号和记录编号')
  const err='第 '+p.line+' 条，请核对组数、果王数及明细'
  if(submit)check(!p.review,'第 '+p.line+' 条尚待确认')
  for(const b of p.batches){
   shape(b,'groups total details mixed_confirmed')
   check(arr(b.groups)&&b.groups.length&&arr(b.details)&&(num(b.total,0)||(!submit&&b.total===null&&p.review)),err)
   for(const g of b.groups){
    shape(g,'layout count days fertilizer water crop custom')
    if(submit&&g.layout==='其他')check(g.custom?.trim(),'请填写其他布局的名称')
    check(layouts.includes(g.layout)&&num(g.count)&&(g.days===undefined||[1,2].includes(g.days))&&(g.fertilizer===undefined||fert.includes(g.fertilizer))&&(g.water===undefined||['有','无'].includes(g.water))&&[g.custom,g.crop].every(v=>v===undefined||str(v)),err)
   }
   for(const v of b.details){
    shape(v,'kind count crop color')
    if(submit&&v.color)check(v.kind==='炫彩','请核对炫彩色名与类型')
    check(num(v.count)&&kinds.includes(v.kind)&&[v.crop,v.color].every(x=>x===undefined||str(x)),err)
   }
   check(b.mixed_confirmed===undefined||b.mixed_confirmed===true,err)
   if(submit&&b.details.some(mismatch))throw Error('第 '+p.line+' 条色名与作物不符')
   check(sum(b.details,'count')<=(b.total??0)&&(!b.groups.every(g=>layouts.indexOf(g.layout)<5)||b.total<=sum(b.groups,'count')),err)
  }
 }
 return d
}
const layoutName=g=>g.custom?.trim()&&['其他','未知'].includes(g.layout)?g.layout+' · '+g.custom.trim():g.layout
const mixed=b=>b.total>0&&new Set(b.groups.map(layoutName)).size>1
const catalog=typeof module==='undefined'?null:Object.fromEntries(require('./data/crops.json').crops.map(c=>[c.name,c.variants.map(v=>v.name)]))
function cropColors(crop){
 const table=catalog||palette
 return Object.hasOwn(table,crop?.trim())?table[crop.trim()]:null
}
const mismatch=v=>!!(v.color&&cropColors(v.crop)&&!cropColors(v.crop).includes(v.color))
const isPending=p=>!!p.review||p.batches.some(b=>b.details.some(mismatch))
function partitions(b){
 const map=new Map()
 for(const g of b.groups){
  const key=layoutName(g)
  if(!map.has(key))map.set(key,batch([]))
  map.get(key).groups.push(g)
 }
 return [...map.values()]
}
function allocate(b,values){
 const parts=partitions(b)
 const columns=[...b.details.map(v=>v.count),b.total-sum(b.details,'count')]
 if(values.length!==parts.length||values.some(row=>row.length!==columns.length||row.some(n=>!Number.isSafeInteger(n)||n<0)))throw Error('请填写非负整数')
 columns.forEach((count,k)=>{
  if(values.reduce((n,row)=>n+row[k],0)!==count)throw Error('各阵型分配数量之和须与每一项原数量一致')
 })
 parts.forEach((part,i)=>{
  part.total=values[i].reduce((a,b)=>a+b,0)
  if(layouts.indexOf(part.groups[0].layout)<5&&part.total>sum(part.groups,'count'))throw Error(layoutName(part.groups[0])+' 的果王数超过组数')
  part.details=b.details.map((v,k)=>({...v,count:values[i][k]})).filter(v=>v.count)
 })
 return parts
}
const levelName=p=>p.wentian_max===true?'满级':p.wentian_max===false?'未满级':p.wentian_max===null?'不确定':'未记录'
function levelSummary(records){
 const counts=new Map()
 for(const p of records)counts.set(levelName(p),(counts.get(levelName(p))||0)+1)
 return '问田是否满级：'+[...counts].map(([k,v])=>k+' '+v+' 条').join(' · ')
}
function summarize(records,verified=false,byLevel=false){
 const rows=new Map()
 const empty=name=>({name,groups:0,kings:0,colorful:0,unknown:0})
 const total=empty('合计')
 let skipped=0,pending=0
 function add(name,count,kings,colorful,unknown){
  if(!rows.has(name))rows.set(name,empty(name))
  for(const r of [rows.get(name),total]){
   r.groups+=count;r.kings+=kings;r.colorful+=colorful;r.unknown+=unknown
  }
 }
 const valid=n=>Number.isSafeInteger(n)&&n>0&&n<=100000
 for(const p of records){
  if(verified&&isPending(p))continue
  for(const b of p.batches){
   const n=sum(b.groups,'count')
   if(!b.groups.every(g=>valid(g.count))||!(b.total===0||valid(b.total))||
      !b.details.every(v=>valid(v.count))||sum(b.details,'count')>b.total||
      (b.total>n&&b.groups.every(g=>layouts.indexOf(g.layout)<5))){
    skipped++;continue
   }
   if(isPending(p))pending++
   const types=new Set(b.groups.map(layoutName))
   if(!byLevel&&!b.total){
    for(const g of b.groups)add(layoutName(g),g.count,0,0,0)
    continue
   }
   const colorful=sum(b.details.filter(v=>v.kind==='炫彩'),'count')
   const plain=sum(b.details.filter(v=>v.kind==='普通'),'count')
   add(byLevel?levelName(p):types.size===1?layoutName(b.groups[0]):'混合阵型（归属未知）',n,b.total,colorful,b.total-colorful-plain)
  }
 }
 const rank=r=>layouts.findIndex(v=>r.name.split(' · ')[0]===v)
 return {rows:[...rows.values()].sort((a,b)=>(rank(a)<0?99:rank(a))-(rank(b)<0?99:rank(b))),total,skipped,pending}
}
return {levelName,levelSummary,mixed,isPending,cropColors,mismatch,partitions,allocate,layoutName,layouts,fert,kinds,sum,group,batch,person,doc,parse,validate,summarize}
})()
if(typeof module!=='undefined')module.exports=Relay
