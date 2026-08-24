from __future__ import annotations

from datetime import date, datetime, timedelta
import json
from pathlib import Path
from typing import List, Optional
from uuid import uuid4

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, create_engine, select
from sqlalchemy.orm import Session, declarative_base, sessionmaker


BASE_DIR = Path(__file__).resolve().parents[1]
DATABASE_URL = f"sqlite:///{(BASE_DIR / 'flowpilot.db').as_posix()}"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)
Base = declarative_base()


class Project(Base):
    __tablename__ = "projects"

    id = Column(String(36), primary_key=True)
    name = Column(String(160), nullable=False)
    description = Column(Text, default="")
    owner = Column(String(80), default="范思源")
    status = Column(String(20), default="active")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class WorkflowNode(Base):
    __tablename__ = "workflow_nodes"

    id = Column(String(36), primary_key=True)
    project_id = Column(String(36), ForeignKey("projects.id"), nullable=False, index=True)
    title = Column(String(160), nullable=False)
    kind = Column(String(80), nullable=False)
    owner = Column(String(80), default="待分配")
    due = Column(String(30), default="待设置")
    status = Column(String(20), default="pending")
    progress = Column(Integer, default=0)
    note = Column(Text, default="")
    tag = Column(String(40), default="自定义")
    position_x = Column(Integer, default=0)
    position_y = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class WorkflowEdge(Base):
    __tablename__ = "workflow_edges"

    id = Column(String(36), primary_key=True)
    project_id = Column(String(36), ForeignKey("projects.id"), nullable=False, index=True)
    source = Column(String(36), nullable=False)
    target = Column(String(36), nullable=False)
    label = Column(String(40), nullable=True)
    variant = Column(String(20), default="default")


class NodeLibraryItem(Base):
    __tablename__ = "node_library_items"

    id = Column(String(36), primary_key=True)
    title = Column(String(160), nullable=False)
    kind = Column(String(80), nullable=False, default="自定义节点")
    owner = Column(String(80), nullable=False, default="待分配")
    due = Column(String(30), nullable=False, default="待设置")
    note = Column(Text, default="")
    tag = Column(String(40), nullable=False, default="自定义")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class WorkflowTemplate(Base):
    __tablename__ = "workflow_templates"

    id = Column(String(36), primary_key=True)
    name = Column(String(160), nullable=False)
    description = Column(Text, default="")
    category = Column(String(60), nullable=False, default="通用")
    version = Column(Integer, nullable=False, default=1)
    nodes_json = Column(Text, nullable=False, default="[]")
    edges_json = Column(Text, nullable=False, default="[]")
    created_by_id = Column(String(36), ForeignKey("team_members.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class WorkflowTemplateVersion(Base):
    __tablename__ = "workflow_template_versions"

    id = Column(String(36), primary_key=True)
    template_id = Column(String(36), ForeignKey("workflow_templates.id"), nullable=False, index=True)
    version = Column(Integer, nullable=False)
    name = Column(String(160), nullable=False)
    description = Column(Text, default="")
    category = Column(String(60), nullable=False, default="通用")
    nodes_json = Column(Text, nullable=False, default="[]")
    edges_json = Column(Text, nullable=False, default="[]")
    change_note = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)


class ProjectTag(Base):
    __tablename__ = "project_tags"

    id = Column(String(36), primary_key=True)
    project_id = Column(String(36), ForeignKey("projects.id"), nullable=False, index=True)
    name = Column(String(40), nullable=False)
    color = Column(String(20), default="#2765e8")


class TeamMember(Base):
    __tablename__ = "team_members"

    id = Column(String(36), primary_key=True)
    name = Column(String(80), nullable=False, unique=True)
    position = Column(String(40), nullable=False, default="实习生")
    manager_id = Column(String(36), ForeignKey("team_members.id"), nullable=True, index=True)
    active = Column(Integer, default=1)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class ProjectMember(Base):
    __tablename__ = "project_members"

    id = Column(String(36), primary_key=True)
    project_id = Column(String(36), ForeignKey("projects.id"), nullable=False, index=True)
    member_id = Column(String(36), ForeignKey("team_members.id"), nullable=False, index=True)
    assignment_role = Column(String(40), nullable=False, default="项目成员")
    created_at = Column(DateTime, default=datetime.utcnow)


class TaskItem(Base):
    __tablename__ = "task_items"

    id = Column(String(36), primary_key=True)
    project_id = Column(String(36), ForeignKey("projects.id"), nullable=False, index=True)
    node_id = Column(String(36), ForeignKey("workflow_nodes.id"), nullable=False, index=True)
    title = Column(String(160), nullable=False)
    description = Column(Text, default="")
    assignee_id = Column(String(36), ForeignKey("team_members.id"), nullable=True, index=True)
    created_by_id = Column(String(36), ForeignKey("team_members.id"), nullable=True)
    assigned_by_id = Column(String(36), ForeignKey("team_members.id"), nullable=True)
    priority = Column(String(20), default="normal")
    status = Column(String(20), default="todo")
    progress = Column(Integer, default=0)
    start_date = Column(String(30), default="")
    due_date = Column(String(30), default="")
    acceptance_criteria = Column(Text, default="")
    blocked_reason = Column(Text, default="")
    next_action = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)


class TaskUpdate(Base):
    __tablename__ = "task_updates"

    id = Column(String(36), primary_key=True)
    task_id = Column(String(36), ForeignKey("task_items.id"), nullable=False, index=True)
    operator_id = Column(String(36), ForeignKey("team_members.id"), nullable=True)
    old_status = Column(String(20), nullable=True)
    new_status = Column(String(20), nullable=False)
    old_progress = Column(Integer, default=0)
    new_progress = Column(Integer, default=0)
    update_note = Column(Text, default="")
    blocked_reason = Column(Text, default="")
    next_action = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)


