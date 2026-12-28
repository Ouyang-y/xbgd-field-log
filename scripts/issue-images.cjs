const fs=require('node:fs/promises')
const path=require('node:path')
const limit=8*1024*1024
const attachment=/^https:\/\/github\.com\/user-attachments\/assets\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i

function links(body){
 const text=body.replace(/\x60{3}[\s\S]*?\x60{3}/g,'')
 const urls=[...new Set(text.match(/https:\/\/github\.com\/user-attachments\/assets\/[a-z0-9-]+/gi)||[])]
 if(urls.length>6||urls.some(u=>!attachment.test(u)))throw Error('附件数量或链接不符合要求')
 return urls
}
function allowed(url){
 const u=new URL(url)
 return attachment.test(url)||(u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&
  /^github-production-user-asset-[a-z0-9-]+\.githubusercontent\.com$/.test(u.hostname))
}
async function download(url,request){
 if(!attachment.test(url))throw Error('仅支持 GitHub 附件')
 const signal=AbortSignal.timeout(20000)
 for(let i=0;i<4;i++){
  if(!allowed(url))throw Error('附件重定向域名未获允许')
  const r=await request(url,{signal,redirect:'manual',credentials:'omit',referrerPolicy:'no-referrer'})
  if([301,302,303,307,308].includes(r.status)){
   await r.body?.cancel()
   url=new URL(r.headers.get('location'),url).href
   continue
  }
  if(!r.ok||Number(r.headers.get('content-length'))>limit)throw Error('附件不可用或超过 8 MiB')
  let size=0
  const chunks=[]
  for await(const chunk of r.body){
   size+=chunk.length
   if(size>limit)throw Error('图片过大')
   chunks.push(chunk)
  }
  const b=Buffer.concat(chunks)
  const ext=b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'png':
   b.subarray(0,3).toString('hex')==='ffd8ff'?'jpg':
   b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'?'webp':null
  if(!ext||r.headers.get('content-type')?.split(';')[0]!==('image/'+(ext==='jpg'?'jpeg':ext)))throw Error('图片类型不符')
  return {b,ext}
 }
 throw Error('重定向过多')
}
async function archive(issue,root='observations/images',request=fetch){
 if(!Number.isSafeInteger(issue.number))throw Error('Issue 编号无效')
 const dir=path.join(root,'issue-'+issue.number)
 const images=[]
 for(const url of links(issue.body)){
  const {b,ext}=await download(url,request)
  const file=String(images.length+1).padStart(2,'0')+'.'+ext
  await fs.mkdir(dir,{recursive:true})
  await fs.writeFile(path.join(dir,file),b,{flag:'wx'})
  images.push({file,url,bytes:b.length})
 }
 if(images.length)await fs.writeFile(path.join(dir,'index.json'),JSON.stringify(images,null,2)+'\n',{flag:'wx'})
 return images
}
module.exports={archive,links,download}
if(require.main===module)(async()=>{
 const event=JSON.parse(await fs.readFile(process.env.GITHUB_EVENT_PATH,'utf8'))
 const images=await archive(event.issue)
 console.log('已归档图片',images.length)
})().catch(()=>{console.error('归档失败，请检查 GitHub 正文附件、格式和大小');process.exitCode=1})
