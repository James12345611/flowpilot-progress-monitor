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

1. 打开项目总览，确认演示项目标题、8 个流程节点和质检回路正常显示。
2. 点击节点，确认右侧详情会切换；点击“编辑节点信息”，修改状态、进度、负责人或截止日期并保存。
3. 点击“进度看板”，确认节点按未开始、进行中、阻塞、已完成分栏展示；点击卡片可以回到节点详情。
4. 点击“截止日历”，确认已设置截止日期的节点按日期列出，点击节点可以定位。
5. 点击“通知”，确认进行中或阻塞节点会生成动态风险提醒，点击提醒可以定位节点。
6. 在流程更多菜单中打开“管理标签”，创建一个项目标签；再次编辑节点，确认标签可以作为候选选择。
7. 点击“我的项目”，创建一个临时项目，修改项目名称、说明、负责人和状态，然后重新进入该项目。
8. 在空项目中点击“套用标准链路”，确认生成 8 个节点和 8 条连线；重复点击应提示项目已有流程，不能覆盖。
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
PATCH  /api/v1/nodes/{node_id}
DELETE /api/v1/nodes/{node_id}
POST   /api/v1/projects/{project_id}/edges
DELETE /api/v1/edges/{edge_id}

GET    /api/v1/projects/{project_id}/history
GET    /api/v1/projects/{project_id}/tags
POST   /api/v1/projects/{project_id}/tags
DELETE /api/v1/tags/{tag_id}
```

## 验证记录

已完成以下验证：

- `npm run build` 构建通过
- Python 后端 `compileall` 通过
- FastAPI health、项目列表和项目详情接口正常
- 项目创建、编辑、归档和删除接口正常
- 标准流程模板生成 8 个节点和 8 条连线
- 节点新增、编辑、删除和状态历史正常
- 连线创建、重复连线复用和关联删除正常
- 项目标签创建、删除和节点标签候选正常
- 浏览器端流程画布、看板、截止日历、搜索、通知和编辑弹窗正常
- 浏览器控制台无错误

## V1 边界

当前版本暂不包含：

- 登录、用户认证和细粒度权限
- 多人实时协同编辑
- Excel 或业务数据处理
- PRD、周报等文档解析
- Agent、RAG 和自动进度判断
- PostgreSQL、Redis、异步任务队列

后续如果接入 Agent/RAG，建议保持 Agent 输出“进度建议 + 证据 + 置信度”，由人工确认后再写入正式节点状态。