class WeeklyMeeting(Base):
    __tablename__ = "weekly_meetings"

    id = Column(String(36), primary_key=True)
    project_id = Column(String(36), ForeignKey("projects.id"), nullable=False, index=True)
    week_start = Column(String(10), nullable=False, index=True)
    title = Column(String(160), nullable=False, default="周会进度同步")
    agenda = Column(Text, default="")
    notes = Column(Text, default="")
    decisions = Column(Text, default="")
    next_actions = Column(Text, default="")
    status = Column(String(20), default="draft")
    created_by_id = Column(String(36), ForeignKey("team_members.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class NodeStatusHistory(Base):
    __tablename__ = "node_status_history"

    id = Column(String(36), primary_key=True)
    node_id = Column(String(36), ForeignKey("workflow_nodes.id"), nullable=False, index=True)
    old_status = Column(String(20), nullable=True)
    new_status = Column(String(20), nullable=False)
    progress = Column(Integer, default=0)
    note = Column(Text, default="")
    changed_by = Column(String(80), default="范思源")
    changed_at = Column(DateTime, default=datetime.utcnow)


class NodeBase(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    kind: str = Field(default="自定义节点", max_length=80)
    owner: str = Field(default="待分配", max_length=80)
    due: str = Field(default="待设置", max_length=30)
    status: str = Field(default="pending", pattern="^(done|active|pending|blocked)$")
    progress: int = Field(default=0, ge=0, le=100)
    note: str = ""
    tag: str = Field(default="自定义", max_length=40)
    position_x: int = 0
    position_y: int = 0


class NodeCreate(NodeBase):
    pass


class NodeUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: Optional[str] = Field(default=None, min_length=1, max_length=160)
    kind: Optional[str] = Field(default=None, max_length=80)
    owner: Optional[str] = Field(default=None, max_length=80)
    due: Optional[str] = Field(default=None, max_length=30)
    status: Optional[str] = Field(default=None, pattern="^(done|active|pending|blocked)$")
    progress: Optional[int] = Field(default=None, ge=0, le=100)
    note: Optional[str] = None
    tag: Optional[str] = Field(default=None, max_length=40)
    position_x: Optional[int] = None
    position_y: Optional[int] = None


class BulkNodeStatusUpdate(BaseModel):
    status: str = Field(pattern="^(done|active|pending|blocked)$")
    progress: Optional[int] = Field(default=None, ge=0, le=100)
    note: str = ""
    changed_by: str = Field(default="批量操作", max_length=80)


class NodeRead(NodeBase):
    model_config = ConfigDict(from_attributes=True)
    id: str


class EdgeRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    source: str
    target: str
    label: Optional[str] = None
    variant: str = "default"


class NodeLibraryCreate(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    kind: str = Field(default="自定义节点", max_length=80)
    owner: str = Field(default="待分配", max_length=80)
    due: str = Field(default="待设置", max_length=30)
    note: str = ""
    tag: str = Field(default="自定义", max_length=40)


class NodeLibraryUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=160)
    kind: Optional[str] = Field(default=None, max_length=80)
    owner: Optional[str] = Field(default=None, max_length=80)
    due: Optional[str] = Field(default=None, max_length=30)
    note: Optional[str] = None
    tag: Optional[str] = Field(default=None, max_length=40)


class NodeLibraryRead(NodeLibraryCreate):
    model_config = ConfigDict(from_attributes=True)
    id: str
    created_at: datetime
    updated_at: datetime


class WorkflowTemplateCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    description: str = ""
    category: str = Field(default="通用", max_length=60)
    created_by_id: Optional[str] = None
    nodes: List[NodeRead] = Field(default_factory=list)
    edges: List[EdgeRead] = Field(default_factory=list)


class WorkflowTemplateUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=160)
    description: Optional[str] = None
    category: Optional[str] = Field(default=None, max_length=60)
    nodes: Optional[List[NodeRead]] = None
    edges: Optional[List[EdgeRead]] = None
    change_note: Optional[str] = None


class WorkflowTemplateRead(BaseModel):
    id: str
    name: str
    description: str
    category: str
    version: int
    node_count: int
    edge_count: int
    created_by_id: Optional[str]
    created_at: datetime
    updated_at: datetime


class WorkflowTemplateDetailRead(WorkflowTemplateRead):
    nodes: List[NodeRead]
    edges: List[EdgeRead]


class WorkflowTemplateVersionRead(BaseModel):
    id: str
    template_id: str
    version: int
    name: str
    description: str
    category: str
    change_note: str
    node_count: int
    edge_count: int
    created_at: datetime


class EdgeCreate(BaseModel):
    source: str = Field(min_length=1, max_length=36)
    target: str = Field(min_length=1, max_length=36)
    label: Optional[str] = Field(default=None, max_length=40)
    variant: str = Field(default="default", pattern="^(default|success|failure)$")


class ProjectRead(BaseModel):
    id: str
    name: str
    description: str
    owner: str
    status: str
    nodes: List[NodeRead]
    edges: List[EdgeRead]


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    description: str = ""
    owner: str = Field(default="范思源", max_length=80)


class TagCreate(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    color: str = Field(default="#2765e8", max_length=20)


class TagRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    color: str


class MemberCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    position: str = Field(default="实习生", min_length=1, max_length=40)
    manager_id: Optional[str] = None
    project_id: Optional[str] = None
    assignment_role: str = Field(default="项目成员", max_length=40)


class MemberUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    position: Optional[str] = Field(default=None, min_length=1, max_length=40)
    manager_id: Optional[str] = None
    active: Optional[bool] = None


class MemberRead(BaseModel):
    id: str
    name: str
    position: str
    manager_id: Optional[str] = None
    manager_name: Optional[str] = None
    active: bool
    assignment_role: Optional[str] = None


class MemberAssignmentCreate(BaseModel):
    member_id: str
    assignment_role: str = Field(default="项目成员", max_length=40)


class TaskCreate(BaseModel):
    node_id: str = Field(min_length=1, max_length=36)
    title: str = Field(min_length=1, max_length=160)
    description: str = ""
    assignee_id: Optional[str] = None
    priority: str = Field(default="normal", pattern="^(low|normal|high|urgent)$")
    status: str = Field(default="todo", pattern="^(todo|in_progress|review|blocked|done|cancelled)$")
    progress: int = Field(default=0, ge=0, le=100)
    start_date: str = Field(default="", max_length=30)
    due_date: str = Field(default="", max_length=30)
    acceptance_criteria: str = ""
    blocked_reason: str = ""
    next_action: str = ""
    created_by_id: Optional[str] = None
    assigned_by_id: Optional[str] = None


class TaskUpdatePayload(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: Optional[str] = Field(default=None, min_length=1, max_length=160)
    description: Optional[str] = None
    assignee_id: Optional[str] = None
    priority: Optional[str] = Field(default=None, pattern="^(low|normal|high|urgent)$")
    status: Optional[str] = Field(default=None, pattern="^(todo|in_progress|review|blocked|done|cancelled)$")
    progress: Optional[int] = Field(default=None, ge=0, le=100)
    start_date: Optional[str] = Field(default=None, max_length=30)
    due_date: Optional[str] = Field(default=None, max_length=30)
    acceptance_criteria: Optional[str] = None
    blocked_reason: Optional[str] = None
    next_action: Optional[str] = None
    updated_by_id: Optional[str] = None
    update_note: Optional[str] = None


class TaskRead(BaseModel):
    id: str
    project_id: str
    node_id: str
    title: str
    description: str
    assignee_id: Optional[str]
    assignee_name: Optional[str]
    created_by_id: Optional[str]
    created_by_name: Optional[str]
    assigned_by_id: Optional[str]
    assigned_by_name: Optional[str]
    priority: str
    status: str
    progress: int
    start_date: str
    due_date: str
    acceptance_criteria: str
    blocked_reason: str
    next_action: str
    created_at: datetime
    updated_at: datetime
    completed_at: Optional[datetime]


class TaskUpdateCreate(BaseModel):
    status: Optional[str] = Field(default=None, pattern="^(todo|in_progress|review|blocked|done|cancelled)$")
    progress: Optional[int] = Field(default=None, ge=0, le=100)
    update_note: str = ""
    blocked_reason: Optional[str] = None
    next_action: Optional[str] = None
    operator_id: Optional[str] = None


class TaskUpdateRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    task_id: str
    operator_id: Optional[str]
    operator_name: Optional[str] = None
    old_status: Optional[str]
    new_status: str
    old_progress: int
    new_progress: int
    update_note: str
    blocked_reason: str
    next_action: str
    created_at: datetime


class ProjectSummary(BaseModel):
    id: str
    name: str
    description: str
    owner: str
    status: str
    node_count: int
    completed_count: int
    progress: int


class WeeklyMeetingCreate(BaseModel):
    week_start: str = Field(min_length=10, max_length=10)
    title: str = Field(default="周会进度同步", min_length=1, max_length=160)
    agenda: str = ""
    notes: str = ""
    decisions: str = ""
    next_actions: str = ""
    status: str = Field(default="draft", pattern="^(draft|held|archived)$")
    created_by_id: Optional[str] = None


class WeeklyMeetingUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=160)
    agenda: Optional[str] = None
    notes: Optional[str] = None
    decisions: Optional[str] = None
    next_actions: Optional[str] = None
    status: Optional[str] = Field(default=None, pattern="^(draft|held|archived)$")


class WeeklyMeetingRead(BaseModel):
    id: str
    project_id: str
    week_start: str
    title: str
    agenda: str
    notes: str
    decisions: str
    next_actions: str
    status: str
    created_by_id: Optional[str]
    created_by_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class WeeklySummaryRead(BaseModel):
    week_start: str
    week_end: str
    project_count: int
    task_count: int
    todo_count: int
    in_progress_count: int
    blocked_count: int
    done_count: int
    overdue_count: int
    due_this_week_count: int
    projects: List[ProjectSummary]
    tasks: List[TaskRead]
    meetings: List[WeeklyMeetingRead]


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=160)
    description: Optional[str] = None
    owner: Optional[str] = Field(default=None, max_length=80)
    status: Optional[str] = Field(default=None, pattern="^(active|archived)$")


def template_nodes() -> list[tuple]:
    return [
        ("seed", "种子数据结构\n确认", "输入准备", "林晓", "待设置", "pending", 0, "确认种子数据字段、格式和抽样规则。", "数据准备", 20, 40),
        ("prompt", "语料泛化 Prompt\n设计", "Prompt 工程", "待分配", "待设置", "pending", 0, "设计目标语种的本土化泛化 prompt。", "Prompt", 260, 40),
        ("single", "单点测试集\n验证与调优", "人工测试", "待分配", "待设置", "pending", 0, "通过网页端大模型交互验证并微调 prompt。", "Prompt", 500, 40),
        ("batch", "小批量 JSONL\n拼接与送跑", "送跑准备", "待分配", "待设置", "pending", 0, "拼接指定 batch_size 的小批量数据并提交送跑。", "送跑", 20, 220),
        ("review", "专家质检", "质量门禁", "产品经理", "待设置", "pending", 0, "对小批量送跑结果进行质量审核；审核通过后进入全量数据生产，不通过时进入 Prompt 迭代。", "质检", 260, 220),
        ("adjust", "依据问题微调\n生产 Prompt", "迭代回路", "待分配", "待设置", "pending", 0, "质检未通过时回到该节点修正生产 prompt。", "Prompt", 500, 220),
        ("fullrun", "全量种子数据\n送跑", "全量生产", "待分配", "待设置", "pending", 0, "质检通过后拼接全量种子数据并提交生产送跑。", "送跑", 260, 400),
        ("clean", "结果解析与\n交付清洗", "交付准备", "待分配", "待设置", "pending", 0, "解析全量结果并完成格式、质量和重复项清洗，完成后进入最终质量审核。", "交付", 500, 400),
        ("final_review", "最终质量审核", "最终质检", "产品经理", "待设置", "pending", 0, "对清洗后的全量结果进行最终质量审核；审核通过后项目形成完整数据闭环。", "质检", 740, 400),
    ]


def template_edges() -> list[tuple]:
    return [("e1", "seed", "prompt", None, "default"), ("e2", "prompt", "single", None, "default"), ("e3", "single", "batch", None, "default"), ("e4", "batch", "review", None, "default"), ("e5", "review", "fullrun", "通过", "success"), ("e6", "review", "adjust", "不通过", "failure"), ("e7", "adjust", "prompt", None, "failure"), ("e8", "fullrun", "clean", None, "default"), ("e9", "clean", "final_review", None, "default"), ("e10", "final_review", "clean", "不通过", "failure")]


class HistoryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    node_id: str
    old_status: Optional[str]
    new_status: str
    progress: int
    note: str
    changed_by: str
    changed_at: datetime


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def node_payload(node: WorkflowNode) -> NodeRead:
    return NodeRead(
        id=node.id,
        title=node.title,
        kind=node.kind,
        owner=node.owner,
        due=node.due,
        status=node.status,
        progress=node.progress,
        note=node.note or "",
        tag=node.tag or "自定义",
        position_x=node.position_x,
        position_y=node.position_y,
    )


def node_library_payload(item: NodeLibraryItem) -> NodeLibraryRead:
    return NodeLibraryRead(
        id=item.id, title=item.title, kind=item.kind, owner=item.owner,
        due=item.due, note=item.note or "", tag=item.tag or "自定义",
        created_at=item.created_at, updated_at=item.updated_at,
    )


def template_payload(template: WorkflowTemplate) -> WorkflowTemplateRead:
    try:
        nodes = json.loads(template.nodes_json or "[]")
        edges = json.loads(template.edges_json or "[]")
    except json.JSONDecodeError:
        nodes, edges = [], []
    return WorkflowTemplateRead(
        id=template.id, name=template.name, description=template.description or "",
        category=template.category or "通用", version=template.version or 1,
        node_count=len(nodes), edge_count=len(edges), created_by_id=template.created_by_id,
        created_at=template.created_at, updated_at=template.updated_at,
    )


def template_detail_payload(template: WorkflowTemplate) -> WorkflowTemplateDetailRead:
    summary = template_payload(template)
    try:
        raw_nodes = json.loads(template.nodes_json or "[]")
        raw_edges = json.loads(template.edges_json or "[]")
    except json.JSONDecodeError:
        raw_nodes, raw_edges = [], []
    nodes = [NodeRead.model_validate(item) for item in raw_nodes]
    edges = [EdgeRead.model_validate(item) for item in raw_edges]
    return WorkflowTemplateDetailRead(**summary.model_dump(), nodes=nodes, edges=edges)


def template_version_payload(version: WorkflowTemplateVersion) -> WorkflowTemplateVersionRead:
    try:
        nodes = json.loads(version.nodes_json or "[]")
        edges = json.loads(version.edges_json or "[]")
    except json.JSONDecodeError:
        nodes, edges = [], []
    return WorkflowTemplateVersionRead(
        id=version.id, template_id=version.template_id, version=version.version,
        name=version.name, description=version.description or "", category=version.category or "通用",
        change_note=version.change_note or "", node_count=len(nodes), edge_count=len(edges), created_at=version.created_at,
    )


def save_template_version(db: Session, template: WorkflowTemplate, change_note: str = "") -> None:
    db.add(WorkflowTemplateVersion(
        id=str(uuid4()), template_id=template.id, version=template.version or 1,
        name=template.name, description=template.description or "", category=template.category or "通用",
        nodes_json=template.nodes_json or "[]", edges_json=template.edges_json or "[]", change_note=change_note or "",
    ))


def project_read(db: Session, project: Project) -> ProjectRead:
    nodes = db.scalars(select(WorkflowNode).where(WorkflowNode.project_id == project.id).order_by(WorkflowNode.created_at)).all()
    edges = db.scalars(select(WorkflowEdge).where(WorkflowEdge.project_id == project.id)).all()
    return ProjectRead(
        id=project.id, name=project.name, description=project.description or "",
        owner=project.owner or "", status=project.status or "active",
        nodes=[node_payload(node) for node in nodes], edges=[EdgeRead.model_validate(edge) for edge in edges],
    )


def apply_template_to_project(db: Session, project: Project, template: WorkflowTemplate) -> ProjectRead:
    if db.scalar(select(WorkflowNode.id).where(WorkflowNode.project_id == project.id).limit(1)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="项目已有节点，不能覆盖现有流程")
    try:
        raw_nodes = json.loads(template.nodes_json or "[]")
        raw_edges = json.loads(template.edges_json or "[]")
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="模板数据损坏") from exc
    node_id_map = {str(item.get("id")): str(uuid4()) for item in raw_nodes if item.get("id")}
    for item in raw_nodes:
        source_id = str(item.get("id", ""))
        if source_id not in node_id_map:
            continue
        node = WorkflowNode(
            id=node_id_map[source_id], project_id=project.id,
            title=str(item.get("title", "未命名节点")), kind=str(item.get("kind", "自定义节点")),
            owner=project.owner, due=str(item.get("due", "待设置")), status="pending", progress=0,
            note=str(item.get("note", "")), tag=str(item.get("tag", "自定义")),
            position_x=int(item.get("position_x", 0)), position_y=int(item.get("position_y", 0)),
        )
        db.add(node)
        db.add(NodeStatusHistory(id=str(uuid4()), node_id=node.id, old_status=None, new_status=node.status, progress=0, note=node.note or "", changed_by="模板套用"))
    for item in raw_edges:
        source = node_id_map.get(str(item.get("source", "")))
        target = node_id_map.get(str(item.get("target", "")))
        if source and target:
            db.add(WorkflowEdge(id=str(uuid4()), project_id=project.id, source=source, target=target, label=item.get("label"), variant=item.get("variant", "default")))
    db.commit()
    return project_read(db, project)


def member_payload(db: Session, member: TeamMember, project_id: Optional[str] = None) -> MemberRead:
    manager = db.get(TeamMember, member.manager_id) if member.manager_id else None
    assignment_role = None
    if project_id:
        assignment = db.scalar(select(ProjectMember).where(ProjectMember.project_id == project_id, ProjectMember.member_id == member.id))
        assignment_role = assignment.assignment_role if assignment else None
    if assignment_role is None:
        assignment_role = member.position
    return MemberRead(
        id=member.id,
        name=member.name,
        position=member.position,
        manager_id=member.manager_id,
        manager_name=manager.name if manager else None,
        active=bool(member.active),
        assignment_role=assignment_role,
    )


def task_payload(db: Session, task: TaskItem) -> TaskRead:
    assignee = db.get(TeamMember, task.assignee_id) if task.assignee_id else None
    created_by = db.get(TeamMember, task.created_by_id) if task.created_by_id else None
    assigned_by = db.get(TeamMember, task.assigned_by_id) if task.assigned_by_id else None
    return TaskRead(
        id=task.id,
        project_id=task.project_id,
        node_id=task.node_id,
        title=task.title,
        description=task.description or "",
        assignee_id=task.assignee_id,
        assignee_name=assignee.name if assignee else None,
        created_by_id=task.created_by_id,
        created_by_name=created_by.name if created_by else None,
        assigned_by_id=task.assigned_by_id,
        assigned_by_name=assigned_by.name if assigned_by else None,
        priority=task.priority,
        status=task.status,
        progress=task.progress,
        start_date=task.start_date or "",
        due_date=task.due_date or "",
        acceptance_criteria=task.acceptance_criteria or "",
        blocked_reason=task.blocked_reason or "",
        next_action=task.next_action or "",
        created_at=task.created_at,
        updated_at=task.updated_at,
        completed_at=task.completed_at,
    )


def task_update_payload(db: Session, update: TaskUpdate) -> TaskUpdateRead:
    operator = db.get(TeamMember, update.operator_id) if update.operator_id else None
    return TaskUpdateRead(
        id=update.id,
        task_id=update.task_id,
        operator_id=update.operator_id,
        operator_name=operator.name if operator else None,
        old_status=update.old_status,
        new_status=update.new_status,
        old_progress=update.old_progress,
        new_progress=update.new_progress,
        update_note=update.update_note or "",
        blocked_reason=update.blocked_reason or "",
        next_action=update.next_action or "",
        created_at=update.created_at,
    )


def meeting_payload(db: Session, meeting: WeeklyMeeting) -> WeeklyMeetingRead:
    creator = db.get(TeamMember, meeting.created_by_id) if meeting.created_by_id else None
    return WeeklyMeetingRead(
        id=meeting.id,
        project_id=meeting.project_id,
        week_start=meeting.week_start,
        title=meeting.title,
        agenda=meeting.agenda or "",
        notes=meeting.notes or "",
        decisions=meeting.decisions or "",
        next_actions=meeting.next_actions or "",
        status=meeting.status or "draft",
        created_by_id=meeting.created_by_id,
        created_by_name=creator.name if creator else None,
        created_at=meeting.created_at,
        updated_at=meeting.updated_at,
    )


def monday_for(value: Optional[str] = None) -> date:
    try:
        parsed = date.fromisoformat(value) if value else datetime.utcnow().date()
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="周起始日期必须是 YYYY-MM-DD") from exc
    return parsed - timedelta(days=parsed.weekday())


