const fs=require('node:fs/promises')
const path=require('node:path')
const limit=8*1024*1024
const attachment=/^https:\/\/github\.com\/user-attachments\/assets\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i

function links(body){
 const text=body.replace(/\x60{3}[\s\S]*?\x60{3}/g,'')
 const urls=[...new Set(text.match(/https:\/\/github\.com\/user-attachments\/assets\/[a-z0-9-]+/gi)||[])]
 if(urls.length>6||urls.some(u=>!attachment.test(u)))throw new ArchiveError('附件数量或链接不符合要求')
 return urls
}
function allowed(url){
 const u=new URL(url)
 return attachment.test(url)||(u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&
  (u.hostname==="private-user-images.githubusercontent.com"||/^github-production-user-asset-[a-z0-9-]+\.githubusercontent\.com$/.test(u.hostname)))
}
async function renderedImage(issue,url,request,auth){
 const {repo,token}=auth
 if(!/^[\w.-]+\/[\w.-]+$/.test(repo)||!Number.isSafeInteger(issue.number))throw new ArchiveError('仓库或编号无效')
 const r=await request('https://api.github.com/repos/'+repo+'/issues/'+issue.number,{
  redirect:'error',signal:AbortSignal.timeout(20000),
  headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github.full+json'}
 })
 if(!r.ok)throw new ArchiveError('读取 Issue HTTP '+r.status)
 const current=await r.json()
 if(current.body!==issue.body)throw new ArchiveError('Issue 已修改')
 const id=url.split('/').pop().toLowerCase()
 for(const [,src] of (current.body_html||'').matchAll(/<img\b[^>]*?\ssrc="([^"]+)"/gi)){
  const image=src.replaceAll('&amp;','&')
  if(!image.startsWith('https://private-user-images.githubusercontent.com/')||!allowed(image))continue
  if(new URL(image).pathname.toLowerCase().includes(id))return image
 }
 throw new ArchiveError('未找到对应的临时图片链接')
}
class ArchiveError extends Error{}
async function download(url,request,auth,issue){
 if(!attachment.test(url))throw new ArchiveError('仅支持 GitHub 附件')
 const source=url
 let fallback=false
 const signal=AbortSignal.timeout(20000)
 for(let i=0;i<4;i++){
  if(!allowed(url))throw new ArchiveError('附件重定向域名未获允许')
  const headers=auth?.token&&url===source?{Authorization:'Bearer '+auth.token}:{}
  const r=await request(url,{signal,headers,redirect:'manual',credentials:'omit',referrerPolicy:'no-referrer'})
  if(auth?.token&&!fallback&&([401,403,404].includes(r.status)||r.status===200&&r.headers.get('content-type')?.startsWith('text/html')||[301,302,303,307,308].includes(r.status)&&!allowed(new URL(r.headers.get('location'),url).href))){
   await r.body?.cancel()
   fallback=true
   try{url=await renderedImage(issue,source,request,auth)}
   catch(e){throw new ArchiveError('附件 HTTP '+r.status+'，'+(e instanceof ArchiveError?e.message:'读取临时链接失败'))}
   continue
  }
  if([301,302,303,307,308].includes(r.status)){
   await r.body?.cancel()
   url=new URL(r.headers.get('location'),url).href
   continue
  }
  if(!r.ok)throw new ArchiveError('下载 HTTP '+r.status)
  if(Number(r.headers.get('content-length'))>limit)throw new ArchiveError('图片超过 8 MiB')
  let size=0
  const chunks=[]
  for await(const chunk of r.body){
   size+=chunk.length
   if(size>limit)throw new ArchiveError('图片过大')
   chunks.push(chunk)
  }
  const b=Buffer.concat(chunks)
  const ext=b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'png':
   b.subarray(0,3).toString('hex')==='ffd8ff'?'jpg':
   b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'?'webp':null
  if(!ext||r.headers.get('content-type')?.split(';')[0]!==('image/'+(ext==='jpg'?'jpeg':ext)))throw new ArchiveError('图片类型不符')
  return {b,ext}
 }
 throw new ArchiveError('重定向过多')
}
async function archive(issue,root='observations/images',request=fetch,auth){
 if(!Number.isSafeInteger(issue.number))throw new ArchiveError('Issue 编号无效')
 const dir=path.join(root,'issue-'+issue.number)
 const images=[]
 for(const url of links(issue.body)){
  const {b,ext}=await download(url,request,auth,issue).catch(e=>{
   const reason=e instanceof ArchiveError?e.message:e.name==='TimeoutError'?'请求超时':'网络请求或响应异常'
   throw new ArchiveError('第 '+(images.length+1)+' 张图片：'+reason)
  })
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
 const images=await archive(event.issue,undefined,fetch,{repo:process.env.GITHUB_REPOSITORY,token:process.env.GH_TOKEN})
 console.log('已归档图片',images.length)
})().catch(e=>{console.error('归档失败',e instanceof ArchiveError?e.message:'读取事件或保存文件失败');process.exitCode=1})
