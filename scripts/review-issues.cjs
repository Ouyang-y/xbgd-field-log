const fs=require('node:fs')
const path=require('node:path')
const {execFileSync}=require('node:child_process')
const parse=require('./import-issue.cjs')
const {archive}=require('./issue-images.cjs')
const env=process.env
const gh=(...args)=>execFileSync('gh',args,{encoding:'utf8',maxBuffer:128*1024*1024}).trim()
const api=route=>'repos/'+env.GITHUB_REPOSITORY+'/'+route
const list=route=>JSON.parse(gh('api','--paginate','--slurp',api(route))).flat()
const eligible=i=>!i.pull_request&&i.state==='open'&&i.user.type==='User'&&i.title.startsWith('[农田实测]')
function excluded(value=''){
 if(!value.trim())return new Set()
 const ids=value.trim().split(/[，,\s]+/)
 if(!ids.every(id=>/^#?[1-9]\d*$/.test(id)))throw Error('排除项请填写 Issue 编号')
 return new Set(ids.map(id=>Number(id.replace('#',''))))
}
async function collect({issues,skip,prior,root,download,latest,report}){
 const accepted=[]
 for(const item of issues.filter(eligible).sort((a,b)=>a.number-b.number)){
  const n=item.number
  if(!Number.isSafeInteger(n)||n<1)throw Error('编号无效')
  if(skip.has(n)){report(n,'已排除');continue}
  if(parse.archived(root,n)){report(n,'已入库');continue}
  let stage='正文或授权校验失败'
  try{
   const doc=parse(item)
   const file=parse.archiveFile(doc,n)
   stage='重复记录'
   parse.checkRecord(doc,prior)
   stage='图片归档失败'
   const images=await download(item)
   stage='读取最新正文失败'
   const current=await latest(n)
   if(!eligible(current)||current.body!==item.body){report(n,'已关闭或正文发生变化');continue}
   accepted.push({n,file,doc,images,body:item.body})
   prior.push(doc)
   report(n,'通过，'+doc.records.length+' 条记录，'+images.length+' 张图片')
  }catch(e){
   report(n,stage+'，'+reason(e),stage==='读取最新正文失败'?'error':'warning')
  }
 }
 return accepted
}
const result=require('./issue-summary.cjs')
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const get=route=>JSON.parse(gh('api',api(route)))
function send(method,route,data){
 return JSON.parse(execFileSync('gh',['api','-X',method,api(route),'--input','-'],{input:JSON.stringify(data),encoding:'utf8'}))
}
const latest=n=>get('issues/'+n)
const summary=line=>fs.appendFileSync(env.GITHUB_STEP_SUMMARY,line+'\n')
function reason(e){
 const http=String(e.stderr||e.message).match(/HTTP (\d{3})/)
 if(http)return 'GitHub HTTP '+http[1]
 if(e.status!=null)return '命令退出码 '+e.status
 return String(e.message||'未知错误').slice(0,140).replace(/[\r\n|<>@\[\]\x60%]/g,' ')
}
const closeStage='已合并，关闭对应 Issue'
function failure(stage,e){
 const why=reason(e)
 const denied=/^GitHub HTTP (401|403)$/.test(why)
 const fatal=stage!==closeStage||denied
 const tip=denied?'检查令牌权限和 API 限额':!fatal?'核对原投稿，下次运行会尝试补关':
  stage==='Squash 合并'?'核对 PR 状态、分支保护和 Squash 设置':'检查投稿、机器人分支及日志后重新运行'
 return {fatal,msg:stage+'失败，'+why+'。'+tip}
}
function assertCurrent(item){
 const current=latest(item.n)
 if(!eligible(current)||current.body!==item.body)throw Error('投稿已变化')
}
// GitHub exposes PR conversation comments through the issue comments API.
function commentOnPR(pr,item,text,read=list,write=send){
 if(pr.number===item.n||pr.body!=='Closes #'+item.n||!pr.head.ref.startsWith('bot/observation-'+item.n+'-run-'))throw Error('PR 与投稿编号不匹配')
 const n=pr.number
 const marker='<!-- xbgd-observation-summary:'+item.n+' -->'
 const old=read('issues/'+n+'/comments?per_page=100').find(c=>c.user.login==='github-actions[bot]'&&c.body.startsWith(marker))
 const body=marker+'\n来源 Issue #'+item.n+'\n\n'+text
 if(old?.body===body)return
 if(old)write('PATCH','issues/comments/'+old.id,{body})
 else write('POST','issues/'+n+'/comments',{body})
}
function makeCommit(item,temp,title,base){
 const {file,n,images,doc}=item
 const dest=path.join('observations',file)
 git('read-tree',base)
 fs.mkdirSync(path.dirname(dest),{recursive:true})
 fs.writeFileSync(dest,JSON.stringify(doc,null,2)+'\n',{flag:'wx'})
 git('add','--',dest)
 if(images.length){
  const dir=path.join('observations','images','issue-'+n)
  if(fs.existsSync(dir))throw Error('已有同编号图片')
  fs.cpSync(path.join(temp,'issue-'+n),dir,{recursive:true,errorOnExist:true,force:false})
  git('add','--',dir)
 }
 return git('commit-tree',git('write-tree'),'-p',base,'-m',title)
}
function closeSource(item,read=latest,write=send){
 const issue=read(item.n)
 if(issue.pull_request||issue.body!==item.body)throw Error('原投稿已变化，请人工核对')
 if(issue.state==='closed')return
 if(!eligible(issue))throw Error('原投稿不再符合入库条件')
 const closed=write('PATCH','issues/'+item.n,{state:'closed',state_reason:'completed'})
 if(closed.state!=='closed')throw Error('未能关闭原 Issue')
}
function recover(item,root){
 const doc=parse(item)
 const file=path.join(root,parse.archiveFile(doc,item.number))
 if(!fs.existsSync(file))return false
 const saved=JSON.parse(fs.readFileSync(file,'utf8'))
 if(!require('node:util').isDeepStrictEqual(doc,saved))return false
 const index=path.join(root,'images','issue-'+item.number,'index.json')
 const urls=fs.existsSync(index)?JSON.parse(fs.readFileSync(index)).map(i=>i.url):[]
 if(!require('node:util').isDeepStrictEqual(urls,require('./issue-images.cjs').links(item.body)))return false
 const prs=list('pulls?state=closed&base=main&per_page=100')
 const found=prs.find(p=>p.merged_at&&p.head.label.startsWith(env.GITHUB_REPOSITORY.split('/')[0]+':bot/observation-'+item.number)&&p.base.repo.full_name===env.GITHUB_REPOSITORY&&p.user.login==='github-actions[bot]'&&p.body==='Closes #'+item.number)
 if(!found)return false
 closeSource({n:item.number,body:item.body})
 return true
}
async function main(){
 let warnings=0,errors=0
 function notify(level,n,msg){
  if(level==='error'){errors++;process.exitCode=1}
  else warnings++
  console.log('::'+level+'::Issue #'+n+' '+msg)
 }
 function reportFailure(n,stage,e){
  const {fatal,msg}=failure(stage,e)
  summary('\n- Issue #'+n+'：'+msg)
  notify(fatal?'error':'warning',n,msg)
 }
 const root='observations',repo=env.GITHUB_REPOSITORY
 const temp=fs.mkdtempSync(path.join(env.RUNNER_TEMP,'review-'))
 const issues=list('issues?state=open&per_page=100&sort=created&direction=asc')
 const skip=excluded(env.EXCLUDE)
 const pulls=list('pulls?state=open&per_page=100&base=main')
 if(pulls.some(p=>p.head.repo?.full_name===repo&&p.head.ref==='bot/observations-batch'))throw Error('请先处理旧汇总 PR，避免重复收录')
 fs.mkdirSync(root,{recursive:true})
 for(const item of issues.filter(eligible)){
  if(skip.has(item.number)||!parse.archived(root,item.number))continue
  try{
   if(recover(item,root))summary('已核对已合并投稿并补关 #'+item.number)
   else summary('已入库 #'+item.number+'，请人工核对关闭状态')
  }catch(e){reportFailure(item.number,closeStage,e)}
 }
 summary('## 实测审核\n\n| Issue | 校验结果 |\n|---|---|')
 const accepted=await collect({issues,skip,prior:parse.previous(root),root,
  download:i=>archive(i,temp,fetch,{repo,token:env.GH_TOKEN}),
  latest,report:(n,msg,level)=>{
   if(level)notify(level,n,msg)
   summary('| [#'+n+']('+env.GITHUB_SERVER_URL+'/'+repo+'/issues/'+n+') | '+msg+' |')
  }
 })
 summary('\n通过 '+accepted.length+' 份投稿。')
 git('config','user.name','github-actions[bot]')
 git('config','user.email','41898282+github-actions[bot]@users.noreply.github.com')
 const base=git('rev-parse','HEAD')
 let expected=base,merged=0
 for(const item of accepted){
  const {n}=item
  const prefix='bot/observation-'+n+'-run-'
  const related=pulls.filter(p=>p.head.repo?.full_name===repo&&(p.head.ref===prefix.slice(0,-5)||p.head.ref.startsWith(prefix)))
  if(related.some(p=>!p.head.ref.startsWith(prefix))||related.length>1){
   notify('warning',n,'旧 PR 仍开放');summary('旧 PR 仍开放，请先处理 Issue #'+n);continue
  }
  const branch=related[0]?.head.ref||prefix+env.GITHUB_RUN_ID+'-'+env.GITHUB_RUN_ATTEMPT,ref='refs/heads/'+branch
  let stage='生成汇总'
  try{
   const {title,text,totals}=result(item)
   const body='Closes #'+n
   stage='确认分支及投稿'
   assertCurrent(item)
   if(get('git/ref/heads/main').object.sha!==expected)throw Error('main 已变化，请重新运行')
   const existing=pulls.find(p=>p.head.repo?.full_name===repo&&p.head.ref===branch)
   const old=git('ls-remote','origin',ref).split(/\s/)[0]
   if(existing&&(existing.user.login!=='github-actions[bot]'||existing.draft||existing.head.sha!==old))throw Error('分支已修改')
   if(old&&!existing)throw Error('存在未关联 PR 的同名分支')
   if(old&&get('commits/'+old).author?.login!=='github-actions[bot]')throw Error('分支包含人工提交')
   stage='生成独立 PR'
   const sha=makeCommit(item,temp,title,base)
   git('push','--force-with-lease='+ref+':'+old,'origin',sha+':'+ref)
   const pr=existing?send('PATCH','pulls/'+existing.number,{title,body}):send('POST','pulls',{title,body,base:'main',head:branch})
   stage='核对 PR 并 Squash 合并'
   const current=get('pulls/'+pr.number)
   if(current.state!=='open'||current.draft||current.base.ref!=='main'||current.head.sha!==sha||current.head.repo?.full_name!==repo||current.user.login!=='github-actions[bot]')throw Error('PR 状态异常')
   assertCurrent(item)
   if(get('git/ref/heads/main').object.sha!==expected)throw Error('main 已变化')
   stage='发布 PR 汇总评论'
   commentOnPR(current,item,text)
   stage='Squash 合并'
   assertCurrent(item)
   const merge=send('PUT','pulls/'+pr.number+'/merge',{sha,merge_method:'squash',commit_title:title+' · PR #'+pr.number,commit_message:text+'\n\nCloses #'+n})
   if(!merge.merged)throw Error('未合并')
   expected=merge.sha
   merged++
   summary('\n- Issue #'+n+' · [PR #'+pr.number+']('+pr.html_url+') 已合并 · '+totals)
   stage=closeStage
   closeSource(item)
  }catch(e){
   reportFailure(n,stage,e)
  }
 }
 summary('\n共合并 '+merged+' 份，警告 '+warnings+' 项，错误 '+errors+' 项。')
}
module.exports={failure,collect,excluded,makeCommit,commentOnPR,closeSource}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