def validate_task_member(db: Session, member_id: Optional[str]) -> None:
    if member_id and db.get(TeamMember, member_id) is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="任务负责人不存在")


def add_task_update(db: Session, task: TaskItem, operator_id: Optional[str], update_note: str = "") -> None:
    if operator_id and db.get(TeamMember, operator_id) is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="更新人不存在")
    db.add(TaskUpdate(
        id=str(uuid4()),
        task_id=task.id,
        operator_id=operator_id,
        old_status=None,
        new_status=task.status,
        old_progress=task.progress,
        new_progress=task.progress,
        update_note=update_note,
        blocked_reason=task.blocked_reason or "",
        next_action=task.next_action or "",
    ))


def seed_database(db: Session) -> None:
    if db.scalar(select(Project).where(Project.id == "demo")):
        return
    project = Project(id="demo", name="车控智能体 · 类型1 · 英语", description="中文种子语料本土化翻译与泛化，交付下游 TTS 音频合成训练数据", owner="范思源")
    db.add(project)
    seed_nodes = [
        ("seed", "种子数据结构\n确认", "输入准备", "林晓", "06/12", "done", 100, "完成 11 语种种子数据字段、格式和抽样规则确认。", "数据准备", 20, 40),
        ("prompt", "语料泛化 Prompt\n设计", "Prompt 工程", "周宁", "06/14", "done", 100, "已完成首版 prompt，包含输入输出结构和本土化约束。", "Prompt", 260, 40),
        ("single", "单点测试集\n验证与调优", "人工测试", "周宁", "06/17", "done", 100, "网页端单点交互验证完成，prompt 已完成 2 轮微调。", "Prompt", 500, 40),
        ("batch", "小批量 JSONL\n拼接与送跑", "送跑准备", "陈放", "06/19", "active", 68, "正在拼接指定 batch_size 的 query，预计今日提交送跑。", "送跑", 20, 220),
        ("review", "专家质检", "质量门禁", "产品经理", "06/24", "pending", 0, "对小批量送跑结果进行质量审核；审核通过后进入全量数据生产，不通过时进入 Prompt 迭代。", "质检", 260, 220),
        ("adjust", "依据问题微调\n生产 Prompt", "迭代回路", "周宁", "06/26", "pending", 0, "专家质检未通过时回到此节点，完成问题归因和 prompt 微调。", "Prompt", 500, 220),
        ("fullrun", "全量种子数据\n送跑", "全量生产", "陈放", "06/30", "pending", 0, "质检通过后，拼接全量种子数据并提交生产送跑。", "送跑", 260, 400),
        ("clean", "结果解析与\n交付清洗", "交付准备", "林晓", "07/04", "pending", 0, "解析全量结果并完成格式、质量和重复项清洗，完成后进入最终质量审核。", "交付", 500, 400),
        ("final_review", "最终质量审核", "最终质检", "产品经理", "待设置", "pending", 0, "对清洗后的全量结果进行最终质量审核；审核通过后项目形成完整数据闭环。", "质检", 740, 400),
    ]
    for item in seed_nodes:
        db.add(WorkflowNode(id=item[0], project_id="demo", title=item[1], kind=item[2], owner=item[3], due=item[4], status=item[5], progress=item[6], note=item[7], tag=item[8], position_x=item[9], position_y=item[10]))
    seed_edges = [
        ("e1", "seed", "prompt", None, "default"), ("e2", "prompt", "single", None, "default"), ("e3", "single", "batch", None, "default"), ("e4", "batch", "review", None, "default"),
        ("e5", "review", "fullrun", "通过", "success"), ("e6", "review", "adjust", "不通过", "failure"), ("e7", "adjust", "prompt", None, "failure"), ("e8", "fullrun", "clean", None, "default"), ("e9", "clean", "final_review", None, "default"), ("e10", "final_review", "clean", "不通过", "failure"),
    ]
    for item in seed_edges:
        db.add(WorkflowEdge(id=item[0], project_id="demo", source=item[1], target=item[2], label=item[3], variant=item[4]))
    db.commit()


