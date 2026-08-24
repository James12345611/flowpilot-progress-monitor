# FlowPilot 会话交接文档

更新时间：2026-08-23

## 1. 项目目标与业务背景

FlowPilot 是项目组内部使用的项目进度监控平台，服务对象主要是项目经理、PE、实习生和产品经理。目标是让产品经理不需要全程跟进每一个实习生项目，也能在项目流程、任务、deadline 和周会上看到真实进度。

当前不做登录、权限、Excel 数据处理、PRD 自动解析、Agent 或 RAG。平台只记录项目流程节点、执行任务、负责人、进度和会议结论。

首个测试业务是：基于中文语料种子数据做本土化翻译和泛化，生产其他语种语料数据集，交给下游 TTS 合成音频数据，最后用于车载智能体训练。项目最小单元是：智能体类型 - 二级类型 - 目标语种，例如“车控智能体 - 类型1 - 英语”。

标准链路为：

1. 种子数据结构确认
2. 语料泛化 Prompt 设计
3. 单点测试集验证与 Prompt 调优
4. 小批量 JSONL 拼接与送跑
5. 小批量送跑结果专家质检（产品机器审核与专家人工审核均通过）
6. 质检不通过时回到 Prompt 微调节点
7. 质检通过后全量种子数据送跑
8. 全量结果解析与交付清洗
9. 清洗后最终质量审核
10. 最终审核通过，形成完整数据闭环

## 2. 关键业务规则

- 团队成员是全局工作区资源，不在每个项目内重复注册。
- 创建项目时从全局成员目录选择一个项目负责人。
- 一个项目的所有流程节点都由该项目负责人负责。
- 修改项目负责人代表项目交接，后端会同步修改该项目所有节点负责人。
- 新增节点和标准模板节点自动继承项目负责人。
- 节点编辑界面不允许单独修改负责人。
- 任务可以从全局成员目录选择执行人，任务负责人可以和项目负责人不同。
- 当前操作人不是账号，也不代表权限，只用于记录谁下发任务、确认任务、更新任务和创建周会记录。
- 现有数据库中保留了早期测试成员“王银银”和“刘唱唱”，不要未经确认删除。

当前团队初始化关系：

```text
范思源（项目经理）
├── 乔明君（PE）
│   ├── 徐存龙（实习生）
│   └── 田卓卉（实习生）
└── 陈欣然（PE）
    └── 王润（实习生）
```

## 3. 技术架构

- 前端：React + TypeScript + Vite
- 流程画布：`@xyflow/react`
- 图标：`lucide-react`
- 后端：FastAPI + Pydantic
- ORM：SQLAlchemy 2
- 数据库：SQLite，文件为 `backend/flowpilot.db`
- 前端 API 代理：`vite.config.ts` 将 `/api` 转发到 `127.0.0.1:8000`
- 主要前端入口：`src/App.tsx`
- 主要样式：`src/App.css`
- 后端单体入口：`backend/app/main.py`

后端启动时执行 `Base.metadata.create_all`，并初始化演示项目、团队成员、节点历史和演示任务。SQLite 没有迁移工具；新增模型字段或表时，开发环境通常需要重启 FastAPI 进程让 `create_all` 生效，生产化前应引入 Alembic。

## 4. 已完成功能

### V1 项目与流程

- 项目创建、编辑、归档、删除
- 项目负责人选择和项目交接
- 标准语料生产链路模板
- React Flow 节点式流程展示
- 节点新增、编辑、删除、状态、进度、deadline、标签、说明
- 节点拖拽位置持久化
- 节点连线创建、删除和依赖关系持久化
- 进度看板、截止日历、通知、搜索、最近动态
- 项目自定义标签
- 流程 JSON 导出

### V2.0 任务跟进

- `TaskItem` 任务模型和 `TaskUpdate` 任务更新历史模型
- 产品经理下发任务
- 任务负责人确认任务
- 更新任务状态、进度、deadline、优先级、验收标准、阻塞原因和下一步动作
- 节点下任务列表
- 当前操作人的“我的任务”视图
- 任务更新历史
- 删除节点或项目时清理关联任务和历史
- 演示项目自动初始化 3 条任务

### V2.1 周会工作台

- 侧边栏“周会工作台”入口
- 按周跨项目汇总任务总量、进行中、阻塞、已完成、逾期和本周到期数量
- 展示跨项目任务清单、负责人和进度
- 创建和编辑周会记录
- 周会记录字段：标题、状态、议程、纪要、决策、后续行动项、记录人
- 周会状态：`draft`、`held`、`archived`

### V2.2 周会任务下发（进行中）

