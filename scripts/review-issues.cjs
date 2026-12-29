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
  const file='issue-'+n+'.json'
  if(fs.existsSync(path.join(root,file))){report(n,'已入库');continue}
  let stage='正文或授权校验失败'
  try{
   const doc=parse(item)
   stage='重复记录'
   parse.checkRecord(doc,prior)
   stage='图片归档失败'
   const images=await download(item)
   stage='读取最新正文失败'
   const current=await latest(n)
   if(!eligible(current)||current.body!==item.body){report(n,'已关闭或正文发生变化');continue}
   accepted.push({n,file,doc,images})
   prior.push(doc)
   report(n,'通过，'+doc.records.length+' 条记录，'+images.length+' 张图片')
  }catch(e){
   report(n,stage+(stage==='图片归档失败'&&e.name==='Error'&&/^第 \d+ 张图片：/.test(e.message)?' '+e.message:''))
  }
 }
 return accepted
}
module.exports={collect,excluded}
async function main(){
 const root='observations',repo=env.GITHUB_REPOSITORY
 const summary=line=>fs.appendFileSync(env.GITHUB_STEP_SUMMARY,line+'\n')
 const temp=fs.mkdtempSync(path.join(env.RUNNER_TEMP,'review-'))
 const branch='bot/observations-batch'
 const issues=list('issues?state=open&per_page=100&sort=created&direction=asc')
 const skip=excluded(env.EXCLUDE)
 const pulls=list('pulls?state=open&per_page=100&base=main')
 const existing=pulls.find(p=>p.head.repo?.full_name===repo&&p.head.ref===branch)
 if(existing&&existing.user.login!=='github-actions[bot]')throw Error('汇总分支存在非机器人 PR')
 for(const pr of pulls){
  const match=pr.head.ref.match(/^bot\/observation-(\d+)$/)
  if(match&&pr.head.repo?.full_name===repo){
   skip.add(+match[1])
   summary('旧版独立 PR #'+pr.number+' 已覆盖 Issue #'+match[1]+'，请单独处理或关闭旧 PR 后重跑。')
  }
 }
 const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
 const ref='refs/heads/'+branch
 const old=git('ls-remote','origin',ref).split(/\s/)[0]
 if(old){
  git('fetch','origin',ref)
  if(git('log','-1','--format=%an:%s',old)!=='github-actions[bot]:data: batch observations')throw Error('汇总分支含手动修改')
 }
 fs.mkdirSync(root,{recursive:true})
 const prior=fs.readdirSync(root).filter(f=>f.endsWith('.json')).map(f=>JSON.parse(fs.readFileSync(path.join(root,f))))
 summary('## 实测审核\n\n| Issue | 结果 |\n|---|---|')
 const accepted=await collect({issues,skip,prior,root,
  download:i=>archive(i,temp,fetch,{repo,token:env.GH_TOKEN}),
  latest:n=>JSON.parse(gh('api',api('issues/'+n))),
  report:(n,msg)=>summary('| [#'+n+']('+env.GITHUB_SERVER_URL+'/'+repo+'/issues/'+n+') | '+msg+' |')
 })
 summary('\n通过 '+accepted.length+' 份投稿。')
 if(!accepted.length){
  if(existing){summary('没有符合条件的投稿，请勿合并旧汇总 PR。');throw Error('旧汇总 PR 已过期')}
  return
 }
 for(const {n,file,doc,images} of accepted){
  const dest=path.join(root,file)
  fs.writeFileSync(dest,JSON.stringify(doc,null,2)+'\n',{flag:'wx'})
  git('add','--',dest)
  if(images.length){
   const dir=path.join(root,'images','issue-'+n)
   fs.cpSync(path.join(temp,'issue-'+n),dir,{recursive:true,force:false,errorOnExist:true})
   git('add','--',dir)
  }
 }
 const title='批量收录实测（'+accepted.length+' 份）'
 const body='请核对本批 JSON、图片和原始 Issue 后再合并。\n\n'+accepted.map(({n})=>'Closes #'+n).join('\n\n')
 git('config','user.name','github-actions[bot]')
 git('config','user.email','41898282+github-actions[bot]@users.noreply.github.com')
 git('commit','-m','data: batch observations')
 if(git('ls-remote','origin','refs/heads/main').split(/\s/)[0]!==env.GITHUB_SHA)throw Error('main 已变化，请重新运行')
 git('push','--force-with-lease='+ref+':'+old,'origin','HEAD:'+ref)
 const result=existing?gh('api','-X','PATCH',api('pulls/'+existing.number),'-f','title='+title,'-f','body='+body,'--jq','.html_url'):
  gh('pr','create','--base','main','--head',branch,'--title',title,'--body',body)
 summary('[打开汇总 PR]('+result+')')
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