def ensure_demo_standard_flow(db: Session) -> None:
    """Bring the persisted demo project up to the current standard flow shape."""
    project = db.get(Project, "demo")
    if project is None:
        return
    demo_positions = {
        "seed": (20, 40), "prompt": (260, 40), "single": (500, 40),
        "batch": (20, 220), "review": (260, 220), "adjust": (500, 220),
        "fullrun": (260, 400), "clean": (500, 400), "final_review": (740, 400),
    }
    old_demo_positions = {
        "seed": (40, 170), "prompt": (290, 170), "single": (540, 170),
        "batch": (790, 170), "review": (1040, 170), "adjust": (790, 390),
        "fullrun": (1290, 170), "clean": (1540, 170), "final_review": (1790, 170),
    }
    needs_relayout = any(
        (node := db.get(WorkflowNode, node_id)) is not None
        and node.project_id == project.id
        and (node.position_x, node.position_y) == position
        for node_id, position in old_demo_positions.items()
    )
    if needs_relayout:
        for node_id, (position_x, position_y) in demo_positions.items():
            node = db.get(WorkflowNode, node_id)
            if node is not None and node.project_id == project.id:
                node.position_x = position_x
                node.position_y = position_y
    review = db.get(WorkflowNode, "review")
    if review is not None and review.project_id == project.id:
        review.title = "专家质检"
        review.kind = "质量门禁"
        review.note = "对小批量送跑结果进行质量审核；审核通过后进入全量数据生产，不通过时进入 Prompt 迭代。"
        review.tag = "质检"
    clean = db.get(WorkflowNode, "clean")
    if clean is not None and clean.project_id == project.id:
        clean.note = "解析全量结果并完成格式、质量和重复项清洗，完成后进入最终质量审核。"
    final_review = db.get(WorkflowNode, "final_review")
    if final_review is None:
        final_review = WorkflowNode(
            id="final_review", project_id=project.id, title="最终质量审核", kind="最终质检",
            owner="产品经理", due="待设置", status="pending", progress=0,
            note="对清洗后的全量结果进行最终质量审核；审核通过后项目形成完整数据闭环。",
            tag="质检", position_x=980, position_y=490,
        )
        db.add(final_review)
        db.add(NodeStatusHistory(id=str(uuid4()), node_id=final_review.id, old_status=None, new_status=final_review.status, progress=0, note=final_review.note, changed_by="系统升级"))
    if clean is not None and db.scalar(select(WorkflowEdge).where(WorkflowEdge.project_id == project.id, WorkflowEdge.source == "clean", WorkflowEdge.target == "final_review")) is None:
        db.add(WorkflowEdge(id="e9", project_id=project.id, source="clean", target="final_review", variant="default"))
    if db.scalar(select(WorkflowEdge).where(WorkflowEdge.project_id == project.id, WorkflowEdge.source == "final_review", WorkflowEdge.target == "clean")) is None:
        db.add(WorkflowEdge(id="e10", project_id=project.id, source="final_review", target="clean", label="不通过", variant="failure"))
    db.commit()


def seed_team_members(db: Session) -> None:
    project = db.scalar(select(Project).where(Project.id == "demo"))
    names = {
        "范思源": {"position": "项目经理", "manager": None, "assignment_role": "项目经理"},
        "乔明君": {"position": "PE", "manager": "范思源", "assignment_role": "PE"},
        "陈欣然": {"position": "PE", "manager": "范思源", "assignment_role": "PE"},
        "徐存龙": {"position": "实习生", "manager": "乔明君", "assignment_role": "实习生"},
        "田卓卉": {"position": "实习生", "manager": "乔明君", "assignment_role": "实习生"},
        "王润": {"position": "实习生", "manager": "陈欣然", "assignment_role": "实习生"},
    }
    members: dict[str, TeamMember] = {}
    for name in names:
        member = db.scalar(select(TeamMember).where(TeamMember.name == name))
        if member is None:
            member = TeamMember(id=str(uuid4()), name=name, position=names[name]["position"])
            db.add(member)
        members[name] = member
    db.flush()
    for name, values in names.items():
        members[name].position = values["position"]
        members[name].manager_id = members[values["manager"]].id if values["manager"] else None
        members[name].active = 1
    if project:
        if project.owner in {"", "周宁", "待分配"}:
            project.owner = "范思源"
        for name, values in names.items():
            existing = db.scalar(select(ProjectMember).where(ProjectMember.project_id == project.id, ProjectMember.member_id == members[name].id))
            if existing is None:
                db.add(ProjectMember(id=str(uuid4()), project_id=project.id, member_id=members[name].id, assignment_role=values["assignment_role"]))
            else:
                existing.assignment_role = values["assignment_role"]
    db.commit()


def sync_project_node_owners(db: Session) -> None:
    projects = db.scalars(select(Project)).all()
    for project in projects:
        if project.owner:
            db.query(WorkflowNode).filter(WorkflowNode.project_id == project.id).update({WorkflowNode.owner: project.owner}, synchronize_session=False)
    db.commit()


def seed_tasks(db: Session) -> None:
    project = db.scalar(select(Project).where(Project.id == "demo"))
    if project is None or db.scalar(select(TaskItem.id).where(TaskItem.project_id == project.id).limit(1)):
        return
    members = {member.name: member for member in db.scalars(select(TeamMember)).all()}
    task_seed = [
        ("batch", "整理小批量 JSONL 输入字段", "整理 query 拼接需要的输入字段和样例，形成送跑前检查清单。", "徐存龙", "范思源", "high", "in_progress", 60, "2026-08-26", "字段清单和 10 条样例可供送跑人员复核。", "检查字段顺序和空值规则。"),
        ("prompt", "复核 Prompt 输出结构", "复核首版 Prompt 的 JSON 输出结构，记录不稳定字段。", "田卓卉", "乔明君", "normal", "todo", 0, "2026-08-25", "输出结构问题清单和修改建议。", "等待徐存龙完成输入字段清单。"),
        ("review", "准备专家质检抽样方案", "整理 3000 条和 200 条抽样的检查维度与记录模板。", "王润", "陈欣然", "normal", "todo", 0, "2026-08-29", "形成可直接发给产品经理的质检表。", "确认质检重点后开始整理。"),
    ]
    for node_key, title, description, assignee_name, assigner_name, priority, task_status, progress, due_date, acceptance, next_action in task_seed:
        node = db.scalar(select(WorkflowNode).where(WorkflowNode.project_id == project.id, WorkflowNode.id == node_key))
        assignee = members.get(assignee_name)
        assigner = members.get(assigner_name)
        if node is None or assignee is None or assigner is None:
            continue
        task = TaskItem(
            id=str(uuid4()), project_id=project.id, node_id=node.id, title=title, description=description,
            assignee_id=assignee.id, created_by_id=assigner.id, assigned_by_id=assigner.id,
            priority=priority, status=task_status, progress=progress, due_date=due_date,
            acceptance_criteria=acceptance, next_action=next_action,
        )
        db.add(task)
        db.flush()
        db.add(TaskUpdate(id=str(uuid4()), task_id=task.id, operator_id=assigner.id, old_status=None, new_status=task.status, old_progress=0, new_progress=task.progress, update_note="系统初始化任务"))
    db.commit()


def ensure_initial_history(db: Session) -> None:
    nodes = db.scalars(select(WorkflowNode)).all()
    existing_ids = set(db.scalars(select(NodeStatusHistory.node_id)).all())
    missing = [node for node in nodes if node.id not in existing_ids]
    if not missing:
        return
    for node in missing:
        db.add(NodeStatusHistory(id=str(uuid4()), node_id=node.id, old_status=None, new_status=node.status, progress=node.progress, note=node.note or "", changed_by="系统初始化"))
    db.commit()


app = FastAPI(title="FlowPilot API", version="0.1.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])


def ensure_schema_compatibility() -> None:
    with engine.begin() as connection:
        columns = {row[1] for row in connection.exec_driver_sql("PRAGMA table_info(workflow_templates)").fetchall()}
        if "category" not in columns:
            connection.exec_driver_sql("ALTER TABLE workflow_templates ADD COLUMN category VARCHAR(60) NOT NULL DEFAULT '通用'")
        if "version" not in columns:
            connection.exec_driver_sql("ALTER TABLE workflow_templates ADD COLUMN version INTEGER NOT NULL DEFAULT 1")


@app.on_event("startup")
def startup() -> None:
    Base.metadata.create_all(bind=engine)
    ensure_schema_compatibility()
    with SessionLocal() as db:
        seed_database(db)
        ensure_demo_standard_flow(db)
        seed_team_members(db)
        sync_project_node_owners(db)
        seed_tasks(db)
        ensure_initial_history(db)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "service": "flowpilot-api"}


