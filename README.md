# FlowPilot 项目进度监控平台

FlowPilot 是一个面向项目经理和项目成员的项目进度监控平台。V1 聚焦项目流程节点管理，不承载具体任务执行数据、业务文档处理或 Agent 自动跟进。

当前演示项目：`车控智能体 · 类型1 · 英语`

## V1 能力

- 创建项目并编辑项目名称、说明、负责人和状态
- 项目状态：进行中、已归档
- 使用标准语料生产模板快速生成业务流程
- React Flow 节点式流程画布
- 新增、编辑、删除监控节点
- 节点状态：未开始、进行中、阻塞、已完成
- 手工维护完成进度、负责人、截止日期、标签和进度说明
- 拖动节点并持久化画布位置
- 连接节点并持久化依赖关系
- 项目经理进度看板
- 截止日历
- 动态通知和风险提醒
- 最近状态变更记录
- 项目级自定义标签
- 团队成员目录：项目经理、PE、实习生及直属汇报关系
- 项目成员注册与分配
- 产品经理下发执行任务，成员确认并更新进度
- 节点下的任务列表与“我的任务”视图
- 任务负责人、优先级、验收标准、deadline 和更新历史
- 流程 JSON 导出

## 技术栈

- 前端：React、TypeScript、Vite
- 节点画布：`@xyflow/react`
- 图标：`lucide-react`
- 后端：Python、FastAPI、Pydantic
- ORM：SQLAlchemy 2
- 数据库：SQLite（V1 本地开发）
- 前端代理：Vite proxy

## 本地启动

需要 Node.js 20+ 和 Python 3.8+。

### 1. 安装前端依赖

```powershell
npm install
```

### 2. 安装后端依赖

```powershell
python -m pip install -r backend/requirements.txt
```

### 3. 启动 FastAPI

在项目根目录运行：

```powershell
python -m uvicorn app.main:app --app-dir backend --reload --port 8000
```

后端接口文档：<http://127.0.0.1:8000/docs>

### 4. 启动前端

另开一个终端运行：

```powershell
npm run dev
```

前端地址：<http://localhost:5173/>

首次启动后端会自动创建 `backend/flowpilot.db`，并初始化演示项目。

如果 `8000` 或 `5173` 端口已被占用，请先停止占用进程，或修改启动端口，并同步修改 `vite.config.ts` 中的 API 代理地址。

## 人工验收流程

建议按下面顺序快速走一遍 V1：

1. 打开项目总览，确认演示项目标题、9 个流程节点和前后两段质量审核回路正常显示。
2. 点击节点，确认右侧详情会切换；点击“编辑节点信息”，修改状态、进度、负责人或截止日期并保存。
3. 点击“进度看板”，确认节点按未开始、进行中、阻塞、已完成分栏展示；点击卡片可以回到节点详情。
4. 点击“截止日历”，确认已设置截止日期的节点按日期列出，点击节点可以定位。
5. 点击“通知”，确认进行中或阻塞节点会生成动态风险提醒，点击提醒可以定位节点。
6. 在流程更多菜单中打开“管理标签”，创建一个项目标签；再次编辑节点，确认标签可以作为候选选择。
7. 点击“我的项目”，创建一个临时项目，修改项目名称、说明、负责人和状态，然后重新进入该项目。
8. 在空项目中点击“套用标准链路”，确认生成 9 个节点和 10 条连线；重复点击应提示项目已有流程，不能覆盖。
9. 在画布中拖动节点、连接节点、刷新页面，确认节点位置和连线已经持久化。
10. 点击导出按钮，确认可以下载当前项目的 JSON 流程文件。

测试完成后，可以通过项目列表或接口删除临时项目，避免污染演示数据。

## 常用检查命令

```powershell
# 前端生产构建
npm run build

# 后端语法检查
python -m compileall -q backend

# API 健康检查
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

## 目录结构

```text
项目进度管理与数据处理平台/
├── backend/
│   ├── app/main.py       # FastAPI、SQLAlchemy 模型和接口
│   ├── requirements.txt
│   └── flowpilot.db      # 本地运行时生成，不提交版本库
├── src/
│   ├── App.tsx           # 页面、画布和交互逻辑
│   ├── App.css           # 页面样式
│   └── index.css
├── vite.config.ts        # 前端开发代理到 FastAPI
└── README.md
```

## 主要 API

```text
GET    /api/health
GET    /api/v1/projects
POST   /api/v1/projects
GET    /api/v1/projects/{project_id}
PATCH  /api/v1/projects/{project_id}
DELETE /api/v1/projects/{project_id}

POST   /api/v1/projects/{project_id}/templates/vehicle-english
POST   /api/v1/projects/{project_id}/nodes
POST   /api/v1/projects/{project_id}/nodes/bulk-status
PATCH  /api/v1/nodes/{node_id}
DELETE /api/v1/nodes/{node_id}
POST   /api/v1/projects/{project_id}/edges
DELETE /api/v1/edges/{edge_id}

GET    /api/v1/projects/{project_id}/history
GET    /api/v1/projects/{project_id}/tags
POST   /api/v1/projects/{project_id}/tags
DELETE /api/v1/tags/{tag_id}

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

GET    /api/v1/weekly/summary?week_start={YYYY-MM-DD}
GET    /api/v1/projects/{project_id}/meetings
POST   /api/v1/projects/{project_id}/meetings
PATCH  /api/v1/meetings/{meeting_id}

GET    /api/v1/members?project_id={project_id}
POST   /api/v1/members
PATCH  /api/v1/members/{member_id}
DELETE /api/v1/members/{member_id}
POST   /api/v1/projects/{project_id}/members
DELETE /api/v1/projects/{project_id}/members/{member_id}
```

## 当前团队初始化

应用启动时会自动注册以下全局成员，所有项目创建和任务下发都复用这份成员目录：

```text
范思源（项目经理）
├── 乔明君（PE）
│   ├── 徐存龙（实习生）
│   └── 田卓卉（实习生）
└── 陈欣然（PE）
    └── 王润（实习生）
