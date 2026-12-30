function compactFormat(base){
 const record=base.schema.properties.records.items
 const props=record.properties
 const nums={type:'integer',minimum:1,maximum:3600}
 const list=(items,maxItems=3600)=>({type:'array',items,minItems:1,maxItems})
 const defs=(schema)=>{
  const fields=Object.fromEntries(Object.entries(schema.properties).filter(([k])=>!['row','col'].includes(k)))
  const properties={...fields,at:list(nums)}
  return {type:'array',minItems:0,maxItems:3600,items:{type:'object',properties,additionalProperties:false,required:Object.keys(properties)}}
 }
 const layout=props.layout.properties,harvest=props.harvest.properties
 const fields={...props,layout:{...props.layout,properties:{...layout,blocked:{type:'array',items:nums,minItems:0,maxItems:3600},
 flowers:defs({properties:{color:{enum:['未知','绿','红','紫','蓝','黄']}}}),plants:defs(layout.plants.items)}},
 harvest:{...props.harvest,properties:{...harvest,placements:defs(harvest.placements.items)}}}
 const plant=fields.layout.properties.plants.items
 plant.required=plant.required.filter(k=>!['mature','fertilizer','mature_quantity','maturity_day'].includes(k))
 plant.dependentSchemas={maturity_day:{required:['mature'],properties:{mature:{const:false},maturity_days:{const:2}}},mature_quantity:{required:['mature'],properties:{mature:{const:true}}}}
 plant.oneOf=[
  {required:['fertilizer'],not:{required:['mature']}},
  {required:['mature','fertilizer'],properties:{mature:{const:false},grade:{const:'normal'}}},
  {required:['mature'],properties:{mature:{const:true}},not:{required:['fertilizer']}}
 ]
 const schema={...base.schema,properties:{...base.schema.properties,version:{enum:[3]},records:{...base.schema.properties.records,items:{...record,properties:fields}}}}
 function pack(doc,rows){
  doc.version=3
  doc.records.forEach(({layout:l,harvest:h},i)=>{
   const at=({row,col})=>(row-1)*l.cols+col
   function group(a){
    const map=new Map()
    for(const p of a){
     const {row,col,...v}=p,key=JSON.stringify(v)
     if(!map.has(key))map.set(key,{...v,at:[]})
     map.get(key).at.push(at(p))
    }
    return [...map.values()]
   }
   l.blocked=l.blocked.map(at)
   l.flowers=group(l.flowers.map(p=>({...p,color:rows[i].land[p.row+','+p.col].flower||'未知'})))
   l.plants=group(l.plants);h.placements=group(h.placements)
  })
  base.validate(schema,doc,'文件')
  return doc
 }
 function read(doc){
  if(doc.version!==3)throw Error("仅支持详细绘图 JSON v3")
  base.validate(schema,doc,'文件')
  const full=structuredClone(doc);full.version=3
  const colors=[]
  for(const {layout:l,harvest:h} of full.records){
   const pos=n=>({row:Math.ceil(n/l.cols),col:(n-1)%l.cols+1})
   function expand(arr){
    if(arr.reduce((n,g)=>n+g.at.length,0)>l.rows*l.cols)throw Error('格数超限')
    return arr.flatMap(({at,...attrs})=>at.map(n=>({...pos(n),...attrs})))
   }
   l.blocked=l.blocked.map(pos)
   const flowers=expand(l.flowers);colors.push(flowers)
   l.flowers=flowers.map(({row,col})=>({row,col}))
   l.plants=expand(l.plants);h.placements=expand(h.placements)
  }
  const rows=base.read(full)
  colors.forEach((a,i)=>a.forEach(p=>rows[i].land[p.row+','+p.col].flower=p.color))
  return rows
 }
 return {schema,read,write:rows=>pack(base.write(rows),rows)}
}
if(typeof module!=='undefined')module.exports=compactFormat