@app.get("/api/v1/projects", response_model=List[ProjectSummary])
def list_projects(db: Session = Depends(get_db)) -> List[ProjectSummary]:
    projects = db.scalars(select(Project).order_by(Project.updated_at.desc())).all()
    summaries = []
    for project in projects:
        nodes = db.scalars(select(WorkflowNode).where(WorkflowNode.project_id == project.id)).all()
        completed = sum(node.status == "done" for node in nodes)
        progress = round(sum(node.progress for node in nodes) / len(nodes)) if nodes else 0
        summaries.append(ProjectSummary(id=project.id, name=project.name, description=project.description or "", owner=project.owner or "", status=project.status or "active", node_count=len(nodes), completed_count=completed, progress=progress))
    return summaries


@app.post("/api/v1/projects", response_model=ProjectSummary, status_code=status.HTTP_201_CREATED)
def create_project(payload: ProjectCreate, db: Session = Depends(get_db)) -> ProjectSummary:
    owner = payload.owner.strip()
    if db.scalar(select(TeamMember).where(TeamMember.name == owner, TeamMember.active == 1)) is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="项目负责人必须来自团队成员目录")
    project = Project(id=str(uuid4()), name=payload.name, description=payload.description, owner=owner, status="active")
    db.add(project)
    db.commit()
    return ProjectSummary(id=project.id, name=project.name, description=project.description or "", owner=project.owner or "", status=project.status or "active", node_count=0, completed_count=0, progress=0)


@app.get("/api/v1/node-library", response_model=List[NodeLibraryRead])
def list_node_library(db: Session = Depends(get_db)) -> List[NodeLibraryRead]:
    items = db.scalars(select(NodeLibraryItem).order_by(NodeLibraryItem.updated_at.desc(), NodeLibraryItem.title)).all()
    return [node_library_payload(item) for item in items]


@app.post("/api/v1/node-library", response_model=NodeLibraryRead, status_code=status.HTTP_201_CREATED)
def create_node_library_item(payload: NodeLibraryCreate, db: Session = Depends(get_db)) -> NodeLibraryRead:
    item = NodeLibraryItem(id=str(uuid4()), **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return node_library_payload(item)


@app.patch("/api/v1/node-library/{item_id}", response_model=NodeLibraryRead)
def update_node_library_item(item_id: str, payload: NodeLibraryUpdate, db: Session = Depends(get_db)) -> NodeLibraryRead:
    item = db.get(NodeLibraryItem, item_id)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="节点库条目不存在")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, key, value)
    item.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(item)
    return node_library_payload(item)


@app.delete("/api/v1/node-library/{item_id}")
def delete_node_library_item(item_id: str, db: Session = Depends(get_db)) -> dict:
    item = db.get(NodeLibraryItem, item_id)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="节点库条目不存在")
    db.delete(item)
    db.commit()
    return {"deleted": item_id}


@app.get("/api/v1/workflow-templates", response_model=List[WorkflowTemplateRead])
def list_workflow_templates(db: Session = Depends(get_db)) -> List[WorkflowTemplateRead]:
    templates = db.scalars(select(WorkflowTemplate).order_by(WorkflowTemplate.updated_at.desc(), WorkflowTemplate.name)).all()
    return [template_payload(template) for template in templates]


@app.post("/api/v1/workflow-templates", response_model=WorkflowTemplateDetailRead, status_code=status.HTTP_201_CREATED)
def create_workflow_template(payload: WorkflowTemplateCreate, db: Session = Depends(get_db)) -> WorkflowTemplateDetailRead:
    if payload.created_by_id and db.get(TeamMember, payload.created_by_id) is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="创建人不存在")
    node_ids = {node.id for node in payload.nodes}
    if any(edge.source not in node_ids or edge.target not in node_ids for edge in payload.edges):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="模板连线必须连接模板内节点")
    template = WorkflowTemplate(
        id=str(uuid4()), name=payload.name.strip(), description=payload.description,
        category=payload.category.strip() or "通用", version=1,
        nodes_json=json.dumps([node.model_dump() for node in payload.nodes], ensure_ascii=False),
        edges_json=json.dumps([edge.model_dump() for edge in payload.edges], ensure_ascii=False),
        created_by_id=payload.created_by_id,
    )
    db.add(template)
    db.flush()
    save_template_version(db, template, "初始版本")
    db.commit()
    db.refresh(template)
    return template_detail_payload(template)


@app.post("/api/v1/workflow-templates/from-project/{project_id}", response_model=WorkflowTemplateRead, status_code=status.HTTP_201_CREATED)
def create_workflow_template_from_project(project_id: str, payload: WorkflowTemplateCreate, db: Session = Depends(get_db)) -> WorkflowTemplateRead:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    nodes = db.scalars(select(WorkflowNode).where(WorkflowNode.project_id == project_id).order_by(WorkflowNode.created_at)).all()
    if not nodes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="当前项目没有节点，无法保存模板")
    if payload.created_by_id and db.get(TeamMember, payload.created_by_id) is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="创建人不存在")
    edges = db.scalars(select(WorkflowEdge).where(WorkflowEdge.project_id == project_id)).all()
    node_data = [node_payload(node).model_dump() for node in nodes]
    edge_data = [EdgeRead.model_validate(edge).model_dump() for edge in edges]
    template = WorkflowTemplate(id=str(uuid4()), name=payload.name.strip(), description=payload.description, category=payload.category.strip() or "通用", version=1, nodes_json=json.dumps(node_data, ensure_ascii=False), edges_json=json.dumps(edge_data, ensure_ascii=False), created_by_id=payload.created_by_id)
    db.add(template)
    db.flush()
    save_template_version(db, template, "初始版本")
    db.commit()
    db.refresh(template)
    return template_payload(template)


@app.get("/api/v1/workflow-templates/{template_id}", response_model=WorkflowTemplateDetailRead)
def get_workflow_template(template_id: str, db: Session = Depends(get_db)) -> WorkflowTemplateDetailRead:
    template = db.get(WorkflowTemplate, template_id)
    if template is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="流程模板不存在")
    return template_detail_payload(template)


@app.get("/api/v1/workflow-templates/{template_id}/versions", response_model=List[WorkflowTemplateVersionRead])
def list_workflow_template_versions(template_id: str, db: Session = Depends(get_db)) -> List[WorkflowTemplateVersionRead]:
    if db.get(WorkflowTemplate, template_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="流程模板不存在")
    versions = db.scalars(select(WorkflowTemplateVersion).where(WorkflowTemplateVersion.template_id == template_id).order_by(WorkflowTemplateVersion.version.desc())).all()
    return [template_version_payload(version) for version in versions]


@app.post("/api/v1/workflow-templates/{template_id}/versions/{version_number}/restore", response_model=WorkflowTemplateDetailRead)
def restore_workflow_template_version(template_id: str, version_number: int, db: Session = Depends(get_db)) -> WorkflowTemplateDetailRead:
    template = db.get(WorkflowTemplate, template_id)
    if template is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="流程模板不存在")
    version = db.scalar(select(WorkflowTemplateVersion).where(WorkflowTemplateVersion.template_id == template_id, WorkflowTemplateVersion.version == version_number))
    if version is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="模板版本不存在")
    template.name = version.name
    template.description = version.description or ""
    template.category = version.category or "通用"
    template.nodes_json = version.nodes_json or "[]"
    template.edges_json = version.edges_json or "[]"
    template.version = (template.version or 1) + 1
    template.updated_at = datetime.utcnow()
    save_template_version(db, template, f"从 V{version_number} 回滚")
    db.commit()
    db.refresh(template)
    return template_detail_payload(template)


@app.patch("/api/v1/workflow-templates/{template_id}", response_model=WorkflowTemplateDetailRead)
def update_workflow_template(template_id: str, payload: WorkflowTemplateUpdate, db: Session = Depends(get_db)) -> WorkflowTemplateDetailRead:
    template = db.get(WorkflowTemplate, template_id)
    if template is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="流程模板不存在")
    changes = payload.model_dump(exclude_unset=True)
    nodes = changes.pop("nodes", None)
    edges = changes.pop("edges", None)
    change_note = changes.pop("change_note", "")
    if nodes is not None:
        nodes = [NodeRead.model_validate(item) for item in nodes]
    if edges is not None:
        edges = [EdgeRead.model_validate(item) for item in edges]
    if nodes is not None:
        node_ids = {node.id for node in nodes}
        if edges is None:
            try:
                edges = [EdgeRead.model_validate(item) for item in json.loads(template.edges_json or "[]")]
            except json.JSONDecodeError as exc:
                raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="模板数据损坏") from exc
        if any(edge.source not in node_ids or edge.target not in node_ids for edge in edges):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="模板连线必须连接模板内节点")
        template.nodes_json = json.dumps([node.model_dump() for node in nodes], ensure_ascii=False)
        template.edges_json = json.dumps([edge.model_dump() for edge in edges], ensure_ascii=False)
    elif edges is not None:
        try:
            node_ids = {str(item.get("id")) for item in json.loads(template.nodes_json or "[]")}
        except json.JSONDecodeError as exc:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="模板数据损坏") from exc
        if any(edge.source not in node_ids or edge.target not in node_ids for edge in edges):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="模板连线必须连接模板内节点")
        template.edges_json = json.dumps([edge.model_dump() for edge in edges], ensure_ascii=False)
    for key, value in changes.items():
        setattr(template, key, value.strip() if isinstance(value, str) and key in {"name", "category"} else value)
    template.version = (template.version or 1) + 1
    template.updated_at = datetime.utcnow()
    save_template_version(db, template, change_note or "模板内容更新")
    db.commit()
    db.refresh(template)
    return template_detail_payload(template)