- 周会工作台新增“下发任务”入口
- 可跨项目选择流程节点和负责人，填写任务标题、优先级、状态、进度、deadline、验收标准、阻塞原因和下一步动作
- 复用 `POST /api/v1/projects/{project_id}/tasks`，保存后刷新周会汇总；任务历史仍由后端自动记录

### V2.3 节点库与流程模板（已完成首版）

- `NodeLibraryItem` 节点库支持创建、编辑、删除和添加到当前项目
- `WorkflowTemplate` 流程模板支持从项目保存、列表查询、删除和套用到空项目
- 新建项目后前端自动打开流程模板库，选择模板后生成节点和连线
- 套用模板时节点状态、进度和负责人按目标项目重新初始化，避免复制旧项目执行状态

### V2.4 流程模板深化（已完成首版）

- 流程模板增加 `category` 和 `version` 字段
- 模板详情支持逐节点编辑、新增/删除节点，逐连线调整端点、标签和删除连线
- 每次模板保存自动创建 `WorkflowTemplateVersion` 快照，可通过版本接口查看历史
- 前端模板库增加分类筛选、版本标识和版本历史面板

### V2.5 全局模板双模式编辑（已完成首版）

- 流程模板资产与项目解耦，统一存储在 `workflow_templates` 和 `workflow_template_versions` 表中
- 新增 `POST /api/v1/workflow-templates`，支持从空白节点/连线数据创建全局模板
- 模板库提供“文字编辑”和“流程图编辑”两种创建/维护方式，最终写入同一模板资产
- 流程图编辑支持拖拽节点、连接依赖、选中节点属性编辑、新增/删除节点
- 新建项目后仍可从全局模板库套用，模板不会随项目删除而消失
- 版本历史支持回滚；回滚不会覆盖历史记录，而是生成新的当前版本并记录 `从 Vx 回滚`

### V2.6 项目批量完成（已完成首版）

- 项目标题区提供“一键完成”按钮，适合套用模板后录入已经完成的存量项目
- 后端通过 `POST /api/v1/projects/{project_id}/nodes/bulk-status` 一次事务批量更新节点状态和进度
- 标记为已完成时所有节点进度统一为 100%，每个节点都写入 `NodeStatusHistory`
- 批量操作不会覆盖节点原有说明；批量备注只记录在状态历史中

### V2.7 进度文档范式（已沉淀规范）

- 新增 `docs/progress-document-spec.md`，规定 Markdown 进度文档的固定结构和字段含义
- 规范为标准链路定义 `node_key`、`entity_type`、`entity_keywords` 三层识别规则；自定义模板接入 Agent 前也必须补充稳定节点 key
- `node_key` 用于精确匹配，实体分类用于自然语言辅助识别，短 `tag` 继续作为界面展示标签
- 文档默认采用 `update_scope: stated_only`，未明确提到的节点保持原状态
- `progress: null` 表示文档没有可靠百分比，Agent 不得自行估算

### V2.8 标准链路质量闭环（已完成）

- 前置 `review` 节点统一为“专家质检”，不在节点标题中展开 3000/200 抽样细节
- 新增 `final_review`“最终质量审核”节点，位于全量送跑和结果清洗之后
- `review` 通过后才能进入 `fullrun`；`final_review` 通过后才代表完整数据闭环
- 最终审核不通过回到 `clean` 重新清洗；已存在的自定义流程模板不会自动改写

## 5. 重要后端位置

`backend/app/main.py` 中：

- `TeamMember`：全局成员
- `Project`：项目基本信息和项目负责人
- `WorkflowNode`、`WorkflowEdge`：流程节点和连线
- `TaskItem`、`TaskUpdate`：执行任务和任务历史
- `WeeklyMeeting`：周会记录
- `sync_project_node_owners`：全局同步项目负责人到节点
- `seed_team_members`：初始化团队成员
- `seed_tasks`：初始化演示任务
- `create_project_meeting`：创建周会记录
- `weekly_summary`：周会跨项目汇总

前端关键位置：

- `src/App.tsx:1092`：周会数据加载和周会记录保存逻辑
- `src/App.tsx:1197`：侧边栏周会入口
- `src/App.tsx:1944`：周会工作台和周会编辑弹窗
- `src/App.css`：周会工作台、任务中心和成员目录样式

## 6. 主要 API

