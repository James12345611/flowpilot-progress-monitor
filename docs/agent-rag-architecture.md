# Agent + RAG 首期架构方案

架构图源文件：[agent-rag-architecture.mmd](./agent-rag-architecture.mmd)

![Agent + RAG 架构图](./agent-rag-architecture.png)

## 目标

首期只做“项目进度审查 Agent”。它读取项目当前状态和知识库证据，生成可追溯的进度建议；正式节点、任务和项目状态仍由使用者确认后写入。这样可以先解决大量进度录入的效率问题，同时避免模型误判直接污染项目数据。

## 两条链路

### 1. 知识入库链路

使用者上传或粘贴进度材料后，后端完成格式解析、清洗、分块和元数据标注，保存 `KnowledgeDocument` 与 `KnowledgeChunk`。首期文档范围为 Markdown、纯文本、JSON 和粘贴文本，元数据至少包含项目、文档类型、时间、作者和标签。

检索层使用 Provider 抽象，首期可以选择 OpenAI File Search / Vector Store，也可以选择本地 Embedding + Vector DB。无论使用哪种检索实现，原文、分块文本和证据引用都保存在本地，便于审计、切换供应商和重建索引。

### 2. 项目审查链路

使用者在项目页发起一次 AI 审查。Agent Orchestrator 通过只读业务工具读取项目快照、节点、任务历史和周报，再通过 Retrieval Provider 获取与该项目相关的文档片段，最后调用 Responses API 生成结构化结果：

- 项目摘要
- 节点进度建议（`node_key`、建议状态、进度、理由）
- 风险与阻塞项
- 证据引用（文档、片段、时间）
- 置信度
- 下一步动作

结果保存为 `AgentRun` 和 `AgentSuggestion`，前端展示建议及证据。使用者可以接受、驳回或修改建议；只有接受后的内容才能复用现有节点/任务写入接口，写入正式状态。

## 首期安全边界

Agent 只有只读工具权限，不允许直接修改项目、节点或任务，不允许创建/删除任务，不允许发送消息，也不允许自主执行外部操作。`AgentSuggestion` 是临时建议，不等同于正式状态；人工确认是唯一写入闸门。

## 推荐接口

知识库：

```text
GET    /api/v1/knowledge/documents
POST   /api/v1/knowledge/documents
POST   /api/v1/knowledge/documents/upload
GET    /api/v1/knowledge/documents/{document_id}
POST   /api/v1/knowledge/documents/{document_id}/reindex
DELETE /api/v1/knowledge/documents/{document_id}
```

审查与确认：

```text
POST   /api/v1/projects/{project_id}/ai/reviews
GET    /api/v1/ai/runs/{run_id}
POST   /api/v1/ai/suggestions/{suggestion_id}/accept
POST   /api/v1/ai/suggestions/{suggestion_id}/reject
```

## 分阶段实施

1. **知识库基础层**：文档上传、解析、分块、元数据、索引状态和重建索引。
2. **只读审查 Agent**：项目上下文组装、检索、结构化输出、证据引用和运行记录。
3. **人工确认闭环**：建议列表、逐条接受/驳回/修改，复用现有状态更新接口。
4. **质量与扩展**：评估集、提示词版本、成本/延迟监控，以及 PDF、Word、Excel 解析。

## 与现有进度文档规范的关系

Agent 输出必须使用现有规范中的 `node_key` 和实体分类，例如 `prompt`、`single`、`batch`、`review`、`clean`、`final_review`。文档未明确提到的节点默认不修改（`update_scope: stated_only`），证据不足时返回低置信度并要求人工确认，而不是推断为已完成。
