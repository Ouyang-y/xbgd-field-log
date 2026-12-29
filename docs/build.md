# HTML 构建与部署

在仓库根目录执行命令。建议使用 Node.js 22 或更新版本、Python 3.10 或更新版本。项目脚本使用标准库，无需 npm install。

## 开发与构建

直接打开 index.html，保持 field-format.js、compact.js、relay.js、relay-ui.js、submission.js 和 assets 目录的相对位置。需要本机服务时运行以下命令并访问 http://localhost:8000/ 。

```sh
python -m http.server 8000 --bind 127.0.0.1
```

发布前依次运行：

```sh
node scripts/test-format.cjs
node scripts/test-relay.cjs
node scripts/test-review.cjs
node scripts/test-submission.cjs
node scripts/test-images.cjs
python scripts/check_assets.py
python scripts/build_single.py
```

构建程序将五个脚本及 17 张 PNG 内嵌到根目录的 xbgd-field-log.html。该文件可离线填写和导出，投稿仍需联网。请修改源文件后重建，生成文件不纳入 Git。浏览器端作物配置与 data 中的图鉴都要同步维护。

## 发布

GitHub Pages 的 Source 选择 GitHub Actions。发布任务只部署构建结果。若复制到其他仓库，请同步修改 submission.js 中的投稿目标、README 和模板链接。设置和排错见 [工作流](actions.md)。

## 手工验收

用匿名演示记录分别试填落点和快速模式。检查预览包含当前地块或整份接龙，取消时不发送。验证长记录的预填、操作说明和汇总等宽、三种施肥计数、格子详情位置、Issue 附图提示、导出后重新导入。真实提交会公开数据并等待维护者手动审核，测试请使用独立测试仓库。
