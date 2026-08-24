# FlowPilot 项目进度文档编写规范

版本：1.0  
适用范围：项目进度同步、节点状态批量录入、后续 Agent 进度识别

## 1. 目标

进度文档同时服务于人工阅读和机器识别。文档必须让系统能够回答四个问题：

1. 这是哪个项目、哪一天的进度。
2. 哪些流程节点发生了明确变化。
3. 每个节点当前是什么状态、完成到什么程度。
4. 当前证据、风险和下一步动作是什么。

文档没有明确提到的节点，系统不得自行推断或修改。

## 2. 节点标识体系

每个流程节点使用三层标识：

| 字段 | 作用 | 示例 |
|---|---|---|
| `node_key` | 精确匹配节点，机器写入时使用 | `prompt`、`review` |
| `entity_type` | 节点所属业务实体类别 | `prompt_engineering` |
| `entity_keywords` | 识别自然语言时使用的同义词 | `Prompt`、`提示词`、`泛化` |

`node_key` 是唯一主键，不能用节点标题替代。标题可以调整，`node_key` 一旦用于项目模板就不应随意修改。

当前标准链路已有稳定的业务 key（`seed`、`prompt`、`single` 等）。自定义流程模板后续接入 Agent 前，也必须为每个模板节点补充稳定的 `node_key`；随机数据库 ID 不能直接作为文档标识。

## 3. 标准链路分类标签

当前标准语料生产链路使用以下分类。短标签用于界面展示，实体类别和关键词用于文档识别。

| node_key | 节点 | 界面短标签 | entity_type | entity_keywords |
|---|---|---|---|---|
| `seed` | 种子数据结构确认 | 数据准备 | `input_definition` | 种子数据、输入数据、字段、数据结构、格式、抽样规则 |
| `prompt` | 语料泛化 Prompt 设计 | Prompt | `prompt_engineering` | Prompt、prompt、提示词、泛化、生成规则、本土化、输入输出结构 |
| `single` | 单点测试集验证与调优 | Prompt | `single_validation` | 单点测试、单点验证、测试集、样例、交互验证、调优 |
| `batch` | 小批量 JSONL 拼接与送跑 | 送跑 | `batch_execution` | 小批量、batch、JSONL、拼接、送跑、提交运行 |
| `review` | 专家质检 | 质检 | `quality_gate` | 专家质检、质量检查、抽样、机器审核、人工审核、验收、通过、不通过 |
| `adjust` | 依据问题微调生产 Prompt | Prompt | `prompt_iteration` | 问题归因、Prompt 微调、修正、迭代、回到 Prompt |
| `fullrun` | 全量种子数据送跑 | 送跑 | `full_production` | 全量、全量数据、生产送跑、正式运行 |
| `clean` | 结果解析与交付清洗 | 交付 | `delivery_cleaning` | 结果解析、清洗、去重、格式检查、交付、数据集 |
| `final_review` | 最终质量审核 | 最终质检 | `final_quality_gate` | 最终审核、全量审核、机器审核、清洗后审核、闭环、通过、不通过 |

分类原则：

- `entity_type` 表示“这是什么业务环节”，不表示完成状态。
- `status` 表示“当前做到什么状态”，不能用“质检”或“送跑”代替。
- `entity_keywords` 只用于识别和检索，正式更新仍以 `node_key` 为准。
- `prompt` 和 `adjust` 都涉及 Prompt，但前者是首次设计，后者是质检不通过后的迭代回路，不能合并。
- “小批量送跑完成，等待专家质检”应识别为 `batch=done`、`review=active`，不能只把整个项目标记为“已完成”。
- `review` 节点统一表示小批量结果的专家质检，不在流程节点名称中展开机器抽样和人工抽样的数量细节。
- `final_review` 表示全量结果清洗后的最终质量审核；只有它审核通过，项目才算形成完整数据闭环。

## 4. 文档固定结构

推荐使用 Markdown，并保留 YAML frontmatter：

```markdown
---
document_type: flowpilot_progress_update
schema_version: "1.0"
project_key: 项目唯一名称或项目编号
report_date: 2026-08-24
update_scope: stated_only
---
```

字段说明：

- `document_type` 固定为 `flowpilot_progress_update`。
- `schema_version` 用于未来升级格式。
- `project_key` 必须能唯一匹配 FlowPilot 项目。
- `report_date` 使用 `YYYY-MM-DD`。
- `update_scope` 首版固定使用 `stated_only`，表示只更新文档明确提到的节点。

