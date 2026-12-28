const fs=require('node:fs')
const crops=require('../data/crops.json').crops
const library=Object.fromEntries(crops.map(c=>[c.name,c.id]))
const palette=Object.fromEntries(crops.map(c=>[c.name,c.variants.map(v=>v.name)]))
const plants=['可种地','不可种','花','番茄','胡萝卜','玉米','土豆','自定义']
for(let n in library)if(!plants.includes(n))plants.push(n)
const cells=(key,r)=>{
 const [y,x]=key.split(',').map(Number)
 return [4,7].includes(r.kind)?[key,y+','+(x+1),(y+1)+','+x,(y+1)+','+(x+1)]:[key]
}
const codec=require('../compact.js')(require('../field-format.js')(library,palette,plants,cells))
module.exports=codec
if(require.main===module){
 if(!process.argv[2])throw Error('node scripts/validate.cjs <file.json>')
 const input=JSON.parse(fs.readFileSync(process.argv[2],'utf8'))
 const records=input.format==='xbgd-relay'?require('../relay.js').validate(input).records:codec.read(input)
 console.log('有效记录',records.length)
}
