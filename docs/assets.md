# 农田实测记录 · 图片清单

当前仅需每种作物一张 normal.png，共 17 张。其他图片路径为可选预留。种植品相与产出状态由画布绘制。

原图放在项目根目录的 `resourceHtml/picCrop/`，可以保留中文文件名。此目录不提交 Git。整理好的图片放在本目录，仓库发布时会一起公开，请只提交可公开的素材。两个目录之间不会自动复制。

优先提供每种作物的普通图。建议透明背景、正方形、至少 128 × 128 像素，果王建议 256 × 256。使用真正的 PNG，文件名严格小写。缺图时留空，无需复制占位。

## 图鉴口径

按照[植物图鉴](https://wiki.biligame.com/xbgd/植物)的分类，每种基础作物预留瘦小、普通、丰硕、奇异、梦幻果王、4 款焕彩果王，共 17 × 9 = 153 项。种子不计入图鉴。“焕彩果王”对应界面所称的“幻彩果王”。图鉴分类与实测画笔分别维护。

## 作物文件名

以番茄为例，进入 `crops/tomato/` 放入以下文件。

|文件|图像|
|---|---|
|small.png|瘦小|
|normal.png|普通植株|
|abundant.png|丰硕|
|unusual.png|奇异|
|king.png|梦幻果王|
|colorful/01.png|芝粉|
|colorful/02.png|瑰黄|
|colorful/03.png|春翠|
|colorful/04.png|紫霓（稀有）|

## 目录对照

|作物|目录|01|02|03|04 稀有|
|---|---|---|---|---|---|
|小麦|[crops/wheat](../assets/crops/wheat/)|湖青|春翠|芝粉|青云|
|水稻|[crops/rice](../assets/crops/rice/)|莲紫|芝粉|春翠|青云|
|玉米|[crops/corn](../assets/crops/corn/)|莲紫|晴蓝|春翠|青云|
|番茄|[crops/tomato](../assets/crops/tomato/)|芝粉|瑰黄|春翠|紫霓|
|土豆|[crops/potato](../assets/crops/potato/)|芝粉|瑰黄|春翠|紫霓|
|火龙果|[crops/dragon-fruit](../assets/crops/dragon-fruit/)|莲紫|晴蓝|春翠|紫霓|
|百香果|[crops/passion-fruit](../assets/crops/passion-fruit/)|芝粉|春翠|晴蓝|翠雨|
|菠萝|[crops/pineapple](../assets/crops/pineapple/)|芝粉|晴蓝|春翠|翠雨|
|蓝莓|[crops/blueberry](../assets/crops/blueberry/)|湖青|瑰黄|莲紫|翠雨|
|甜瓜|[crops/melon](../assets/crops/melon/)|芝粉|湖青|莲紫|蓝霜|
|辣椒|[crops/chili](../assets/crops/chili/)|莲紫|春翠|芝粉|蓝霜|
|草莓|[crops/strawberry](../assets/crops/strawberry/)|瑰黄|晴蓝|莲紫|蓝霜|
|卷心菜|[crops/cabbage](../assets/crops/cabbage/)|芝粉|瑰黄|晴蓝|黄雾|
|胡萝卜|[crops/carrot](../assets/crops/carrot/)|湖青|春翠|莲紫|黄雾|
|大蒜|[crops/garlic](../assets/crops/garlic/)|春翠|湖青|莲紫|黄雾|
|黄瓜|[crops/cucumber](../assets/crops/cucumber/)|晴蓝|芝粉|瑰黄|炽阳|
|茄子|[crops/eggplant](../assets/crops/eggplant/)|瑰黄|湖青|春翠|炽阳|

01–03 是项目内的普通幻彩编号，04 固定稀有。不同作物的同一编号不一定同色。未知品种请先放原图区并注明作物名与幻彩名。

## 其他素材

- 肥料放在 `fertilizers/`。硕果累累肥用 `yield.png`，精品提质肥用 `quality.png`，速生促根肥用 `growth.png`。
- 地面放在 `terrain/`。可种地用 `plantable.png`，不可种地用 `blocked.png`。
- 花卉预留 `flowers/<花种ID>/<花色ID>.png`。图鉴待补，原图可按中文花名和颜色命名。
- 通用界面图标放在 `ui/`。

## 图鉴维护

项目根目录的 `data/crops.json` 是作物目录。id 为固定目录名，days 为成熟天数，作物 tags 表示其作为邻居时的颜色，variants 中的 tags 表示该幻彩对应的颜色标签。null 代表尚未确认，不能按零或无标签处理。颜色可多选，不能由稀有名称推断作物本身颜色。

资料依据为白鱼powwwwwwan 的《果王种植小知识大全》第 9、10 节及《品质分和炫彩果王概率详细计算举例》第 4、5 节（2026-12-24）。仅整理图鉴，不录入概率或保底推断。

在项目根目录运行 `python scripts/check_assets.py` 查看缺图数量，加 `--missing` 列出完整缺图路径。

四色对照参考 [Ludens 作物一览](https://www.ludens.com.tw/petit-planet-crops/) 与 [简中植物图鉴](https://wiki.biligame.com/xbgd/植物)，夢粉对应芝粉。