正文固定包含两个部分：

```markdown
# 项目概况

overall_status: active
current_stage: quality_gate
overall_progress: null
summary: 当前项目摘要。

# 节点进度

| action | node_key | status | progress | evidence | waiting_for | risk | next_action |
|---|---|---|---:|---|---|---|---|
| update | review | active | null | 等待专家质检 | 专家 | 质检结果尚未产生 | 完成质检审核 |
```

## 5. 字段填写规则

### 5.1 `action`

| 值 | 含义 |
|---|---|
| `update` | 明确要求更新该节点 |
| `keep` | 明确说明节点保持原状态 |
| `skip` | 仅作为上下文，不参与状态更新 |

通常只填写发生变化或当前阶段相关的节点；没有提到的节点直接省略。

### 5.2 `status`

只允许以下值：

```text
pending  未开始
active   进行中、等待外部结果或等待确认
blocked  明确被问题阻塞
done     已完成
```

“等待专家质检”属于 `active`，不是 `pending`；如果已经明确无法继续并且有阻塞原因，才使用 `blocked`。

### 5.3 `progress`

- 已完成节点填写 `100`。
- 有可靠百分比时填写 `0-100` 的整数。
- 不知道百分比时填写 `null`，不得根据“基本完成”“快完成了”等模糊表达自行估算。
- `status=done` 时必须是 `100`。

### 5.4 证据、风险和动作

- `evidence` 写事实，不写结论，例如“单点测试已完成”“小批量数据已送跑”。
- `waiting_for` 写等待对象或外部条件，例如“专家质检”“产品经理确认”。
- `risk` 只写当前已知风险；没有风险留空。
- `next_action` 必须是可执行动作，尽量包含对象、动作和结果。

## 6. 最小可用示例

```markdown
---
document_type: flowpilot_progress_update
schema_version: "1.0"
project_key: 中枢智能体-类型1-俄语语料泛化
report_date: 2026-08-24
update_scope: stated_only
---

# 项目概况

overall_status: active
current_stage: quality_gate
overall_progress: null
summary: >
  Prompt 第一版已完成，单点测试已完成，小批量数据已经送跑完成，
  当前等待专家质检。

# 节点进度

| action | node_key | entity_type | status | progress | evidence | waiting_for | risk | next_action |
|---|---|---|---|---:|---|---|---|---|
| update | prompt | prompt_engineering | done | 100 | Prompt 第一版已经完成 |  | 质检不通过时可能需要继续调优 | 根据质检反馈决定是否微调 Prompt |
| update | single | single_validation | done | 100 | 单点测试已经完成 |  |  | 根据质检反馈补充测试 |
| update | batch | batch_execution | done | 100 | 小批量数据已经送跑完成 |  | 等待质检结果 | 获取送跑结果并进入专家质检 |
| update | review | quality_gate | active | null | 当前进入专家质检等待阶段 | 专家质检 | 质检结果尚未产生 | 完成小批量结果质量审核 |
```

质检执行数量不写入节点名称或 `entity_type`。如需记录，可作为独立的业务事实补充在项目概况或证据区：小批量阶段包含产品机器审核 3000 条和专家人工审核 200 条，两个结果都通过后才允许将 `review` 标记为 `done`；全量清洗后的 3000 条产品机器审核属于 `final_review`，通过后才表示闭环。

## 7. 禁止写法

以下写法不适合作为自动录入依据：

```text
Prompt 基本差不多了，测试也还行，小批量应该没问题。
```

问题在于：没有 `node_key`、没有明确状态、没有可验证证据，也无法判断“应该修改哪个节点”。应改写为：

```text
prompt：done，100%，Prompt 第一版已完成。
single：done，100%，单点测试已完成。
batch：done，100%，小批量数据已送跑完成。
review：active，进度未知，等待专家质检。
```

## 8. Agent 读取边界

Agent 后续读取此类文档时应遵循以下顺序：

1. 先用 `project_key` 匹配项目。
2. 再用 `node_key` 精确匹配节点。
3. 用 `entity_type` 和 `entity_keywords` 辅助理解自然语言和校验节点。
4. 只处理 `action=update` 的行。
5. `progress=null` 时不修改已有进度。
6. 文档未提到的节点保持原样。
7. 先返回识别预览和证据，用户确认后再写入项目。