@app.delete("/api/v1/workflow-templates/{template_id}")
def delete_workflow_template(template_id: str, db: Session = Depends(get_db)) -> dict:
    template = db.get(WorkflowTemplate, template_id)
    if template is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="流程模板不存在")
    db.delete(template)
    db.commit()
    return {"deleted": template_id}


@app.post("/api/v1/projects/{project_id}/templates/vehicle-english", response_model=ProjectRead)
def apply_vehicle_english_template(project_id: str, db: Session = Depends(get_db)) -> ProjectRead:
    project = db.scalar(select(Project).where(Project.id == project_id))
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    existing_count = db.scalar(select(WorkflowNode.id).where(WorkflowNode.project_id == project_id).limit(1))
    if existing_count:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="项目已有节点，不能覆盖现有流程")
    node_id_map = {item[0]: f"{project_id[:8]}-{item[0]}" for item in template_nodes()}
    for item in template_nodes():
        db.add(WorkflowNode(id=node_id_map[item[0]], project_id=project_id, title=item[1], kind=item[2], owner=project.owner, due=item[4], status=item[5], progress=item[6], note=item[7], tag=item[8], position_x=item[9], position_y=item[10]))
    for item in template_edges():
        db.add(WorkflowEdge(id=f"{project_id[:8]}-{item[0]}", project_id=project_id, source=node_id_map[item[1]], target=node_id_map[item[2]], label=item[3], variant=item[4]))
    db.commit()
    nodes = db.scalars(select(WorkflowNode).where(WorkflowNode.project_id == project_id).order_by(WorkflowNode.created_at)).all()
    edges = db.scalars(select(WorkflowEdge).where(WorkflowEdge.project_id == project_id)).all()
    return ProjectRead(id=project.id, name=project.name, description=project.description or "", owner=project.owner or "", status=project.status or "active", nodes=[node_payload(node) for node in nodes], edges=[EdgeRead.model_validate(edge) for edge in edges])


@app.post("/api/v1/projects/{project_id}/templates/{template_id}", response_model=ProjectRead)
def apply_workflow_template(project_id: str, template_id: str, db: Session = Depends(get_db)) -> ProjectRead:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    template = db.get(WorkflowTemplate, template_id)
    if template is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="流程模板不存在")
    return apply_template_to_project(db, project, template)


@app.get("/api/v1/projects/{project_id}", response_model=ProjectRead)
def get_project(project_id: str, db: Session = Depends(get_db)) -> ProjectRead:
    project = db.scalar(select(Project).where(Project.id == project_id))
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    nodes = db.scalars(select(WorkflowNode).where(WorkflowNode.project_id == project_id).order_by(WorkflowNode.created_at)).all()
    edges = db.scalars(select(WorkflowEdge).where(WorkflowEdge.project_id == project_id)).all()
    return ProjectRead(id=project.id, name=project.name, description=project.description or "", owner=project.owner or "", status=project.status or "active", nodes=[node_payload(node) for node in nodes], edges=[EdgeRead.model_validate(edge) for edge in edges])


@app.get("/api/v1/projects/{project_id}/tags", response_model=List[TagRead])
def list_project_tags(project_id: str, db: Session = Depends(get_db)) -> List[TagRead]:
    if db.scalar(select(Project).where(Project.id == project_id)) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    tags = db.scalars(select(ProjectTag).where(ProjectTag.project_id == project_id).order_by(ProjectTag.name)).all()
    return [TagRead.model_validate(tag) for tag in tags]


@app.post("/api/v1/projects/{project_id}/tags", response_model=TagRead, status_code=status.HTTP_201_CREATED)
def create_project_tag(project_id: str, payload: TagCreate, db: Session = Depends(get_db)) -> TagRead:
    if db.scalar(select(Project).where(Project.id == project_id)) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    existing = db.scalar(select(ProjectTag).where(ProjectTag.project_id == project_id, ProjectTag.name == payload.name.strip()))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="标签已存在")
    tag = ProjectTag(id=str(uuid4()), project_id=project_id, name=payload.name.strip(), color=payload.color)
    db.add(tag)
    db.commit()
    db.refresh(tag)
    return TagRead.model_validate(tag)


@app.delete("/api/v1/tags/{tag_id}")
def delete_project_tag(tag_id: str, db: Session = Depends(get_db)) -> dict:
    tag = db.get(ProjectTag, tag_id)
    if tag is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="标签不存在")
    db.delete(tag)
    db.commit()
    return {"deleted": tag_id}


@app.get("/api/v1/members", response_model=List[MemberRead])
def list_members(project_id: Optional[str] = None, db: Session = Depends(get_db)) -> List[MemberRead]:
    statement = select(TeamMember).where(TeamMember.active == 1).order_by(TeamMember.position, TeamMember.name)
    members = db.scalars(statement).all()
    return [member_payload(db, member) for member in members]


@app.post("/api/v1/members", response_model=MemberRead, status_code=status.HTTP_201_CREATED)
def create_member(payload: MemberCreate, db: Session = Depends(get_db)) -> MemberRead:
    name = payload.name.strip()
    if db.scalar(select(TeamMember).where(TeamMember.name == name)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="成员已存在")
    if payload.manager_id and db.get(TeamMember, payload.manager_id) is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="直属负责人不存在")
    member = TeamMember(id=str(uuid4()), name=name, position=payload.position.strip(), manager_id=payload.manager_id, active=1)
    db.add(member)
    db.commit()
    db.refresh(member)
    return member_payload(db, member)


@app.patch("/api/v1/members/{member_id}", response_model=MemberRead)
def update_member(member_id: str, payload: MemberUpdate, db: Session = Depends(get_db)) -> MemberRead:
    member = db.get(TeamMember, member_id)
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="成员不存在")
    changes = payload.model_dump(exclude_unset=True)
    if "name" in changes:
        changes["name"] = changes["name"].strip()
        existing = db.scalar(select(TeamMember).where(TeamMember.name == changes["name"], TeamMember.id != member_id))
        if existing:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="成员姓名已存在")
    if "manager_id" in changes and changes["manager_id"]:
        if changes["manager_id"] == member_id or db.get(TeamMember, changes["manager_id"]) is None:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="直属负责人无效")
    for key, value in changes.items():
        setattr(member, key, int(value) if key == "active" else value)
    db.commit()
    db.refresh(member)
    return member_payload(db, member)


@app.delete("/api/v1/members/{member_id}")
def delete_member(member_id: str, db: Session = Depends(get_db)) -> dict:
    member = db.get(TeamMember, member_id)
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="成员不存在")
    db.query(TeamMember).filter(TeamMember.manager_id == member_id).update({TeamMember.manager_id: None}, synchronize_session=False)
    db.query(ProjectMember).filter(ProjectMember.member_id == member_id).delete(synchronize_session=False)
    db.delete(member)
    db.commit()
    return {"deleted": member_id}


@app.post("/api/v1/projects/{project_id}/members", response_model=MemberRead, status_code=status.HTTP_201_CREATED)
def assign_project_member(project_id: str, payload: MemberAssignmentCreate, db: Session = Depends(get_db)) -> MemberRead:
    if db.get(Project, project_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    member = db.get(TeamMember, payload.member_id)
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="成员不存在")
    assignment = db.scalar(select(ProjectMember).where(ProjectMember.project_id == project_id, ProjectMember.member_id == payload.member_id))
    if assignment:
        assignment.assignment_role = payload.assignment_role.strip() or member.position
    else:
        assignment = ProjectMember(id=str(uuid4()), project_id=project_id, member_id=payload.member_id, assignment_role=payload.assignment_role.strip() or member.position)
        db.add(assignment)
    db.commit()
    return member_payload(db, member, project_id)


@app.delete("/api/v1/projects/{project_id}/members/{member_id}")
def unassign_project_member(project_id: str, member_id: str, db: Session = Depends(get_db)) -> dict:
    assignment = db.scalar(select(ProjectMember).where(ProjectMember.project_id == project_id, ProjectMember.member_id == member_id))
    if assignment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目成员关系不存在")
    db.delete(assignment)
    db.commit()
    return {"deleted": member_id, "project_id": project_id}


