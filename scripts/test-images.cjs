const assert=require('node:assert/strict')
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os')
const {archive,links,download}=require('./issue-images.cjs')
const url='https://github.com/user-attachments/assets/07090752-8fb0-4087-a6a3-f553a683610b'
const mock=b=>async()=>new Response(b,{headers:{'content-type':'image/png'}})
async function test(){
 const png=await fs.readFile('assets/crops/wheat/normal.png')
 const body='![截图]('+url+')\n<img src="'+url+'"/>'
 assert.deepEqual(links(body),[url])
 assert.deepEqual(links('```json\n'+url+'\n```'),[])
 assert.throws(()=>links(Array.from({length:7},(_,i)=>url.slice(0,-1)+i).join(' ')))
 await assert.rejects(download('https://example.org/a.png',mock(png)))
 await assert.rejects(download(url,async()=>Response.redirect('https://example.org/a.png')))
 await assert.rejects(download(url,mock(Buffer.from('not image'))))
 await assert.rejects(download(url,mock(Buffer.alloc(8388609))))
 const auth={repo:'owner/repo',token:'mock'},issue={number:1,body}
 const signed='https://private-user-images.githubusercontent.com/123/456-'+url.split('/').pop()+'.png?jwt=temporary'
 for(const direct of [true,false]){
  const result=await download(url,async(u,options)=>{
   if(u===signed){
    assert.equal(options.headers.Authorization,undefined)
    return mock(png)()
   }
   assert.equal(options.headers.Authorization,'Bearer mock')
   if(u===url)return direct?Response.redirect(signed):new Response(null,{status:404})
   assert.equal(u,'https://api.github.com/repos/owner/repo/issues/1')
   return Response.json({body,body_html:'<img src="'+signed+'">'})
  },auth,issue)
  assert.deepEqual(result.b,png)
 }
 await assert.rejects(download(url,async()=>new Response(null,{status:403}),auth,issue),/读取 Issue HTTP 403/)
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'xbgd-test-'))
 try{
  const images=await archive({number:13,body},dir,mock(png))
  assert.equal(images.length,1)
  assert.deepEqual(await fs.readFile(path.join(dir,'issue-13','01.png')),png)
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(dir,'issue-13','index.json'))),images)
 }finally{await fs.rm(dir,{recursive:true})}
 console.log('image tests passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
