# 农田实测记录 · xbgd-field-log

[在线填报](https://ouyang-y.github.io/xbgd-field-log/) · [投稿记录](https://github.com/Ouyang-y/xbgd-field-log/issues)

选择一块田，点击「提交当前实测」，核对公开内容后在 GitHub 创建 Issue。长记录请复制预览正文再粘贴。投稿仅含当前地块和当前模式，不附带本地截图。请使用匿名代号。编辑原 Issue 可重新校验，维护者审核 PR 后入库。

打开 index.html 使用。17 张普通图用于辨识作物，奇异、丰硕另加角标。详见 [资源清单](assets/README.md)。

1. 确定账号、地块和周期。可重置全图为可种或不可种，该操作清除本期两种产出记录，支持撤销。
2. 选择植株与单株条件。默认普通、无好友浇水、肥料未知（可设为默认肥料）。仅刷条件会一并写入所有当前条件。黄色虚线表示 2×2 内同时有奇异和丰硕，不验证其他游戏规则。
3. 左键拖绘，Shift 拖动填充，E 用左键擦除，B 返回画笔。S 框选，Ctrl 加点或框选增减选区，Ctrl+C 复制，Ctrl+V 后点击目标左上角，可重复粘贴，Esc 结束。仅复制当前图层，含空格。Delete 清除所选。Ctrl+Z/Y 撤销与重做。
4. 逐格标注可用数字 1–6。瘦小、丰硕、果王及炫彩果王每次记 1，普通与奇异可填数量。两种果王占 2×2，不检查地面或组合，仅检查边界及占用。快速记录按作物填写两种果王数量和色名。两种方式分别保留，按当前模式统计。点击产出落点即启用逐格模式。
5. 沿用布局创建新周期。数据保存在当前浏览器，切换文件或网址前请导出全部 JSON。仅接受 [JSON v2](FORMAT.md)，同 ID 同内容跳过，冲突则整次拒绝。

在项目根目录运行 python scripts/build_single.py 可生成内嵌图片的单文件版。运行 python scripts/check_assets.py 检查基础图。部署 GitHub Pages 时保留 index.html、submission.js、field-format.js 和 assets 目录。

炫彩果王默认按点击格识别，切换品种默认首色。空地无法识别时使用当前画笔显示的品种。实测图片存在本地浏览器 IndexedDB 中，不随 JSON 导出，请保留原图。
种植布局中使用 Z 普通、X 奇异、C 丰硕。选作物时小麦、水稻、辣椒、大蒜默认 1 日熟，其他作物默认 2 日熟，可手动修改。

导出全部记录时以当前结算日期及账号代号命名，例如 2026_12_21_ext-mint72.json。选择肥料后点击「设为默认」可在本机记住；选择未知再设为默认即可恢复。

## 维护与审核

每条实测对应一个以「[农田实测]」开头的 Issue。工作流把通过检查的 JSON 写入 observations/issue-编号.json 并创建待审核 PR。合并前核对最新正文、账号与地块、采样依据及重复记录。投稿者修改正文时会重建机器人分支，若最新运行失败，请勿合并旧 PR。已入库的纠错需人工处理。

运行 node scripts/test-format.cjs 与 node scripts/test-submission.cjs 可检查数据往返及投稿解析。Pages 通过 GitHub Actions 发布内嵌资源的单文件，不发布本机存储。

产出层用 Z 普通、X 丰硕、C 奇异，按 + / − 调整普通或奇异画笔数量。红色叹号提示未标注的普通植株，包含两日熟。未标注不代表零。整期确实无产出时请在提交时明确确认，审核时以原 Issue 的声明为准。

[手动投稿](https://github.com/Ouyang-y/xbgd-field-log/issues/new?template=observation.yml) · [问题反馈及建议](https://github.com/Ouyang-y/xbgd-field-log/issues/new?template=feedback.yml)
