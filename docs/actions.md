# GitHub Actions

## [Publish field log](../.github/workflows/pages.yml)

推送到 main 或手动运行时触发。使用工作流令牌自动合并的数据 PR 不依赖 Pages 重新部署。依次执行格式、接龙、投稿、图片测试及作物资源检查，构建单文件，把产物作为 _site/index.html 上传并部署到 Pages。build 任务确认网页非空且上传返回产物 ID 后，独立的 deploy 任务才会读取 github-pages 并部署。若提示找不到产物，请先查看 build 的上传日志和本次运行的 Artifacts。产物缺失或过期时重新运行整个工作流。它不会发布个人浏览器的记录。

## [批量审核实测 Issue](../.github/workflows/observations.yml)

1. 在 Actions 中选择「批量审核实测 Issue」，点击 Run workflow，选择 main。排除栏留空会扫描全部开放的实测投稿，也可以填写暂缓收录的 Issue 编号，如 3,7。每次运行重新指定排除项。
2. 运行前核对开放投稿及截图权限。仅处理标题以「[农田实测]」开头的开放个人投稿。排除项、已入库、重复或无效的投稿不会自动合并。存在开放的汇总 PR 时停止，请先人工处理。
3. 每个通过校验的 Issue 使用独立的 bot/observation-编号-run-运行号-尝试次数 分支和 PR。只写入该份数据和图片。按编号依次核对最新正文、目标分支与提交 SHA，调用 Squash 合并。每个提交标题包含类型、日期、账号、Issue 和 PR 编号，正文包含该份实测汇总。每个 PR 只评论自身 Issue 的汇总。合并成功后显式关闭对应 Issue，不在 Issue 留言。对仍开放的已入库记录，重跑时仅在原始数据、附件链接及机器人合并记录匹配后补关。
4. 合并前在该 PR 的 Conversation 下发布该条汇总，不向原 Issue 发表评论，已有带标记的机器人汇总则更新。快速填报按阵型汇总，详细绘图统计种植株数、已熟株数、未熟植株的施肥情况及本期产出。已熟数量不计入本期收获。不会在评论中列出单独填写的 UID、星球码或备注。评论可能触发订阅邮件。
5. Summary 显示逐条校验与合并结果。仓库需启用 Squash merging 并允许机器人合并。分支保护仍然有效，受阻时保留 PR 待处理。评论失败时该条暂不合并，可排查后重新运行。

### 审核结果

- Summary 列出校验结果、合并数量、警告数和错误数。Annotations 可按投稿编号查找异常。
- 排除项直接跳过。正文无效、重复投稿、图片归档失败或旧 PR 待处理时，该条暂缓入库，其他投稿继续处理。
- 合并后关闭 Issue 失败时，先核对已合并的 PR，无需重复投稿。下次运行会尝试补关。关闭请求返回 HTTP 401 或 403 时，工作流报错，请检查权限和 API 限额。
- 读取最新正文、生成汇总、创建 PR、发布评论或合并失败时，工作流报错。已合并的记录仍然有效。修复后从 main 发起新运行，并重新填写排除项。

## 图片

截图只在 GitHub Issue 正文中添加，填报页不接收图片。

仅收集正文中 https://github.com/user-attachments/assets/ 后接 UUID 的公开附件链接。忽略代码围栏、评论、外部图床和未粘贴的本机截图。相同链接只取一次。支持 PNG、JPEG、WebP，检查 MIME 和文件头，不做内容识别。每条最多 6 张，每张 8 MiB，超时 20 秒。工作流令牌仅用于 GitHub 原始附件地址和 Issue API。下载受限时尝试匹配正文渲染后的临时图片链接。跳转到图片服务器时不携带令牌，索引仅保存原始链接。识别到的附件无法下载或不符合限制时停止此次发布。原始字节及元数据会保留。

- 详细绘图存入 `observations/mapped/issue-12.json`，快速填报存入 `observations/quick/issue-12.json`。按 JSON 的 format 分流，两个分类目录与 observations 根目录共同查重。
- observations/images/issue-12/01.png 等按出现顺序命名。
- 同目录 index.json 记录附件地址、文件名与字节数。无图片时不生成此目录。

## 权限与排查

仓库须启用 Issues 和 Actions，并允许 GitHub Actions 创建 PR。工作流读取 Issue、写入 PR 汇总评论、推送独立分支并管理和合并 PR。排查时查看运行摘要及失败步骤，修改原 Issue 后从 main 重新手动运行。

[维护者审核清单](review.md)
