# 数据格式

详细绘图和快速记录各自导入、导出。页面只接受本页所列的两种格式。施肥株数由植株的 fertilizer 字段汇总，不另存合计。截图、撤销历史和原始接龙不写入 JSON。

两种格式的 records 数组中，每条记录均可选填 uid（UID）与 planet_code（星球码）。两者独立，以字符串保存，保留前导零。网页导出时去除两端空白，留空省略。投稿后公开。

仓库按 format 分目录保存。xbgd-field-log 进入 `observations/mapped/`，xbgd-relay 进入 `observations/quick/`。文件名统一为 `issue-编号.json`，本地导出名称不变。

## 详细绘图

[示例](../examples/xbgd-field-log-v3.json) · [结构定义](../schema/xbgd-field-log-v3.schema.json)

根对象 format 为 xbgd-field-log，version 为 3。records 保存一个或多个地块。备份包含所有详细记录，网页投稿只带当前地块。每条用 id 标识，另含 account、plot、settlement_date、note、sampling 和 collection。详细绘图导出与投稿必填 `sampling`（preselected 事先选定、postselected 看到结果后决定、unknown 不确定）和 `collection`（own 本人直接记录、visit 访问其他星球、authorized 授权转交、other 其他或不确定）。网页必填问田是否满级 `wentian_max`，true 表示满级，false 表示未满级，null 表示不确定，缺省表示未记录。网页生成的 Issue 在数据块上方展示三项中文答案，归档以 JSON 为准。

layout 中 rows 和 cols 范围均为 1–60。按行从左上角 1 开始编号，位置等于 (行号 − 1) × 列数 + 列号。例如 5 列地块的第 2 行第 3 格编号为 8。

| 字段 | 约定 |
|---|---|
| layout.blocked | 不可种地编号数组，未占用的其余格为可种地 |
| layout.flowers | 按 color 分组，取未知、绿、红、紫、蓝、黄。at 是位置数组 |
| layout.plants | 同属性植株共用一条，at 为全部位置。crop 使用图鉴 ID，自定义时为 custom 并填写 custom_name |
| grade | normal、abundant、unusual |
| maturity_day | 未熟的 2 日熟植株填写 today（今日熟）或 tomorrow（明日熟）。缺省表示未记录，不显示红色叹号 |
| friend_watered / maturity_days | 布尔值和正整数，未知填 null |
| mature | 当前是否已熟。普通默认 false，奇异和丰硕固定 true。字段缺省时按品相推定 |
| mature_quantity | 已熟植株每株的数量，正整数，缺省为 1。未熟时省略，不计入本期收获 |
| fertilizer | 仅未熟植株填写 none、quality、yield、growth，未知为 null。已熟时省略此字段，施肥统计只包含未熟植株 |
| harvest.placements | 按 kind、quantity、king_crop、color 分组，at 为落点数组。quantity 表示每个位置的数量 |

产出 kind 支持 small、normal、abundant、unusual、king、colorful_king。只有普通和奇异能填写大于 1 的数量。果王使用左上角位置并占 2×2 格，须填写 king_crop，炫彩还需选择对应作物色名。空落点不代表零，整期零产出需另行确认。

## 快速记录

[示例](../examples/xbgd-relay-v1.json) · [解析和校验](../relay.js)

format 为 xbgd-relay，version 为 1。date 是结算日，source 取个人记录或接龙整理，sampling 取是、否或未知。一个文件可有多名记录者。line 是原编号，同一编号可有不同账号。account 为昵称或 ext-序号，note 为备注，review 非空代表仍待核对。

每名记录者的 batches 是独立统计列表。每项包含以下字段。

| 字段 | 含义 |
|---|---|
| groups | 共用一次产出总数的种植条件列表。多项时不能把总数重复计给各项 |
| groups[].layout / count | 布局和组数。其他布局另填 custom，未知布局可补说明 |
| crop / days / fertilizer / water | 组的作物、1 或 2 日熟、肥料全名、好友浇水有或无。省略表示未知 |
| total | 含普通及炫彩的果王总数。0 表示确认没有。待核对草稿可为 null |
| details | 明细含 kind（未知、普通、炫彩）、count、选填 crop 和 color。明细未覆盖的数量归为未知 |

| 布局 | 当日苗 | 次日苗 | 说明 |
|---|---:|---:|---|
| 2+1 | 1 | 0 | 另有一格不可种地 |
| 2+2 | 2 | 0 | 同日成熟 |
| 2+2间熟 | 1 | 1 | 独立于 T 型 |
| T型 | 1 | 1 | 包含轮作和 T 型间熟 |
| 异种2+1 | 1 | 0 | 实验分支，当日苗与另外两株不同种 |

上述布局每组另含一丰硕和一奇异。按当前记录约定，每组上限为 1 个果王。其他和未知布局不推定上限。快速记录不采集花朵颜色。

快速记录支持独立阵型 `Z型间熟` 和 3n，直接按填报组数统计，不推算组成和上限。混合阵型无需确认，可直接投稿。图鉴作物的炫彩色名可留空，填写时须与作物匹配。

## 校验

运行 `node scripts/validate.cjs 文件路径` 检查本地格式。网页投稿和 Action 还会拒绝未核对记录、缺失产出、未命名的其他布局和类型未确认的色名。截图、日期和昵称授权仍需人工检查。

### 快速记录的问田等级

每条记录可独立选择满级、未满级或不确定。接龙识别「问田满级」「问田未满级」等明确描述，未说明时默认不确定。实测汇总可按阵型或问田等级分组。Issue 和 PR 按等级列出记录条数。 每条 records 元素中的 `wentian_max` 使用 true、false 或 null，缺省表示未记录。