@app.get("/api/v1/projects/{project_id}/tasks", response_model=List[TaskRead])
def list_project_tasks(project_id: str, db: Session = Depends(get_db)) -> List[TaskRead]:
    if db.get(Project, project_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    tasks = db.scalars(select(TaskItem).where(TaskItem.project_id == project_id).order_by(TaskItem.due_date, TaskItem.created_at)).all()
    return [task_payload(db, task) for task in tasks]


@app.get("/api/v1/nodes/{node_id}/tasks", response_model=List[TaskRead])
def list_node_tasks(node_id: str, db: Session = Depends(get_db)) -> List[TaskRead]:
    if db.get(WorkflowNode, node_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="节点不存在")
    tasks = db.scalars(select(TaskItem).where(TaskItem.node_id == node_id).order_by(TaskItem.due_date, TaskItem.created_at)).all()
    return [task_payload(db, task) for task in tasks]


@app.get("/api/v1/tasks/my", response_model=List[TaskRead])
def list_my_tasks(member_id: str, project_id: Optional[str] = None, db: Session = Depends(get_db)) -> List[TaskRead]:
    validate_task_member(db, member_id)
    statement = select(TaskItem).where(TaskItem.assignee_id == member_id)
    if project_id:
        statement = statement.where(TaskItem.project_id == project_id)
    tasks = db.scalars(statement.order_by(TaskItem.due_date, TaskItem.created_at)).all()
    return [task_payload(db, task) for task in tasks]


@app.post("/api/v1/projects/{project_id}/tasks", response_model=TaskRead, status_code=status.HTTP_201_CREATED)
def create_task(project_id: str, payload: TaskCreate, db: Session = Depends(get_db)) -> TaskRead:
    if db.get(Project, project_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    node = db.get(WorkflowNode, payload.node_id)
    if node is None or node.project_id != project_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="任务节点必须属于当前项目")
    validate_task_member(db, payload.assignee_id)
    validate_task_member(db, payload.created_by_id)
    validate_task_member(db, payload.assigned_by_id)
    task = TaskItem(id=str(uuid4()), project_id=project_id, **payload.model_dump())
    if task.status == "done":
        task.completed_at = datetime.utcnow()
    db.add(task)
    db.flush()
    db.add(TaskUpdate(id=str(uuid4()), task_id=task.id, operator_id=payload.created_by_id or payload.assigned_by_id, old_status=None, new_status=task.status, old_progress=0, new_progress=task.progress, update_note="任务已下发", blocked_reason=task.blocked_reason or "", next_action=task.next_action or ""))
    db.commit()
    db.refresh(task)
    return task_payload(db, task)


@app.get("/api/v1/tasks/{task_id}", response_model=TaskRead)
def get_task(task_id: str, db: Session = Depends(get_db)) -> TaskRead:
    task = db.get(TaskItem, task_id)
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="任务不存在")
    return task_payload(db, task)


@app.patch("/api/v1/tasks/{task_id}", response_model=TaskRead)
def update_task(task_id: str, payload: TaskUpdatePayload, db: Session = Depends(get_db)) -> TaskRead:
    task = db.get(TaskItem, task_id)
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="任务不存在")
    changes = payload.model_dump(exclude_unset=True)
    operator_id = changes.pop("updated_by_id", None)
    update_note = changes.pop("update_note", None)
    validate_task_member(db, changes.get("assignee_id"))
    validate_task_member(db, operator_id)
    old_status = task.status
    old_progress = task.progress
    for key, value in changes.items():
        setattr(task, key, value)
    if task.status == "done" and task.completed_at is None:
        task.completed_at = datetime.utcnow()
    elif task.status != "done":
        task.completed_at = None
    task.updated_at = datetime.utcnow()
    if changes or update_note:
        db.add(TaskUpdate(id=str(uuid4()), task_id=task.id, operator_id=operator_id, old_status=old_status, new_status=task.status, old_progress=old_progress, new_progress=task.progress, update_note=update_note or "任务信息已更新", blocked_reason=task.blocked_reason or "", next_action=task.next_action or ""))
    db.commit()
    db.refresh(task)
    return task_payload(db, task)


@app.post("/api/v1/tasks/{task_id}/confirm", response_model=TaskRead)
def confirm_task(task_id: str, operator_id: Optional[str] = None, db: Session = Depends(get_db)) -> TaskRead:
    task = db.get(TaskItem, task_id)
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="任务不存在")
    validate_task_member(db, operator_id)
    old_status = task.status
    if task.status == "todo":
        task.status = "in_progress"
        task.updated_at = datetime.utcnow()
        db.add(TaskUpdate(id=str(uuid4()), task_id=task.id, operator_id=operator_id, old_status=old_status, new_status=task.status, old_progress=task.progress, new_progress=task.progress, update_note="负责人已确认任务", blocked_reason=task.blocked_reason or "", next_action=task.next_action or ""))
        db.commit()
        db.refresh(task)
    return task_payload(db, task)


@app.post("/api/v1/tasks/{task_id}/updates", response_model=TaskRead)
def update_task_progress(task_id: str, payload: TaskUpdateCreate, db: Session = Depends(get_db)) -> TaskRead:
    task = db.get(TaskItem, task_id)
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="任务不存在")
    validate_task_member(db, payload.operator_id)
    old_status = task.status
    old_progress = task.progress
    if payload.status is not None:
        task.status = payload.status
    if payload.progress is not None:
        task.progress = payload.progress
    if payload.blocked_reason is not None:
        task.blocked_reason = payload.blocked_reason
    if payload.next_action is not None:
        task.next_action = payload.next_action
    if task.status == "done":
        task.progress = 100
        task.completed_at = task.completed_at or datetime.utcnow()
    elif task.status != "done":
        task.completed_at = None
    task.updated_at = datetime.utcnow()
    db.add(TaskUpdate(id=str(uuid4()), task_id=task.id, operator_id=payload.operator_id, old_status=old_status, new_status=task.status, old_progress=old_progress, new_progress=task.progress, update_note=payload.update_note, blocked_reason=task.blocked_reason or "", next_action=task.next_action or ""))
    db.commit()
    db.refresh(task)
    return task_payload(db, task)


@app.get("/api/v1/tasks/{task_id}/history", response_model=List[TaskUpdateRead])
def get_task_history(task_id: str, db: Session = Depends(get_db)) -> List[TaskUpdateRead]:
    if db.get(TaskItem, task_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="任务不存在")
    updates = db.scalars(select(TaskUpdate).where(TaskUpdate.task_id == task_id).order_by(TaskUpdate.created_at.desc())).all()
    return [task_update_payload(db, update) for update in updates]


@app.delete("/api/v1/tasks/{task_id}")
def delete_task(task_id: str, db: Session = Depends(get_db)) -> dict:
    task = db.get(TaskItem, task_id)
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="任务不存在")
    db.query(TaskUpdate).filter(TaskUpdate.task_id == task_id).delete(synchronize_session=False)
    db.delete(task)
    db.commit()
    return {"deleted": task_id}


@app.get("/api/v1/projects/{project_id}/meetings", response_model=List[WeeklyMeetingRead])
def list_project_meetings(project_id: str, week_start: Optional[str] = None, db: Session = Depends(get_db)) -> List[WeeklyMeetingRead]:
    if db.get(Project, project_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    statement = select(WeeklyMeeting).where(WeeklyMeeting.project_id == project_id)
    if week_start:
        statement = statement.where(WeeklyMeeting.week_start == monday_for(week_start).isoformat())
    meetings = db.scalars(statement.order_by(WeeklyMeeting.updated_at.desc())).all()
    return [meeting_payload(db, meeting) for meeting in meetings]


@app.post("/api/v1/projects/{project_id}/meetings", response_model=WeeklyMeetingRead, status_code=status.HTTP_201_CREATED)
def create_project_meeting(project_id: str, payload: WeeklyMeetingCreate, db: Session = Depends(get_db)) -> WeeklyMeetingRead:
    if db.get(Project, project_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    if payload.created_by_id and db.get(TeamMember, payload.created_by_id) is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="记录人不存在")
    meeting = WeeklyMeeting(
        id=str(uuid4()), project_id=project_id, week_start=monday_for(payload.week_start).isoformat(),
        title=payload.title.strip(), agenda=payload.agenda, notes=payload.notes,
        decisions=payload.decisions, next_actions=payload.next_actions,
        status=payload.status, created_by_id=payload.created_by_id,
    )
    db.add(meeting)
    db.commit()
    db.refresh(meeting)
    return meeting_payload(db, meeting)


@app.patch("/api/v1/meetings/{meeting_id}", response_model=WeeklyMeetingRead)
def update_meeting(meeting_id: str, payload: WeeklyMeetingUpdate, db: Session = Depends(get_db)) -> WeeklyMeetingRead:
    meeting = db.get(WeeklyMeeting, meeting_id)
    if meeting is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="周会记录不存在")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(meeting, key, value.strip() if isinstance(value, str) and key == "title" else value)
    meeting.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(meeting)
    return meeting_payload(db, meeting)


@app.get("/api/v1/weekly/summary", response_model=WeeklySummaryRead)
def weekly_summary(week_start: Optional[str] = None, project_id: Optional[str] = None, db: Session = Depends(get_db)) -> WeeklySummaryRead:
    week = monday_for(week_start)
    week_end = week + timedelta(days=6)
    projects_statement = select(Project).order_by(Project.updated_at.desc())
    if project_id:
        projects_statement = projects_statement.where(Project.id == project_id)
    projects = db.scalars(projects_statement).all()
    project_ids = [project.id for project in projects]
    tasks: list[TaskItem] = []
    if project_ids:
        tasks = db.scalars(select(TaskItem).where(TaskItem.project_id.in_(project_ids)).order_by(TaskItem.due_date, TaskItem.created_at)).all()
    active_tasks = [task for task in tasks if task.status != "cancelled"]
    def due_value(task: TaskItem) -> Optional[date]:
        try:
            return date.fromisoformat(task.due_date) if task.due_date else None
        except ValueError:
            return None
    overdue = [task for task in active_tasks if due_value(task) and due_value(task) < datetime.utcnow().date() and task.status != "done"]
    due_week = [task for task in active_tasks if due_value(task) and week <= due_value(task) <= week_end]
    meetings_statement = select(WeeklyMeeting).where(WeeklyMeeting.week_start == week.isoformat())
    if project_id:
        meetings_statement = meetings_statement.where(WeeklyMeeting.project_id == project_id)
    meetings = db.scalars(meetings_statement.order_by(WeeklyMeeting.updated_at.desc())).all()
    summaries: list[ProjectSummary] = []
    for project in projects:
        nodes = db.scalars(select(WorkflowNode).where(WorkflowNode.project_id == project.id)).all()
        summaries.append(ProjectSummary(id=project.id, name=project.name, description=project.description or "", owner=project.owner or "", status=project.status or "active", node_count=len(nodes), completed_count=sum(node.status == "done" for node in nodes), progress=round(sum(node.progress for node in nodes) / len(nodes)) if nodes else 0))
    return WeeklySummaryRead(
        week_start=week.isoformat(), week_end=week_end.isoformat(), project_count=len(projects), task_count=len(active_tasks),
        todo_count=sum(task.status == "todo" for task in active_tasks), in_progress_count=sum(task.status == "in_progress" for task in active_tasks),
        blocked_count=sum(task.status == "blocked" for task in active_tasks), done_count=sum(task.status == "done" for task in active_tasks),
        overdue_count=len(overdue), due_this_week_count=len(due_week), projects=summaries,
        tasks=[task_payload(db, task) for task in active_tasks], meetings=[meeting_payload(db, meeting) for meeting in meetings],
    )


