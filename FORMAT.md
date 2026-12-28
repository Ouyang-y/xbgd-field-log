# 农田实测记录 · JSON v2

[示例](examples/xbgd-field-log-v2.json) · [结构定义](schema/xbgd-field-log-v2.schema.json)

根对象含 format（固定为 xbgd-field-log）、version（数字 2）、records（记录数组）。每条记录对应一个账号、一个地块、一个周期。文件名使用当前记录的结算日和账号，内容包含全部记录。分享前检查其他账号及备注。截图、撤销历史、画笔偏好、推算结果均不导出。

## 记录

| 字段 | 取值 |
|---|---|
| id | 新记录及沿用布局生成 UUID，编辑时保持不变 |
| account / plot / note | 账号代号、地块、周期备注 |
| settlement_date | YYYY-MM-DD，未填写时为 null |
| sampling | preselected 事先选定、postselected 看到结果后决定、unknown 不确定、null 未填写 |
| collection | own 自己记录、visit 访问其他星球、authorized 授权转交、other 其他或不确定 |

## layout 种植布局

rows、cols 各为 1–60。左上角为 row=1、col=1，向下增行，向右增列。未列出的格子是可种空地。blocked 为不可种地，flowers 为花，plants 为作物。三者位置不能重叠。

每株作物含坐标和下列字段。

- crop 使用 [图鉴](data/crops.json) 的稳定英文 id。自定义作物用 custom 并填写 custom_name，其余名称为 null。
- grade 为 normal 普通、unusual 奇异、abundant 丰硕，描述种植时状态。
- friend_watered 使用 true、false、null。maturity_days 为实填正整数或 null。
- fertilizer 为 quality 精品提质肥、yield 硕果累累肥、growth 速生促根肥、none 未施肥、null 未知。

## harvest 收获

mode 只取 mapped 或 quick。两套数据都保留以便切换，分析只能读取当前模式，不能相加。

### mapped

placements 每个元素是一处实际标注。row、col 为左上格，kind 取 small 瘦小、normal 普通、abundant 丰硕、unusual 奇异、king 果王、colorful_king 炫彩果王。quantity 为份数，普通、奇异可填正整数，其他固定 1。

单格产出通过坐标关联植株。果王用 king_crop 独立指定作物，覆盖 2×2，不要求四株或特定品相。炫彩使用 color 保存图鉴色名。非适用字段填 null。没有落点表示未标注，不推定零收获。

### quick

quick 每种作物最多一行。crop 为作物 id，kings 为普通果王数，colorful 为逐株炫彩色名数组，可重复。数组长度就是炫彩数量。0 和空数组表示明确填零，null 表示这一项未填。无对应作物行表示两项都未填。快速模式不推断具体位置、收获顺序和其他品相。

## 校验

在项目根目录运行 node scripts/validate.cjs examples/xbgd-field-log-v2.json。结构定义负责字段和类型，程序另查坐标、重叠、数量、色名归属和文件内重复 ID。运行 node scripts/test-format.cjs 检查往返与异常数据。仅支持 v2，旧版本地数据不主动迁移。导入按 ID 去重，不同 ID 即使账号日期相同也视作独立记录。