```text
GET    /api/health

GET    /api/v1/projects
POST   /api/v1/projects
GET    /api/v1/projects/{project_id}
PATCH  /api/v1/projects/{project_id}
DELETE /api/v1/projects/{project_id}
POST   /api/v1/projects/{project_id}/templates/vehicle-english

POST   /api/v1/projects/{project_id}/nodes
PATCH  /api/v1/nodes/{node_id}
DELETE /api/v1/nodes/{node_id}
POST   /api/v1/projects/{project_id}/edges
DELETE /api/v1/edges/{edge_id}

GET    /api/v1/projects/{project_id}/tasks
POST   /api/v1/projects/{project_id}/tasks
GET    /api/v1/nodes/{node_id}/tasks
GET    /api/v1/tasks/my?member_id={member_id}
GET    /api/v1/tasks/{task_id}
PATCH  /api/v1/tasks/{task_id}
DELETE /api/v1/tasks/{task_id}
POST   /api/v1/tasks/{task_id}/confirm
POST   /api/v1/tasks/{task_id}/updates
GET    /api/v1/tasks/{task_id}/history

GET    /api/v1/weekly/summary?week_start=YYYY-MM-DD
GET    /api/v1/projects/{project_id}/meetings
POST   /api/v1/projects/{project_id}/meetings
PATCH  /api/v1/meetings/{meeting_id}

GET    /api/v1/members
POST   /api/v1/members
PATCH  /api/v1/members/{member_id}
DELETE /api/v1/members/{member_id}
```

## 7. 本地运行与验证

在项目根目录：

```powershell
npm install
python -m pip install -r backend/requirements.txt
python -m uvicorn app.main:app --app-dir backend --reload --port 8000
npm run dev
```

当前开发环境预期地址：

- 前端：`http://127.0.0.1:5173/`
- 后端：`http://127.0.0.1:8000/`

已通过：

- `npm run build`
- `npm run lint`，只有一条既有的 `react(set-state-in-effect)` warning，位置在项目数据加载 effect 附近
- `python -m compileall -q backend`
- health、项目列表、项目详情和周会汇总接口
- 任务创建、确认、进度更新、历史查询和删除生命周期
- 项目负责人交接后全链路节点负责人同步
- 周会记录创建后在周会汇总中回显
- 之前的浏览器验收：项目页面、成员目录、项目负责人下拉框、任务卡片、任务编辑器和“我的任务”无控制台错误

## 8. 当前开发状态与注意事项

- 当前工作区有未提交改动，涉及 `README.md`、`HANDOFF.md`、`backend/app/main.py`、`src/App.tsx`、`src/App.css`。
- 不要执行 `git reset --hard` 或覆盖用户已有改动。
- 本地 FastAPI 开发进程应保持运行；新增 `WeeklyMeeting` 表后必须重启旧进程，否则旧进程会返回 404 或提示表不存在。
- 现有 `ProjectMember` 模型和兼容接口仍保留，但新前端不再依赖项目级成员注册。后续可以在确认无旧数据依赖后清理。
- 周会记录当前只支持项目级创建，汇总接口支持全项目或按 `project_id` 过滤。
- 周会任务列表目前是只读汇总，不能在周会弹窗内直接批量分配任务。
- 周会工作台已支持单条任务直接下发，批量延期、移交和行动项转任务尚未实现。
- 流程模板当前支持全局双模式编辑和版本历史查看；版本回滚按钮尚未提供。
- 日期统计基于任务 `due_date` 的 `YYYY-MM-DD` 字符串；流程节点的 `due` 仍是自由文本。
- 目前没有会议删除接口。如果需要删除，应新增后端删除接口和前端删除按钮，并确认是否保留审计记录。

## 9. 推荐下一步

建议下一会话按以下顺序继续：

1. 用浏览器人工验收“周会工作台”：切换周起始日期、打开任务清单、创建周会记录、编辑会议结论。
2. 增加模板复制。
3. 增加任务批量延期、移交和周会行动项转任务。
4. 增加项目筛选、负责人筛选和风险排序。
5. 增加周会记录删除或归档确认，并保留操作历史。
6. 等周会任务链路稳定后，再设计最小知识库：项目进度文档、PRD、清洗经验、语种规则，并预留 Agent/RAG 的证据字段。
7. 若准备多人长期使用，引入 Alembic、PostgreSQL、审计日志和真正的用户认证；当前范围明确不做权限。

## 10. 接手检查清单

- [ ] 读取本文件和 README
- [ ] 确认 `http://127.0.0.1:8000/api/health` 返回 `ok`
- [ ] 确认 `GET /api/v1/weekly/summary` 返回 JSON
- [ ] 确认前端能打开“周会工作台”
- [ ] 确认当前项目负责人规则没有被改回项目级成员逻辑
- [ ] 修改前先查看 `git status` 和相关文件 diff
- [ ] 完成后重新运行 `npm run build` 和 `python -m compileall -q backend`