@app.patch("/api/v1/projects/{project_id}", response_model=ProjectRead)
def update_project(project_id: str, payload: ProjectUpdate, db: Session = Depends(get_db)) -> ProjectRead:
    project = db.scalar(select(Project).where(Project.id == project_id))
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    changes = payload.model_dump(exclude_unset=True)
    if "owner" in changes:
        owner = (changes["owner"] or "").strip()
        if db.scalar(select(TeamMember).where(TeamMember.name == owner, TeamMember.active == 1)) is None:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="项目负责人必须来自团队成员目录")
        changes["owner"] = owner
    for key, value in changes.items():
        setattr(project, key, value)
    if "owner" in changes:
        db.query(WorkflowNode).filter(WorkflowNode.project_id == project_id).update({WorkflowNode.owner: project.owner}, synchronize_session=False)
    project.updated_at = datetime.utcnow()
    db.commit()
    nodes = db.scalars(select(WorkflowNode).where(WorkflowNode.project_id == project_id).order_by(WorkflowNode.created_at)).all()
    edges = db.scalars(select(WorkflowEdge).where(WorkflowEdge.project_id == project_id)).all()
    return ProjectRead(id=project.id, name=project.name, description=project.description or "", owner=project.owner or "", status=project.status or "active", nodes=[node_payload(node) for node in nodes], edges=[EdgeRead.model_validate(edge) for edge in edges])


@app.delete("/api/v1/projects/{project_id}")
def delete_project(project_id: str, db: Session = Depends(get_db)) -> dict:
    project = db.scalar(select(Project).where(Project.id == project_id))
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    node_ids = db.scalars(select(WorkflowNode.id).where(WorkflowNode.project_id == project_id)).all()
    if node_ids:
        db.query(NodeStatusHistory).filter(NodeStatusHistory.node_id.in_(node_ids)).delete(synchronize_session=False)
        task_ids = db.scalars(select(TaskItem.id).where(TaskItem.node_id.in_(node_ids))).all()
        if task_ids:
            db.query(TaskUpdate).filter(TaskUpdate.task_id.in_(task_ids)).delete(synchronize_session=False)
            db.query(TaskItem).filter(TaskItem.id.in_(task_ids)).delete(synchronize_session=False)
    db.query(WorkflowEdge).filter(WorkflowEdge.project_id == project_id).delete(synchronize_session=False)
    db.query(WorkflowNode).filter(WorkflowNode.project_id == project_id).delete(synchronize_session=False)
    db.query(ProjectTag).filter(ProjectTag.project_id == project_id).delete(synchronize_session=False)
    db.query(WeeklyMeeting).filter(WeeklyMeeting.project_id == project_id).delete(synchronize_session=False)
    db.query(ProjectMember).filter(ProjectMember.project_id == project_id).delete(synchronize_session=False)
    db.delete(project)
    db.commit()
    return {"deleted": project_id}


@app.post("/api/v1/projects/{project_id}/nodes", response_model=NodeRead, status_code=status.HTTP_201_CREATED)
def create_node(project_id: str, payload: NodeCreate, db: Session = Depends(get_db)) -> NodeRead:
    project = db.scalar(select(Project).where(Project.id == project_id))
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    node_data = payload.model_dump()
    node_data["owner"] = project.owner
    node = WorkflowNode(id=str(uuid4()), project_id=project_id, **node_data)
    db.add(node)
    db.add(NodeStatusHistory(id=str(uuid4()), node_id=node.id, old_status=None, new_status=node.status, progress=node.progress, note=node.note))
    db.commit()
    db.refresh(node)
    return node_payload(node)


@app.post("/api/v1/projects/{project_id}/nodes/from-library/{item_id}", response_model=NodeRead, status_code=status.HTTP_201_CREATED)
def create_node_from_library(project_id: str, item_id: str, db: Session = Depends(get_db)) -> NodeRead:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    item = db.get(NodeLibraryItem, item_id)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="节点库条目不存在")
    node = WorkflowNode(id=str(uuid4()), project_id=project_id, title=item.title, kind=item.kind, owner=project.owner, due=item.due, status="pending", progress=0, note=item.note or "", tag=item.tag or "自定义", position_x=500, position_y=520)
    db.add(node)
    db.add(NodeStatusHistory(id=str(uuid4()), node_id=node.id, old_status=None, new_status=node.status, progress=0, note=node.note or "", changed_by="节点库"))
    db.commit()
    db.refresh(node)
    return node_payload(node)


@app.post("/api/v1/projects/{project_id}/nodes/bulk-status", response_model=ProjectRead)
def bulk_update_node_status(project_id: str, payload: BulkNodeStatusUpdate, db: Session = Depends(get_db)) -> ProjectRead:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    nodes = db.scalars(select(WorkflowNode).where(WorkflowNode.project_id == project_id).order_by(WorkflowNode.created_at)).all()
    if not nodes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="项目暂无节点，无法批量更新")
    progress = 100 if payload.status == "done" else payload.progress
    status_labels = {"done": "已完成", "active": "进行中", "pending": "未开始", "blocked": "阻塞"}
    changed_note = payload.note.strip() or f"批量标记为{status_labels[payload.status]}"
    for node in nodes:
        old_status = node.status
        old_progress = node.progress
        node.status = payload.status
        if progress is not None:
            node.progress = progress
        if payload.status == "done":
            node.progress = 100
        node.updated_at = datetime.utcnow()
        if old_status != node.status or old_progress != node.progress or payload.note.strip():
            db.add(NodeStatusHistory(
                id=str(uuid4()), node_id=node.id, old_status=old_status,
                new_status=node.status, progress=node.progress,
                note=changed_note, changed_by=payload.changed_by.strip() or "批量操作",
            ))
    db.commit()
    return project_read(db, project)


@app.post("/api/v1/projects/{project_id}/edges", response_model=EdgeRead, status_code=status.HTTP_201_CREATED)
def create_edge(project_id: str, payload: EdgeCreate, db: Session = Depends(get_db)) -> EdgeRead:
    if db.scalar(select(Project).where(Project.id == project_id)) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    node_ids = {payload.source, payload.target}
    found = set(db.scalars(select(WorkflowNode.id).where(WorkflowNode.project_id == project_id, WorkflowNode.id.in_(node_ids))).all())
    if found != node_ids:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="连线节点必须属于当前项目")
    if payload.source == payload.target:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="不能连接节点自身")
    existing = db.scalar(select(WorkflowEdge).where(WorkflowEdge.project_id == project_id, WorkflowEdge.source == payload.source, WorkflowEdge.target == payload.target))
    if existing:
        return EdgeRead.model_validate(existing)
    edge = WorkflowEdge(id=str(uuid4()), project_id=project_id, **payload.model_dump())
    db.add(edge)
    db.commit()
    db.refresh(edge)
    return EdgeRead.model_validate(edge)


@app.delete("/api/v1/edges/{edge_id}")
def delete_edge(edge_id: str, db: Session = Depends(get_db)) -> dict:
    edge = db.get(WorkflowEdge, edge_id)
    if edge is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="连线不存在")
    db.delete(edge)
    db.commit()
    return {"deleted": edge_id}


@app.patch("/api/v1/nodes/{node_id}", response_model=NodeRead)
def update_node(node_id: str, payload: NodeUpdate, db: Session = Depends(get_db)) -> NodeRead:
    node = db.get(WorkflowNode, node_id)
    if node is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="节点不存在")
    changes = payload.model_dump(exclude_unset=True)
    project = db.get(Project, node.project_id)
    if project is not None:
        changes["owner"] = project.owner
    old_status = node.status
    for key, value in changes.items():
        setattr(node, key, value)
    if "status" in changes or "progress" in changes or "note" in changes:
        db.add(NodeStatusHistory(id=str(uuid4()), node_id=node.id, old_status=old_status, new_status=node.status, progress=node.progress, note=node.note or ""))
    db.commit()
    db.refresh(node)
    return node_payload(node)


@app.delete("/api/v1/nodes/{node_id}")
def delete_node(node_id: str, db: Session = Depends(get_db)) -> dict:
    node = db.get(WorkflowNode, node_id)
    if node is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="节点不存在")
    db.query(NodeStatusHistory).filter(NodeStatusHistory.node_id == node_id).delete(synchronize_session=False)
    task_ids = db.scalars(select(TaskItem.id).where(TaskItem.node_id == node_id)).all()
    if task_ids:
        db.query(TaskUpdate).filter(TaskUpdate.task_id.in_(task_ids)).delete(synchronize_session=False)
        db.query(TaskItem).filter(TaskItem.id.in_(task_ids)).delete(synchronize_session=False)
    db.query(WorkflowEdge).filter((WorkflowEdge.source == node_id) | (WorkflowEdge.target == node_id)).delete(synchronize_session=False)
    db.delete(node)
    db.commit()
    return {"deleted": node_id}


@app.get("/api/v1/projects/{project_id}/history", response_model=List[HistoryRead])
def get_history(project_id: str, db: Session = Depends(get_db)) -> List[HistoryRead]:
    node_ids = select(WorkflowNode.id).where(WorkflowNode.project_id == project_id)
    history = db.scalars(select(NodeStatusHistory).where(NodeStatusHistory.node_id.in_(node_ids)).order_by(NodeStatusHistory.changed_at.desc())).all()
    return [HistoryRead.model_validate(item) for item in history]
