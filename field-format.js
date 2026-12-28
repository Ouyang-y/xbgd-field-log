// Wire format and structural checks use the same specification.
function fieldFormat(library,palette,plants,cells){
 const names=Object.fromEntries(Object.entries(library).map(([n,id])=>[id,n]))
 const sampling={'':null,'已事先选定':'preselected','看到结果后才决定投稿':'postselected','不确定':'unknown'}
 const collection={'其他或不确定':'other','自己的账号直接记录':'own','访问其他星球记录':'visit','经授权转交他人实测':'authorized'}
 const grades={'普通':'normal','丰硕':'abundant','奇异':'unusual'}
 const fertilizers={'未知':null,'未施肥':'none','精品提质肥':'quality','硕果累累肥':'yield','速生促根肥':'growth'}
 const water={'未知':null,'是':true,'否':false}
 const kinds={0:'normal',1:'abundant',2:'unusual',4:'king',6:'small',7:'colorful_king'}
 const lookup=(table,value)=>Object.keys(table).find(k=>table[k]===value)
 const obj=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
 const list=(items,minItems=0,maxItems=3600)=>({type:'array',items,minItems,maxItems})
 const choice=(...values)=>({enum:values}), values=t=>choice(...Object.values(t))
 const num=(minimum=1,maximum=60)=>({type:'integer',minimum,maximum})
 const str={type:'string'},nullable=s=>({anyOf:[s,{type:'null'}]})
 const pos={row:num(),col:num()},cropId=choice(...Object.keys(names))
 const label=choice(...new Set(Object.values(palette).flat()))
 const max=Number.MAX_SAFE_INTEGER
 const plot=obj({
   id:{type:'string',pattern:'^[a-f0-9-]{36}$'},
   account:str,plot:str,settlement_date:nullable({type:'string',format:'date',pattern:'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'}),
   sampling:values(sampling),collection:values(collection),note:str,
   layout:obj({rows:num(),cols:num(),blocked:list(obj(pos)),flowers:list(obj(pos)),
     plants:list(obj({...pos,crop:choice(...Object.keys(names),'custom'),custom_name:nullable(str),
       grade:values(grades),friend_watered:values(water),maturity_days:nullable(num(1,max)),fertilizer:values(fertilizers)}))}),
   harvest:obj({mode:choice('mapped','quick'),
     placements:list(obj({...pos,kind:values(kinds),quantity:num(1,max),king_crop:nullable(cropId),color:nullable(label)})),
     quick:list(obj({crop:cropId,kings:nullable(num(0,3600)),colorful:nullable(list(label))}),0,17)})
 })
 const schema={$schema:'https://json-schema.org/draft/2020-12/schema',...obj({
   format:choice('xbgd-field-log'),version:choice(2),records:list(plot,1,10000)
 })}
 function check(ok,msg){if(!ok)throw Error(msg)}
 function validate(s,v,path){
   const error=path+' 字段无效'
   if(s.anyOf){if(v!==null)validate(s.anyOf[0],v,path);return}
   if(s.enum){check(s.enum.includes(v),error);return}
   switch(s.type){
    case 'object':
     check(v&&typeof v==='object'&&!Array.isArray(v),error)
     for(const k of Object.keys(v))check(Object.hasOwn(s.properties,k),path+' 含未知字段 '+k)
     for(const k of s.required)validate(s.properties[k],v[k],path+'.'+k)
     break
    case 'array':
     check(Array.isArray(v)&&v.length>=s.minItems&&v.length<=s.maxItems,error)
     v.forEach((item,i)=>validate(s.items,item,path+'['+i+']'));break
    case 'integer':check(Number.isSafeInteger(v)&&v>=s.minimum&&v<=s.maximum,error);break
    case 'string':
     check(typeof v==='string'&&(!s.pattern||new RegExp(s.pattern).test(v)),error)
     if(s.format==='date')check(Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v,error)
   }
 }
 const entries=map=>Object.entries(map).map(([k,item])=>{
   const [row,col]=k.split(',').map(Number);return {row,col,item}
 }).sort((a,b)=>a.row-b.row||a.col-b.col)
 function encode(d){
   const layout={rows:d.rows,cols:d.cols,blocked:[],flowers:[],plants:[]}
   for(const {row,col,item:c} of entries(d.land)){
     if(c.type===1||c.type===2)layout[c.type===1?'blocked':'flowers'].push({row,col})
     else layout.plants.push({row,col,crop:c.type===7?'custom':library[c.name],custom_name:c.type===7?c.name:null,
       grade:grades[c.grade],friend_watered:water[c.water],maturity_days:c.days?Number(c.days):null,fertilizer:fertilizers[c.fert]})
   }
   const placements=entries(d.result).map(({row,col,item:r})=>({
     row,col,kind:kinds[r.kind],quantity:r.qty,king_crop:r.owner?library[r.owner]:null,color:r.variant||null
   }))
   const quick=[],q=d.quick
   if(q)for(const [name,crop] of Object.entries(library)){
     const kings=q.counts?.[name]??null
     const colors=q.tags.filter((_,i)=>q.owners[i]===name)
     const colorful=colors.length||q.observed?.[name]?colors:null
     if(kings!==null||colorful!==null)quick.push({crop,kings,colorful})
   }
   return {id:d.id,account:d.account,plot:d.plot,settlement_date:d.end||null,
    sampling:sampling[d.sampling],collection:collection[d.collection],note:d.note,layout,
    harvest:{mode:d.rapid?'quick':'mapped',placements,quick}}
 }
 function decode(record,index){
   const {layout:l,harvest:h}=record,land={},result={},occupied=new Set()
   const test=(ok,msg)=>check(ok,'记录 '+(index+1)+' · '+msg)
   function inside(k){
    const [y,x]=k.split(',').map(Number)
    test(y<=l.rows&&x<=l.cols,'越界 '+k)
   }
   function put(p,c){
    const k=p.row+','+p.col;inside(k);test(!land[k],'地块重叠 '+k);land[k]=c
   }
   for(const p of l.blocked)put(p,{type:1,name:plants[1]})
   for(const p of l.flowers)put(p,{type:2,name:plants[2]})
   for(const p of l.plants){
    const own=p.crop==='custom'
    test(own?!!p.custom_name?.trim():p.custom_name===null,'检查自定义名称')
    const name=own?p.custom_name:names[p.crop]
    put(p,{type:own?7:plants.indexOf(name),name,grade:lookup(grades,p.grade),
     water:lookup(water,p.friend_watered),days:String(p.maturity_days??''),fert:lookup(fertilizers,p.fertilizer)})
   }
   for(const p of h.placements){
    const k=p.row+','+p.col,kind=+lookup(kinds,p.kind),king=kind===4||kind===7
    const r={kind,qty:p.quantity,owner:names[p.king_crop]||'',variant:p.color||''}
    test(king===!!r.owner,'果王所属作物 '+k)
    test(kind===7?palette[r.owner].includes(p.color):p.color===null,'炫彩色名不符 '+k)
    test([0,2].includes(kind)||r.qty===1,'该品相数量应为 1 '+k)
    test(king||land[k]?.type>=3,'落点缺少植株 '+k)
    for(const t of cells(k,r)){inside(t);test(!occupied.has(t),'落点重叠 '+t);occupied.add(t)}
    result[k]=r
   }
   const q={counts:{},observed:{},owners:[],tags:[],plain:0},seen=new Set()
   for(const p of h.quick){
    const name=names[p.crop]
    test(!seen.has(name),'快速记录作物重复 '+name);seen.add(name)
    test(p.kings!==null||p.colorful!==null,'快速记录为空')
    if(p.kings!==null)q.counts[name]=p.kings
    if(p.colorful!==null){
     q.observed[name]=true
     for(const color of p.colorful){
      test(palette[name].includes(color),'色名与作物不符 '+name)
      q.tags.push(color);q.owners.push(name)
     }
    }
   }
   return {id:record.id,account:record.account,plot:record.plot,end:record.settlement_date||'',
    sampling:lookup(sampling,record.sampling),collection:lookup(collection,record.collection),note:record.note,
    rows:l.rows,cols:l.cols,land,result,rapid:h.mode==='quick',quick:q}
 }
 function read(doc){
   check(doc?.version===2,'仅支持农田实测记录 JSON v2')
   validate(schema,doc,'文件')
   check(new Set(doc.records.map(r=>r.id)).size===doc.records.length,'同一文件存在重复记录 ID')
   return doc.records.map(decode)
 }
 function write(records){
   const doc={format:'xbgd-field-log',version:2,records:records.map(encode)}
   read(doc)
   return doc
 }
 return {schema,read,write}
}
if(typeof module!=='undefined')module.exports=fieldFormat
