# GitHub Actions

## [Publish field log](../.github/workflows/pages.yml)

推送到 main 或手动运行时触发。合并数据 PR 也会触发。依次执行格式、接龙、投稿、图片测试及作物资源检查，构建单文件，把产物作为 _site/index.html 上传并部署到 Pages。build 任务确认网页非空且上传返回产物 ID 后，独立的 deploy 任务才会读取 github-pages 并部署。若提示找不到产物，请先查看 build 的上传日志和本次运行的 Artifacts。产物缺失或过期时重新运行整个工作流。它不会发布个人浏览器的记录。

## [Import observation](../.github/workflows/observations.yml)

个人用户创建、编辑、重开标题以「[农田实测]」开头的 Issue 时触发。普通反馈跳过，评论不会触发。同一 Issue 的新事件取消仍在运行的旧任务。

1. check 在默认分支代码上读取事件 JSON。支持网页预填的 JSON 或 xbgd-gzip 块，以及手动模板中的 JSON 代码块。压缩数据解压限制为 4 MiB。详细绘图 v3 每次一个地块，检查账号、日期、坐标、品相和 UUID。快速记录 v1 每次一整份，逐条核对总数和明细，拒绝未核对草稿。两者均支持选填字符串 uid 和 planet_code，入库时保留原值，并检查公开确认及 Issue 号。失败时评论提示。
2. publish 重新校验并从正文下载符合规则的截图。在写分支前复查 Issue 仍打开且正文未过期。仅提交对应 JSON 与图片目录。机器人在 bot/observation-编号 创建或更新分支，创建或沿用 PR，在 Issue 下回复链接。合并到默认分支后由 Closes 关联关闭 Issue。
3. 不自动合并，不自动判定数据真实性。详细绘图复用同一 ID 时，同日拦截，跨日按原 ID 和结算日期生成稳定的新 UUID，仅改归档副本。重复检查覆盖已入库 ID、内容和字段顺序相同的接龙与 Issue 号，不识别换 ID 或并行待审的相同观测。

## 图片

截图只在 GitHub Issue 正文中添加，填报页不接收图片。

仅收集正文中 https://github.com/user-attachments/assets/ 后接 UUID 的公开附件链接。忽略代码围栏、评论、外部图床和未粘贴的本机截图。相同链接只取一次。支持 PNG、JPEG、WebP，检查 MIME 和文件头，不做内容识别。每条最多 6 张，每张 8 MiB，超时 20 秒。工作流令牌仅用于 GitHub 原始附件地址和 Issue API。下载受限时尝试匹配正文渲染后的临时图片链接。跳转到图片服务器时不携带令牌，索引仅保存原始链接。识别到的附件无法下载或不符合限制时停止此次发布。原始字节及元数据会保留。

- observations/issue-12.json 存放观测。
- observations/images/issue-12/01.png 等按出现顺序命名。
- 同目录 index.json 记录附件地址、文件名与字节数。无图片时不生成此目录。

## 权限与排查

仓库启用 Issues 和 Actions，在 Settings → Actions → General 允许 GitHub Actions 创建 PR。check 能读代码和评论，publish 额外请求写分支和 PR 权限。脚本不执行正文内容。若未触发，先检查工作流已在默认分支、标题前缀和事件类型。校验失败看 check 日志；归档失败检查图片格式、公开可访问性与链接；PR 失败检查仓库策略和机器人分支规则。修改原 Issue 后以最近一次成功运行及实际差异为准。

[维护者审核清单](review.md)