```

侧边栏进入“团队成员”即可查看全局成员并注册新成员。创建项目时选择项目负责人，项目内所有流程节点默认由该负责人负责；交接项目时修改项目负责人即可同步更新全链路节点。当前版本不做登录和权限控制，成员职位和直属负责人用于后续任务分派、周会记录和变更追踪。

## V2.0 任务跟进

当前演示项目会自动初始化 3 条执行任务。选中流程节点后，可以在右侧“执行任务”区域点击“下发任务”；点击已有任务卡片可以更新负责人、状态、进度、deadline、验收标准和本次更新说明。侧边栏“我的任务”按当前操作人筛选任务，底部成员卡片可以切换当前操作人。

当前操作人不代表登录账号或权限，只用于记录谁完成了任务下发、确认和进度更新。团队成员是全局资源，不需要按项目重复注册。

## V2.1 周会工作台

侧边栏进入“周会工作台”可以按周查看所有项目的实时汇总：任务总量、进行中、阻塞、已逾期和本周到期数量，并列出需要在周会上同步的任务。周会记录支持草稿、已召开和已归档状态，可填写议程、会议纪要、会议决策和后续行动项；记录人复用当前操作人和全局成员目录。

相关接口：

- `GET /api/v1/weekly/summary?week_start=YYYY-MM-DD`：跨项目周会汇总
- `GET /api/v1/projects/{project_id}/meetings`：查询项目周会记录
- `POST /api/v1/projects/{project_id}/meetings`：创建周会记录
- `PATCH /api/v1/meetings/{meeting_id}`：更新周会记录

节点库和流程模板接口：

- `GET/POST /api/v1/node-library`：查询或创建节点模板
- `PATCH/DELETE /api/v1/node-library/{item_id}`：编辑或删除节点模板
- `POST /api/v1/projects/{project_id}/nodes/from-library/{item_id}`：从节点库添加节点
- `GET /api/v1/workflow-templates`：查询流程模板
- `POST /api/v1/workflow-templates`：从空白节点/连线数据创建全局流程模板
- `POST /api/v1/workflow-templates/from-project/{project_id}`：从当前项目保存模板
- `GET /api/v1/workflow-templates/{template_id}`：查询模板详情和节点/连线内容
- `GET /api/v1/workflow-templates/{template_id}/versions`：查询版本历史
- `POST /api/v1/workflow-templates/{template_id}/versions/{version_number}/restore`：从历史版本恢复并生成新当前版本
- `PATCH/DELETE /api/v1/workflow-templates/{template_id}`：编辑或删除流程模板
- `POST /api/v1/projects/{project_id}/templates/{template_id}`：套用自建流程模板

## V2.2 周会任务下发

周会工作台支持直接下发执行任务。点击“下发任务”后可跨项目选择流程节点、负责人、优先级、deadline、验收标准和下一步动作；任务仍复用现有任务历史和操作人记录，保存后自动刷新本周汇总。

## V2.3 节点库与流程模板

- 侧边栏“节点库”支持节点模板的创建、编辑、删除，以及添加到当前项目
- 侧边栏“流程模板”支持从当前项目保存节点/连线逻辑，并维护自建模板
- 创建新项目后自动打开流程模板库，可选择自建模板生成完整流程
- 套用模板会生成新的节点和连线，节点状态、进度和负责人按新项目规则初始化

项目流程画布提供“一键完成”操作：将当前项目全部节点的状态设为“已完成”、进度设为 100%，并为每个节点写入状态历史，适合录入已经完成的存量项目；节点原有说明不会被覆盖。

用于后续 Agent 识别和批量录入的 Markdown 进度文档规范见：[docs/progress-document-spec.md](docs/progress-document-spec.md)。规范使用 `node_key` 精确匹配节点，使用 `entity_type` 和 `entity_keywords` 辅助理解业务实体；文档未明确提到的节点不会被自动修改。

流程模板创建支持两种方式：文字编辑模式和流程图编辑模式。文字模式适合直接维护节点、类型、标签和连线字段；流程图模式支持拖拽节点、连接依赖和节点检查器编辑。两种方式最终保存为同一份全局模板资产，不依赖任何项目，持久化保存在数据库中，下次打开仍可复用。模板编辑器还支持分类、版本记录、逐节点增删改和连线调整。

## 验证记录

已完成以下验证：

- `npm run build` 构建通过
- Python 后端 `compileall` 通过
- FastAPI health、项目列表和项目详情接口正常
- 项目创建、编辑、归档和删除接口正常
- 标准流程模板生成 9 个节点和 10 条连线：小批量专家质检通过后进入全量送跑，全量清洗后进入最终质量审核，最终审核通过代表数据闭环
- 节点新增、编辑、删除和状态历史正常
- 连线创建、重复连线复用和关联删除正常
- 项目标签创建、删除和节点标签候选正常
- 浏览器端流程画布、看板、截止日历、搜索、通知和编辑弹窗正常
- 浏览器控制台无错误
- 团队成员初始化、直属汇报关系和当前项目分配接口正常

## V1 边界

当前版本暂不包含：

- 登录、用户认证和细粒度权限
- 多人实时协同编辑
- Excel 或业务数据处理
- PRD、周报等文档解析
- Agent、RAG 和自动进度判断
- PostgreSQL、Redis、异步任务队列

后续如果接入 Agent/RAG，建议保持 Agent 输出“进度建议 + 证据 + 置信度”，由人工确认后再写入正式节点状态。
